"use server";

import { createClient } from "@/lib/supabase/server";
import { assertImagesAllowed } from "@/lib/moderateImages";
import { checkTextAllowed } from "@/lib/moderateText";

// Brackets (0118): every matchup is a normal two-option comparison; the
// settle sweep advances winners round by round until one is crowned.

export interface CreateBracketInput {
  title: string;
  size: 8 | 16;
  roundHours: 6 | 24 | 48;
  contenders: { label: string; imageUrl: string | null }[];
  categoryId: string | null;
  shuffle: boolean;
}

export async function createBracketAction(input: CreateBracketInput): Promise<{ id?: string; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Log in to start a bracket." };

  const title = input.title.trim();
  const labels = input.contenders.map((c) => c.label.trim());
  if (title.length < 3) return { error: "Give the bracket a title." };
  if (![8, 16].includes(input.size) || labels.length !== input.size) return { error: `Add all ${input.size} contenders.` };
  if (labels.some((l) => !l)) return { error: "Every contender needs a name." };
  if (new Set(labels.map((l) => l.toLowerCase())).size !== labels.length) return { error: "Two contenders have the same name." };

  const blocked = await checkTextAllowed(supabase, [title, ...labels]);
  if (blocked) return { error: blocked };
  try {
    await assertImagesAllowed(supabase, input.contenders.map((c) => c.imageUrl));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "One of the photos isn't allowed." };
  }

  const { data, error } = await supabase.rpc("create_bracket", {
    p_title: title,
    p_size: input.size,
    p_round_hours: input.roundHours,
    p_labels: labels,
    p_images: input.contenders.map((c) => c.imageUrl ?? ""),
    p_category_id: input.categoryId as string,
    p_shuffle: input.shuffle,
  });
  if (error || !data) {
    const m = error?.message ?? "";
    if (m.includes("3 brackets a day")) return { error: "You can start 3 brackets a day. Try again tomorrow." };
    if (m.includes("different")) return { error: "Two contenders have the same name." };
    return { error: "Couldn't start the bracket. Try again." };
  }
  return { id: data as string };
}

export interface BracketMatch {
  comparisonId: string;
  round: number;
  match: number;
  roundName: string;
  expiresAt: string | null;
  settled: boolean;
  sides: { optionId: string; seed: number; label: string; imageUrl: string | null; votes: number }[];
  /** Seed that went through (settled matches only); ties go to the better seed. */
  winnerSeed: number | null;
  myOptionId: string | null;
}

export interface BracketView {
  id: string;
  title: string;
  size: number;
  roundHours: number;
  currentRound: number;
  status: "live" | "done";
  championSeed: number | null;
  creatorId: string;
  contenders: { seed: number; label: string; imageUrl: string | null }[];
  matches: BracketMatch[];
}

export async function getBracket(id: string): Promise<BracketView | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const [{ data: b }, { data: contenders }, { data: rows }, { data: auth }] = await Promise.all([
    supabase.from("brackets").select("*").eq("id", id).maybeSingle(),
    supabase.from("bracket_contenders").select("seed, label, image_url").eq("bracket_id", id).order("seed"),
    supabase
      .from("comparisons")
      .select("id, type_meta, expires_at, final_result_notified_at, comparison_options(id, side, label, image_url, vote_count)")
      .eq("bracket_id", id),
    supabase.auth.getUser(),
  ]);
  if (!b) return null;

  const ids = (rows ?? []).map((r) => r.id);
  const mine = new Map<string, string>();
  if (auth.user && ids.length) {
    const { data: votes } = await supabase
      .from("votes")
      .select("comparison_id, option_id")
      .eq("user_id", auth.user.id)
      .in("comparison_id", ids);
    for (const v of votes ?? []) mine.set(v.comparison_id, v.option_id);
  }

  const matches: BracketMatch[] = (rows ?? []).map((r) => {
    const meta = (r.type_meta ?? {}) as { round?: number; match?: number; roundName?: string; seeds?: number[] };
    const seeds = meta.seeds ?? [0, 0];
    const opts = [...(r.comparison_options ?? [])].sort((x, y) => x.side.localeCompare(y.side));
    const sides = opts.map((o, i) => ({
      optionId: o.id,
      seed: seeds[i] ?? 0,
      label: o.label,
      imageUrl: o.image_url,
      votes: o.vote_count,
    }));
    const settled = !!r.final_result_notified_at;
    let winnerSeed: number | null = null;
    if (settled && sides.length === 2) {
      const [a, c] = sides;
      winnerSeed = a.votes > c.votes ? a.seed : c.votes > a.votes ? c.seed : Math.min(a.seed, c.seed);
    }
    return {
      comparisonId: r.id,
      round: meta.round ?? 1,
      match: meta.match ?? 1,
      roundName: meta.roundName ?? "",
      expiresAt: r.expires_at,
      settled,
      sides,
      winnerSeed,
      myOptionId: mine.get(r.id) ?? null,
    };
  });
  matches.sort((x, y) => x.round - y.round || x.match - y.match);

  return {
    id: b.id,
    title: b.title,
    size: b.size,
    roundHours: b.round_hours,
    currentRound: b.current_round,
    status: b.status === "done" ? "done" : "live",
    championSeed: b.champion_seed,
    creatorId: b.creator_id,
    contenders: (contenders ?? []).map((c) => ({ seed: c.seed, label: c.label, imageUrl: c.image_url })),
    matches,
  };
}
