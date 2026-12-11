"use server";

import { toPollLayout } from "@/lib/pollLayout";

import { createClient } from "@/lib/supabase/server";
import { assertImagesAllowed } from "@/lib/moderateImages";
import { checkTextAllowed } from "@/lib/moderateText";
import { attachHashtags } from "@/lib/actions/hashtags";
import { parseHashtags } from "@/lib/hashtags";

export type ComparisonVisibility = "public" | "followers";
import { toTypeMeta, type PostType, type TypeMeta } from "@/lib/debateType";
export type { PostType };

export interface CreateComparisonInput {
  categoryId: string | null;
  prompt: string | null;
  options: { label: string; imageUrl: string | null; mediaUrl?: string | null; mediaType?: "video" | "audio" | null }[];
  funFact?: string | null;
  subject?: string | null;
  correctOptionIndex?: number | null;
  /** ISO timestamp - poll closes to voting and drops off the feed after this. */
  expiresAt?: string | null;
  /** Schedule: goes live at this time (5 min to 30 days ahead). */
  opensAt?: string | null;
  visibility?: ComparisonVisibility;
  sensitiveContent?: boolean;
  postType?: PostType;
  /** Post without your name. The author is stored privately (see 0097). */
  isAnonymous?: boolean;
  /** A new angle on a topic that's already live ("career goals only"). */
  angle?: string | null;
  /** Feed layout override (Poll Layouts.dc.html); validated against POLL_LAYOUTS. */
  pollLayout?: string | null;
  /** Per-type settings (scale ends, "Have you ever" variant). */
  typeMeta?: TypeMeta;
}

/** The live debate that already covers this topic (see 0107). */
export interface DuplicateTopic {
  id: string;
  prompt: string | null;
  angle: string | null;
  verified: boolean;
  trending: boolean;
  votes: number;
}

class DuplicateTopicError extends Error {
  constructor(public duplicate: DuplicateTopic, public isAngle: boolean) {
    super(
      isAngle
        ? "That angle is already being debated - jump in there, or try a different angle."
        : "This debate is already live. Vote on it, repost it, or add your own angle."
    );
  }
}

const MAX_LABEL_LENGTH = 60;
const MAX_PROMPT_LENGTH = 200;
const MAX_FUN_FACT_LENGTH = 500;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 8;
const MAX_TIER_ITEMS = 20;
const SIDES = "abcdefghijklmnopqrst".split("");
const MIN_EXPIRY_MINUTES = 10;
const MAX_EXPIRY_DAYS = 30;

function assertOwnMedia(url: string | null, type: string | null, userId: string): void {
  if (!url && !type) return;
  if (!url || (type !== "video" && type !== "audio")) throw new Error("Invalid clip.");
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid clip URL");
  }
  if (!parsed.hostname.endsWith(".supabase.co") || !parsed.pathname.includes(`/storage/v1/object/public/comparison-media/${userId}/`)) {
    throw new Error("Clip doesn't belong to this user");
  }
}

function assertOwnComparisonImageUrl(url: string | null, userId: string): void {
  if (url === null) return;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid image URL");
  }
  if (!parsed.hostname.endsWith(".supabase.co")) {
    throw new Error("Invalid image URL");
  }
  const expectedPrefix = `/storage/v1/object/public/comparison-images/${userId}/`;
  if (!parsed.pathname.includes(expectedPrefix)) {
    throw new Error("Image URL does not belong to this user");
  }
}

export interface SimilarComparison {
  id: string;
  prompt: string;
}

// Fuzzy check (pg_trgm similarity) shown before actually creating a
// comparison, so someone typing "iPhone or Samsung?" sees "Toyota or
// Honda?" style near-duplicates don't false-positive but a genuine
// "Samsung vs iPhone?" does. Read-only - never blocks creation itself,
// the caller decides whether to show a "create anyway" confirmation.
export async function checkSimilarComparisonsAction(prompt: string): Promise<SimilarComparison[]> {
  const trimmed = prompt.trim();
  if (trimmed.length < 4) return [];

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("find_similar_comparisons", { p_prompt: trimmed, p_limit: 3 });
  if (error) return [];

  return (data ?? []).map((r) => ({ id: r.id, prompt: r.prompt }));
}

// Production builds replace thrown server-action messages with a generic
// one, so user-facing errors are returned, not thrown.
export type CreateComparisonResult =
  | { id: string; error?: undefined }
  | { id?: undefined; error: string; duplicate?: DuplicateTopic; duplicateIsAngle?: boolean };

export async function createComparisonAction(input: CreateComparisonInput): Promise<CreateComparisonResult> {
  try {
    return { id: await createComparison(input) };
  } catch (e) {
    if (e instanceof DuplicateTopicError) {
      return { error: e.message, duplicate: e.duplicate, duplicateIsAngle: e.isAngle };
    }
    return { error: e instanceof Error ? e.message : "Something went wrong." };
  }
}

async function createComparison(input: CreateComparisonInput): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const isTier = input.postType === "tier_list";
  const minOptions = isTier ? 3 : MIN_OPTIONS;
  const maxOptions = isTier ? MAX_TIER_ITEMS : MAX_OPTIONS;
  if (input.options.length < minOptions || input.options.length > maxOptions) {
    throw new Error(`This needs between ${minOptions} and ${maxOptions} ${isTier ? "items" : "options"}.`);
  }

  for (const option of input.options) {
    assertOwnComparisonImageUrl(option.imageUrl, user.id);
    assertOwnMedia(option.mediaUrl ?? null, option.mediaType ?? null, user.id);
  }

  const labels = input.options.map((o) => o.label.trim());
  const prompt = input.prompt?.trim() || null;

  if (labels.some((label) => !label)) {
    throw new Error("Every option needs a label.");
  }
  if (labels.some((label) => label.length > MAX_LABEL_LENGTH)) {
    throw new Error(`Options must be ${MAX_LABEL_LENGTH} characters or fewer.`);
  }
  if (new Set(labels.map((l) => l.toLowerCase())).size !== labels.length) {
    throw new Error("Options need to be different from each other.");
  }
  if (prompt && prompt.length > MAX_PROMPT_LENGTH) {
    throw new Error(`The question must be ${MAX_PROMPT_LENGTH} characters or fewer.`);
  }

  const textBlocked = await checkTextAllowed(supabase, [prompt, ...labels]);
  if (textBlocked) throw new Error(textBlocked);

  if (input.postType === "prediction" && !input.expiresAt) throw new Error("A prediction needs a time when picks lock.");
  let opensAt: string | null = null;
  if (input.opensAt) {
    const o = new Date(input.opensAt);
    const lead = (o.getTime() - Date.now()) / 60_000;
    if (Number.isNaN(o.getTime()) || lead < 5) throw new Error("Schedule it at least 5 minutes from now.");
    if (lead > MAX_EXPIRY_DAYS * 24 * 60) throw new Error(`You can schedule up to ${MAX_EXPIRY_DAYS} days ahead.`);
    opensAt = o.toISOString();
  }
  const startMs = opensAt ? new Date(opensAt).getTime() : Date.now();
  let expiresAt: string | null = null;
  if (input.expiresAt) {
    const parsed = new Date(input.expiresAt);
    const minutesOut = (parsed.getTime() - startMs) / 60_000;
    if (Number.isNaN(parsed.getTime()) || minutesOut < MIN_EXPIRY_MINUTES) {
      throw new Error(`The end time must be at least 10 minutes after it ${opensAt ? "goes live" : "posts"}.`);
    }
    if (minutesOut > MAX_EXPIRY_DAYS * 24 * 60 + 1) {
      throw new Error(`It can run for ${MAX_EXPIRY_DAYS} days at most.`);
    }
    expiresAt = parsed.toISOString();
  }

  // One live debate per topic (and per angle of it). Followers-only posts
  // are your own circle, so they're exempt.
  const angle = input.angle?.trim().slice(0, 60) || null;
  let parentId: string | null = null;
  if ((input.visibility ?? "public") === "public") {
    const { data: topic } = await supabase.rpc("find_topic_conflict", {
      p_labels: labels,
      p_prompt: prompt ?? undefined,
      p_post_type: input.postType ?? "this_or_that",
      p_angle: angle ?? undefined,
      // Trivia is keyed by question + answers, so two different questions
      // with the same answer pair aren't duplicates.
      p_is_quiz: input.correctOptionIndex !== undefined && input.correctOptionIndex !== null,
    });
    const t = topic as { conflict: DuplicateTopic | null; root_id: string | null } | null;
    if (t?.conflict) throw new DuplicateTopicError(t.conflict, !!angle);
    if (angle && t?.root_id) parentId = t.root_id;
  }

  const funFact = input.funFact?.trim().slice(0, MAX_FUN_FACT_LENGTH) || null;
  const subject = input.subject?.trim() || null;
  const correctSide =
    input.correctOptionIndex !== undefined &&
    input.correctOptionIndex !== null &&
    input.correctOptionIndex >= 0 &&
    input.correctOptionIndex < input.options.length
      ? SIDES[input.correctOptionIndex]
      : null;

  await assertImagesAllowed(
    supabase,
    input.options.map((o) => o.imageUrl)
  );

  // Anonymous mode makes every post anonymous, like it does comments.
  const { data: me } = await supabase.from("profiles").select("anonymous_mode").eq("id", user.id).single();
  const isAnonymous = !!(input.isAnonymous || me?.anonymous_mode);

  const { data: comparison, error: comparisonError } = await supabase
    .from("comparisons")
    .insert({
      creator_id: user.id,
      is_anonymous: isAnonymous,
      category_id: input.categoryId,
      prompt,
      fun_fact: funFact,
      subject,
      correct_side: correctSide,
      expires_at: expiresAt,
      ...(opensAt ? { status: "scheduled", opens_at: opensAt } : {}),
      visibility: isAnonymous ? "public" : (input.visibility ?? "public"),
      sensitive_content: input.sensitiveContent ?? false,
      post_type: input.postType ?? "this_or_that",
      parent_id: parentId,
      angle: parentId ? angle : null,
      poll_layout: toPollLayout(input.pollLayout),
      type_meta: JSON.parse(JSON.stringify(toTypeMeta(input.typeMeta ?? {}))),
    })
    .select("id")
    .single();

  if (comparisonError) {
    if (comparisonError.code === "42501" || comparisonError.message?.includes("row-level security")) {
      throw new Error("You've created a lot of comparisons today - try again tomorrow.");
    }
    throw comparisonError;
  }

  const { error: optionsError } = await supabase.from("comparison_options").insert(
    input.options.map((option, i) => ({
      comparison_id: comparison.id,
      side: SIDES[i],
      label: labels[i],
      image_url: option.imageUrl,
      media_url: option.mediaUrl ?? null,
      media_type: option.mediaUrl ? (option.mediaType ?? null) : null,
    }))
  );

  if (optionsError) throw optionsError;

  const tags = parseHashtags(prompt);
  if (tags.length > 0) {
    // Best-effort — a hashtag hiccup shouldn't fail comparison creation.
    await attachHashtags(supabase, comparison.id, tags).catch(() => {});
  }

  return comparison.id as string;
}

interface RematchableComparison {
  id: string;
  prompt: string | null;
  category_id: string | null;
  expires_at: string | null;
  created_at: string;
  comparison_options: { side: string; label: string; image_url: string | null }[];
}

/** Starts a fresh round of an expired time-boxed comparison - same
 * prompt/category/options, zeroed vote counts, a new deadline matching the
 * original's duration. Returns the existing rematch's id if one was
 * already started, instead of creating a duplicate. */
export async function createRematchAction(originalComparisonId: string): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: existingRematch } = await supabase
    .from("comparisons")
    .select("id")
    .eq("rematch_of_id", originalComparisonId)
    .maybeSingle();
  if (existingRematch) return existingRematch.id;

  const { data: original, error: originalError } = await supabase
    .from("comparisons")
    .select("id, prompt, category_id, expires_at, created_at, comparison_options!comparison_options_comparison_id_fkey(side, label, image_url)")
    .eq("id", originalComparisonId)
    .single<RematchableComparison>();
  if (originalError) throw originalError;
  if (!original.expires_at) throw new Error("Only time-boxed debates can be rematched.");

  const originalDurationMs = new Date(original.expires_at).getTime() - new Date(original.created_at).getTime();
  const newExpiresAt = new Date(Date.now() + Math.max(originalDurationMs, MIN_EXPIRY_MINUTES * 60_000)).toISOString();

  const { data: rematch, error: rematchError } = await supabase
    .from("comparisons")
    .insert({
      creator_id: user.id,
      category_id: original.category_id,
      prompt: original.prompt,
      expires_at: newExpiresAt,
      rematch_of_id: originalComparisonId,
    })
    .select("id")
    .single();
  if (rematchError) throw rematchError;

  const options = [...original.comparison_options].sort((a, b) => a.side.localeCompare(b.side));
  const { error: optionsInsertError } = await supabase.from("comparison_options").insert(
    options.map((o) => ({
      comparison_id: rematch.id,
      side: o.side,
      label: o.label,
      image_url: o.image_url,
    }))
  );
  if (optionsInsertError) throw optionsInsertError;

  return rematch.id as string;
}
