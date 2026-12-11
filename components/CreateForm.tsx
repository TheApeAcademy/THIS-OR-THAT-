"use client";

import { DurationPicker } from "@/components/create/DurationPicker";
import { GoesLivePicker, scheduleError } from "@/components/create/WhenPicker";
import { track } from "@/lib/analytics";

import { useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { createClient } from "@/lib/supabase/client";
import {
  createComparisonAction,
  checkSimilarComparisonsAction,
  type ComparisonVisibility,
  type PostType,
  type SimilarComparison,
  type DuplicateTopic,
} from "@/lib/actions/createComparison";
import { PLAY_SUBJECTS } from "@/lib/playFeed";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { CreateBracketForm } from "@/components/bracket/CreateBracketForm";
import { CreateDuelForm } from "@/components/CreateDuelForm";
import { CreatePreview } from "@/components/CreatePreview";
import { StockPhotoPicker } from "@/components/StockPhotoPicker";
import { CameraIcon, SparkleIcon } from "@/components/ui/icons";
import { resolveLayout } from "@/components/poll/PollOptions";
import type { PollLayout } from "@/lib/pollLayout";
import { Sheet } from "@/components/ui/Sheet";
import { MAX_TIER_ITEMS, SCALE_DEFAULT, SCALE_PRESETS, TIER_DEFAULT, TIER_PRESETS, type TypeMeta } from "@/lib/debateType";

interface Category {
  id: string;
  slug: string;
  label: string;
  emoji: string | null;
}

interface OptionDraft {
  key: string;
  label: string;
  file: File | null;
  /** Set when a stock photo (Unsplash/Pexels) was picked instead of an upload - already re-hosted under this user's own storage path. */
  stockImageUrl: string | null;
  /** Optional short video or audio clip (≤30s, ≤20MB). */
  mediaFile?: File | null;
}

const MAX_CLIP_SECONDS = 30;
const MAX_CLIP_BYTES = 20 * 1024 * 1024;

function clipKind(file: File): "video" | "audio" | null {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return null;
}

function clipDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(file.type.startsWith("video/") ? "video" : "audio");
    const url = URL.createObjectURL(file);
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(el.duration);
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(Number.NaN);
    };
    el.src = url;
  });
}

async function uploadClip(file: File): Promise<string> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  const ext = file.name.split(".").pop() || (file.type.startsWith("video/") ? "mp4" : "m4a");
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("comparison-media").upload(path, file, { contentType: file.type });
  if (error) throw new Error("Couldn't upload your clip - try a shorter or smaller one.");
  return supabase.storage.from("comparison-media").getPublicUrl(path).data.publicUrl;
}

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 8;

// The type picker (Debate Types.dc.html, section 06): two most-used types
// one tap away, the rest a row down. "Poll" is This or That with 3+ slots.
type PickerValue = PostType | "poll" | "duel";
const TYPE_PICKER: { value: PickerValue; label: string; description: string; glyph: string; top?: boolean }[] = [
  { value: "this_or_that", label: "This or That", description: "Two sides, photos", glyph: "◧", top: true },
  { value: "yes_no", label: "Yes / No", description: "One question, one tap", glyph: "✓", top: true },
  { value: "poll", label: "Poll", description: "3–8 options", glyph: "☰" },
  { value: "scale", label: "Scale", description: "How much?", glyph: "⋯" },
  { value: "tier_list", label: "Tier list", description: "S to D", glyph: "▤" },
  { value: "prediction", label: "Predict", description: "Call it early", glyph: "◔" },
  { value: "bracket", label: "Bracket", description: "8 or 16 face off", glyph: "⊢" },
  { value: "hot_take", label: "Hot take", description: "Agree or not", glyph: "✺" },
  { value: "ranked_choice", label: "Ranked", description: "Rank every option", glyph: "≡" },
  { value: "duel", label: "Duel", description: "You vs a friend", glyph: "⚔" },
];

const LAYOUT_CHOICES: { value: PollLayout; label: string; glyph: string; hint: string }[] = [
  { value: "auto", label: "Auto", glyph: "A", hint: "" },
  { value: "grid", label: "Grid", glyph: "▦", hint: "Equal 2-column grid. Best for 3–4 photos." },
  { value: "mosaic", label: "Mosaic", glyph: "▚", hint: "One hero tile and smaller ones. Photo polls only - every option needs a photo." },
  { value: "carousel", label: "Carousel", glyph: "⇆", hint: "Next option bleeds in from the right. Swipe or tap the arrow." },
  { value: "bars", label: "Bars", glyph: "☰", hint: "Text list that fills as results come in. Good for text-only or 5+ options." },
];
const LAYOUT_HINTS: Record<string, string> = {
  split: "Two halves, swipe to vote.",
  grid: "Equal 2-column grid. Best for 3–4 photos.",
  mosaic: "One hero tile and smaller ones. Photo polls only.",
  carousel: "Next option bleeds in from the right. Swipe or tap the arrow.",
  bars: "Text list that fills as results come in.",
};


async function uploadImage(file: File): Promise<string> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const ext = file.name.split(".").pop();
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage.from("comparison-images").upload(path, file);
  if (error) throw error;

  const { data } = supabase.storage.from("comparison-images").getPublicUrl(path);
  return data.publicUrl;
}

export function CreateForm({
  categories,
  anonymousMode = false,
  username = null,
}: {
  categories: Category[];
  anonymousMode?: boolean;
  username?: string | null;
}) {
  const router = useRouter();
  const makeKey = useId();
  const [mode, setMode] = useState<"comparison" | "duel" | "bracket">("comparison");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState<OptionDraft[]>([
    { key: `${makeKey}-0`, label: "", file: null, stockImageUrl: null },
    { key: `${makeKey}-1`, label: "", file: null, stockImageUrl: null },
  ]);
  const [isTrivia, setIsTrivia] = useState(false);
  const [funFact, setFunFact] = useState("");
  const [subject, setSubject] = useState("");
  const [correctIndex, setCorrectIndex] = useState<number | null>(null);
  const [expiryMinutes, setExpiryMinutes] = useState<number | null>(null);
  // null = goes live on Post; a date = scheduled (only the creator sees it until then).
  const [opensAt, setOpensAt] = useState<Date | null>(null);
  const [postType, setPostType] = useState<PostType>("this_or_that");
  const [hotTakeStatement, setHotTakeStatement] = useState("");
  const [visibility, setVisibility] = useState<ComparisonVisibility>("public");
  const [sensitiveContent, setSensitiveContent] = useState(false);
  const [isAnonymous, setIsAnonymous] = useState(anonymousMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [similar, setSimilar] = useState<SimilarComparison[] | null>(null);
  const [duplicate, setDuplicate] = useState<DuplicateTopic | null>(null);
  const [angle, setAngle] = useState("");
  const [checkingSimilar, setCheckingSimilar] = useState(false);
  const [dismissedSimilarFor, setDismissedSimilarFor] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pollLayout, setPollLayout] = useState<PollLayout>("auto");
  const [typeSheetOpen, setTypeSheetOpen] = useState(false);
  const [yesNoLabels, setYesNoLabels] = useState<[string, string]>(["Yes", "No"]);
  const [renameAnswers, setRenameAnswers] = useState(false);
  const [haveYouEver, setHaveYouEver] = useState(false);
  const [scaleEnds, setScaleEnds] = useState(SCALE_DEFAULT);
  const [tierItems, setTierItems] = useState<string[]>(["", "", "", ""]);
  const [tierNames, setTierNames] = useState<string[]>(TIER_DEFAULT);
  const [customTiers, setCustomTiers] = useState("");

  const selectedCategory = useMemo(() => categories.find((c) => c.id === categoryId), [categories, categoryId]);
  const isTriviaCategory = selectedCategory?.slug === "trivia";
  const isHotTake = postType === "hot_take";
  const isYesNo = postType === "yes_no";
  const isScale = postType === "scale";
  const isTier = postType === "tier_list";
  // Types with a fixed answer set: no option editor, no layout, no preview.
  const fixedAnswers = isHotTake || isYesNo || isScale || isTier;
  const tierFilled = tierItems.map((t) => t.trim()).filter(Boolean);
  const tierValid =
    tierFilled.length >= 3 && new Set(tierFilled.map((t) => t.toLowerCase())).size === tierFilled.length && tierNames.length >= 2;

  const trimmedLabels = options.map((o) => o.label.trim());
  const allFilled = trimmedLabels.every((l) => l.length > 0);
  const filledLabels = trimmedLabels.filter(Boolean).map((l) => l.toLowerCase());
  const noDuplicates = new Set(filledLabels).size === filledLabels.length;
  const triviaValid = !isTriviaCategory || !isTrivia || (funFact.trim().length > 0 && correctIndex !== null);
  const yesNoValid =
    !!yesNoLabels[0].trim() && !!yesNoLabels[1].trim() && yesNoLabels[0].trim().toLowerCase() !== yesNoLabels[1].trim().toLowerCase();
  const scaleValid = !!scaleEnds.left.trim() && !!scaleEnds.right.trim();
  const canSubmit = (opensAt && scheduleError(opensAt) ? false : true) && (isHotTake
    ? hotTakeStatement.trim().length > 0 && !isSubmitting
    : isYesNo
      ? prompt.trim().length > 0 && yesNoValid && !isSubmitting
      : isScale
        ? prompt.trim().length > 0 && scaleValid && !isSubmitting
        : isTier
          ? prompt.trim().length > 0 && tierValid && !isSubmitting
        : postType === "prediction" && !expiryMinutes
          ? false
          : allFilled && noDuplicates && triviaValid && !isSubmitting);

  const updateOption = (key: string, patch: Partial<OptionDraft>) => {
    setOptions((prev) => prev.map((o) => (o.key === key ? { ...o, ...patch } : o)));
  };

  const improveQuestion = async () => {
    if (!prompt.trim() || trimmedLabels.filter(Boolean).length < 2) return;
    setAiLoading(true);
    setAiError(null);
    setAiSuggestion(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.functions.invoke<{ suggestion?: string; error?: string }>(
        "improve-question",
        { body: { prompt: prompt.trim(), options: trimmedLabels.filter(Boolean) } }
      );
      if (error || data?.error) {
        setAiError("Couldn't get a suggestion right now.");
      } else if (data?.suggestion) {
        setAiSuggestion(data.suggestion);
      }
    } catch {
      setAiError("Couldn't get a suggestion right now.");
    } finally {
      setAiLoading(false);
    }
  };

  const createAnyway = () => {
    setDismissedSimilarFor(prompt.trim());
    setSimilar(null);
    handleSubmit();
  };

  const addOption = () => {
    if (options.length >= MAX_OPTIONS) return;
    setOptions((prev) => [
      ...prev,
      { key: `${makeKey}-${prev.length}-${Date.now()}`, label: "", file: null, stockImageUrl: null },
    ]);
  };

  const removeOption = (key: string) => {
    if (options.length <= MIN_OPTIONS) return;
    setOptions((prev) => prev.filter((o) => o.key !== key));
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;

    // Skip for hot takes (no real "question" text to compare) and skip
    // re-checking once the user has already seen and dismissed this exact
    // prompt's similar-debates warning.
    if (!duplicate && !isHotTake && prompt.trim() && prompt.trim() !== dismissedSimilarFor) {
      setCheckingSimilar(true);
      const found = await checkSimilarComparisonsAction(prompt).catch(() => []);
      setCheckingSimilar(false);
      if (found.length > 0) {
        setSimilar(found);
        return;
      }
    }

    setSimilar(null);
    setIsSubmitting(true);
    setError(null);
    try {
      const submitOptions = isHotTake
        ? [
            { label: "Agree", imageUrl: null },
            { label: "Disagree", imageUrl: null },
          ]
        : isYesNo
          ? yesNoLabels.map((l) => ({ label: l.trim(), imageUrl: null }))
          : isScale
            ? [scaleEnds.left.trim(), "2", "3", "4", scaleEnds.right.trim()].map((label) => ({ label, imageUrl: null }))
            : isTier
              ? tierFilled.map((label) => ({ label, imageUrl: null }))
            : await Promise.all(
            options.map(async (o, i) => ({
              label: trimmedLabels[i],
              imageUrl: o.stockImageUrl ?? (o.file ? await uploadImage(o.file) : null),
              mediaUrl: o.mediaFile ? await uploadClip(o.mediaFile) : null,
              mediaType: o.mediaFile ? clipKind(o.mediaFile) : null,
            }))
          );

      // Date.now() here runs inside this onClick/onPublish handler, never
      // during render, so it's not the render-purity issue this rule exists
      // to catch.
      // eslint-disable-next-line react-hooks/purity
      const startMs = opensAt ? opensAt.getTime() : Date.now();
      const expiresAt = expiryMinutes ? new Date(startMs + expiryMinutes * 60 * 1000).toISOString() : null;
      const typeMeta: TypeMeta = isYesNo
        ? haveYouEver
          ? { variant: "have_you_ever" }
          : {}
        : isScale
          ? { left: scaleEnds.left.trim(), right: scaleEnds.right.trim() }
          : isTier
            ? { tiers: tierNames }
            : {};
      const result = await createComparisonAction({
        categoryId: categoryId || null,
        prompt: isHotTake ? hotTakeStatement.trim() : prompt.trim() || null,
        options: submitOptions,
        funFact: isTriviaCategory && isTrivia ? funFact.trim() : null,
        subject: isTriviaCategory && isTrivia ? subject || null : null,
        correctOptionIndex: isTriviaCategory && isTrivia && !fixedAnswers ? correctIndex : null,
        expiresAt,
        opensAt: opensAt ? opensAt.toISOString() : null,
        visibility,
        sensitiveContent,
        isAnonymous,
        postType: postType === "this_or_that" && options.length > 2 ? "multi_choice" : postType,
        angle: duplicate ? angle.trim() || null : null,
        pollLayout: postType === "ranked_choice" || fixedAnswers ? "auto" : pollLayout,
        typeMeta,
      });

      if (result.error !== undefined && result.duplicate) {
        setDuplicate(result.duplicate);
        setError(result.duplicateIsAngle ? result.error : null);
        return;
      }
      if (result.error !== undefined) throw new Error(result.error);
      track("debate_created");
      router.push(`/comparison/${result.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setIsSubmitting(false);
    }
  };

  const n = options.length;
  const everyHasPhoto = options.every((o) => o.file || o.stockImageUrl);
  const layoutAllowed = (l: PollLayout) =>
    l === "auto" || l === "bars" || (l === "grid" && n >= 3 && n <= 6) || (l === "mosaic" && n >= 3 && n <= 6 && everyHasPhoto) || (l === "carousel" && n >= 3);
  const effectiveLayout = resolveLayout(
    layoutAllowed(pollLayout) ? pollLayout : "auto",
    options.map((o) => ({ imageUrl: o.file || o.stockImageUrl ? "x" : null }))
  );
  const layoutHint =
    (pollLayout === "auto" ? `Auto → ${effectiveLayout}. ` : "") + (LAYOUT_HINTS[effectiveLayout] ?? "");
  const canPreview = canSubmit && !checkingSimilar;
  const primaryAction = () => (fixedAnswers ? handleSubmit() : setPreviewOpen(true));
  const pickerValue: PickerValue = mode === "duel" ? "duel" : mode === "bracket" ? "bracket" : postType === "this_or_that" && n > 2 ? "poll" : postType;
  const pickerCurrent = TYPE_PICKER.find((t) => t.value === pickerValue) ?? TYPE_PICKER[0];
  const chooseType = (v: PickerValue) => {
    setTypeSheetOpen(false);
    if (v === "duel" || v === "bracket") {
      setMode(v);
      return;
    }
    setMode("comparison");
    if (v === "poll") {
      setPostType("this_or_that");
      if (options.length < 3) addOption();
      return;
    }
    if (v === "this_or_that" && options.length > 2) setOptions((prev) => prev.slice(0, 2));
    if (v === "prediction" && expiryMinutes === null) setExpiryMinutes(24 * 60);
    setPostType(v);
  };

  return (
    <div className="mx-auto max-w-md px-4 pb-8">
      <div
        className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-2 bg-background/90 px-4 pb-3 backdrop-blur-xl"
        style={{ paddingTop: "calc(var(--safe-top) * 0 + 12px)" }}
      >
        <button type="button" onClick={() => router.back()} className="tap-scale text-base text-text-secondary">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => setTypeSheetOpen(true)}
          className="tap-scale flex items-center gap-1.5 rounded-full bg-surface-raised px-3.5 py-2 text-[14px] font-semibold text-text-primary"
          aria-haspopup="dialog"
        >
          <span aria-hidden className="text-text-secondary">{pickerCurrent.glyph}</span>
          {pickerCurrent.label}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden className="text-text-secondary">
            <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {mode !== "comparison" ? (
          <span className="w-[42px]" aria-hidden />
        ) : (
          <button
            type="button"
            onClick={primaryAction}
            disabled={!canPreview}
            className="tap-scale text-base font-semibold text-accent disabled:opacity-35"
          >
            {isSubmitting ? "…" : opensAt ? "Schedule" : "Post"}
          </button>
        )}
      </div>

      {mode === "duel" ? (
        <div className="pt-2">
          <CreateDuelForm categories={categories} />
        </div>
      ) : mode === "bracket" ? (
        <div className="pt-3">
          <CreateBracketForm categories={categories} />
        </div>
      ) : (
        <div className="space-y-5 pt-3">
          {isHotTake ? (
            <AutoGrowTextarea
              value={hotTakeStatement}
              onChange={setHotTakeStatement}
              placeholder="State your hot take…"
              maxLength={200}
            />
          ) : (
            <div>
              <AutoGrowTextarea
                value={prompt}
                onChange={(v) => {
                  setPrompt(v);
                  setAiSuggestion(null);
                  setSimilar(null);
                }}
                placeholder="Ask something…"
                maxLength={200}
              />
              <div className={clsx("mt-3 flex flex-wrap gap-2", (isYesNo || isScale || isTier) && "hidden")}>
                <button
                  type="button"
                  onClick={improveQuestion}
                  disabled={aiLoading || !prompt.trim() || trimmedLabels.filter(Boolean).length < 2}
                  title={!prompt.trim() ? "Write a question and two options first" : undefined}
                  className="tap-scale inline-flex items-center gap-1.5 rounded-full bg-surface-raised px-3 py-1.5 text-[13px] font-semibold text-accent disabled:opacity-45"
                >
                  <SparkleIcon size={12} /> {aiLoading ? "Thinking…" : "Improve with AI"}
                </button>
              </div>
            </div>
          )}

          {aiError && <p className="text-xs text-text-secondary">{aiError}</p>}
          {aiSuggestion && aiSuggestion !== prompt.trim() && (
            <div className="space-y-2.5 rounded-[20px] bg-surface-raised p-4">
              <p className="label-mono text-accent">Suggested rewrite</p>
              <p className="text-[15px] text-text-primary">{aiSuggestion}</p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    setPrompt(aiSuggestion);
                    setAiSuggestion(null);
                  }}
                >
                  Use this
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setAiSuggestion(null)}>
                  Keep mine
                </Button>
              </div>
            </div>
          )}

          {duplicate && (
            <div className="space-y-3 rounded-[20px] bg-surface-raised p-4">
              <div>
                <p className="text-lg font-semibold text-text-primary">
                  Already <span className="serif-or">live</span> {duplicate.verified ? "✓" : ""}
                </p>
                <p className="mt-1 text-sm text-text-secondary">
                  {duplicate.prompt || "Same matchup"}
                  {duplicate.angle ? ` · ${duplicate.angle}` : ""}. One debate per topic keeps the votes in one place.
                </p>
                <p className="label-mono mt-1.5 text-text-muted">{duplicate.votes.toLocaleString()} {duplicate.votes === 1 ? "vote" : "votes"}</p>
              </div>
              <a
                href={`/comparison/${duplicate.id}`}
                className="tap-scale flex h-11 items-center justify-center rounded-full bg-this text-sm font-semibold text-this-contrast"
              >
                Vote / repost it
              </a>
              <div className="space-y-2">
                <p className="label-mono text-text-muted">Or add your own angle</p>
                <input
                  value={angle}
                  onChange={(e) => setAngle(e.target.value)}
                  maxLength={60}
                  placeholder="e.g. career goals only, prime vs prime, in 2026"
                  className="h-11 w-full rounded-[14px] border border-border bg-surface px-3.5 text-sm text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
                />
                <Button size="md" className="w-full" onClick={handleSubmit} disabled={angle.trim().length < 2 || isSubmitting}>
                  Post as a new angle
                </Button>
              </div>
            </div>
          )}

          {similar && similar.length > 0 && (
            <div className="space-y-3 rounded-[24px] bg-surface-raised p-5">
              <div>
                <p className="text-xl font-semibold tracking-tight text-text-primary">
                  Similar debates <span className="serif-or">already exist</span>
                </p>
                <p className="mt-1 text-sm text-text-secondary">Joining one gets you more votes. You can still post yours.</p>
              </div>
              <ul className="space-y-2">
                {similar.map((sim) => (
                  <li key={sim.id}>
                    <a
                      href={`/comparison/${sim.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3"
                    >
                      <span className="text-sm font-semibold text-text-primary">{sim.prompt}</span>
                      <span className="shrink-0 text-sm font-semibold text-accent">Open</span>
                    </a>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2 pt-1">
                <Button variant="secondary" className="flex-1" onClick={createAnyway} disabled={isSubmitting}>
                  Post mine anyway
                </Button>
                <Button className="flex-1 !bg-this !text-this-contrast" onClick={() => setSimilar(null)}>
                  Edit
                </Button>
              </div>
            </div>
          )}

          {isYesNo && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 overflow-hidden rounded-[28px]" style={{ height: 150 }}>
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className={clsx("flex flex-col justify-end p-4", i === 0 ? "bg-this text-this-contrast" : "bg-accent text-white")}
                  >
                    <span className="label-mono opacity-70">{i === 0 ? "Swipe →" : "← Swipe"}</span>
                    {renameAnswers && !haveYouEver ? (
                      <input
                        value={yesNoLabels[i]}
                        maxLength={24}
                        aria-label={i === 0 ? "First answer" : "Second answer"}
                        onChange={(e) => setYesNoLabels((prev) => (i === 0 ? [e.target.value, prev[1]] : [prev[0], e.target.value]))}
                        className="mt-1 w-full border-b border-current/40 bg-transparent text-[26px] font-semibold tracking-[-0.02em] outline-none"
                      />
                    ) : (
                      <span className="mt-1 text-[26px] font-semibold tracking-[-0.02em]">{yesNoLabels[i]}</span>
                    )}
                  </div>
                ))}
              </div>
              <div className="divide-y divide-border overflow-hidden rounded-2xl bg-surface-raised">
                <label className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <span>
                    <span className="block text-[15px] font-medium text-text-primary">&ldquo;Have you ever…&rdquo; style</span>
                    <span className="block text-[13px] text-text-secondary">Guilty or Never. Answers are never shown on anyone&apos;s profile.</span>
                  </span>
                  <Toggle
                    checked={haveYouEver}
                    onChange={(v) => {
                      setHaveYouEver(v);
                      setYesNoLabels(v ? ["Guilty", "Never"] : ["Yes", "No"]);
                      if (v && !prompt.trim()) setPrompt("Have you ever ");
                    }}
                    label="Have you ever style"
                  />
                </label>
                {!haveYouEver && (
                  <button
                    type="button"
                    onClick={() => setRenameAnswers((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-3.5 text-left text-[15px] font-medium text-text-primary"
                  >
                    Rename answers
                    <span className="text-[13px] text-text-secondary">{renameAnswers ? "Done" : `${yesNoLabels[0]} / ${yesNoLabels[1]} ›`}</span>
                  </button>
                )}
              </div>
              {!yesNoValid && <p className="text-xs text-danger">Both answers need a name, and they can&apos;t match.</p>}
            </div>
          )}

          {isScale && (
            <div className="space-y-3">
              <p className="label-mono text-text-muted">Scale ends</p>
              <div className="grid grid-cols-2 gap-2">
                {(["left", "right"] as const).map((side) => (
                  <label key={side} className="rounded-2xl bg-surface-raised px-4 py-3">
                    <span className="label-mono block text-text-muted">{side === "left" ? "Left · 1" : "Right · 5"}</span>
                    <input
                      value={scaleEnds[side]}
                      maxLength={24}
                      onChange={(e) => setScaleEnds((prev) => ({ ...prev, [side]: e.target.value }))}
                      className="mt-1 w-full bg-transparent text-[16px] font-semibold text-text-primary outline-none"
                    />
                  </label>
                ))}
              </div>
              <p className="label-mono pt-1 text-text-muted">Quick presets</p>
              <div className="flex flex-wrap gap-2">
                {[SCALE_DEFAULT, ...SCALE_PRESETS].map((p) => {
                  const active = p.left === scaleEnds.left && p.right === scaleEnds.right;
                  return (
                    <button
                      key={p.left + p.right}
                      type="button"
                      onClick={() => setScaleEnds(p)}
                      className={clsx(
                        "tap-scale rounded-full border px-3 py-1.5 text-[13px] font-medium",
                        active ? "border-accent bg-accent/10 text-accent" : "border-border text-text-secondary"
                      )}
                    >
                      {p.left} ↔ {p.right}
                    </button>
                  );
                })}
              </div>
              <div className="rounded-[22px] bg-surface-2 px-4 py-4">
                <p className="label-mono mb-3 text-text-muted">Preview</p>
                <div className="flex items-center justify-between">
                  {[58, 50, 44, 50, 58].map((sz, i) => (
                    <span
                      key={i}
                      className="flex items-center justify-center rounded-full border-2 border-border-strong font-mono text-[14px] text-text-secondary"
                      style={{ width: sz * 0.8, height: sz * 0.8 }}
                    >
                      {i + 1}
                    </span>
                  ))}
                </div>
                <div className="mt-2 flex justify-between text-[12px] font-semibold text-text-primary">
                  <span>{scaleEnds.left || "…"}</span>
                  <span>{scaleEnds.right || "…"}</span>
                </div>
              </div>
            </div>
          )}

          {isTier && (
            <div className="space-y-3">
              <p className="label-mono text-text-muted">
                Items · {tierFilled.length} of {MAX_TIER_ITEMS}
              </p>
              <div className="divide-y divide-border overflow-hidden rounded-2xl bg-surface-raised">
                {tierItems.map((item, i) => (
                  <div key={i} className="flex items-center gap-2 px-4 py-2.5">
                    <span className="w-5 font-mono text-[12px] text-text-muted">{i + 1}</span>
                    <input
                      value={item}
                      maxLength={60}
                      placeholder={["Egusi", "Efo riro", "Ogbono", "Banga"][i] ?? "Another item"}
                      aria-label={`Item ${i + 1}`}
                      onChange={(e) => setTierItems((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))}
                      className="min-w-0 flex-1 bg-transparent text-[15px] font-medium text-text-primary outline-none placeholder:text-text-muted"
                    />
                    {tierItems.length > 3 && (
                      <button
                        type="button"
                        aria-label={`Remove item ${i + 1}`}
                        onClick={() => setTierItems((prev) => prev.filter((_, j) => j !== i))}
                        className="tap-scale px-1 text-text-muted"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                {tierItems.length < MAX_TIER_ITEMS && (
                  <button
                    type="button"
                    onClick={() => setTierItems((prev) => [...prev, ""])}
                    className="w-full px-4 py-3 text-left text-[15px] font-semibold text-accent"
                  >
                    + Add item
                  </button>
                )}
              </div>
              <p className="label-mono pt-1 text-text-muted">Tier names</p>
              <div className="flex flex-wrap gap-2">
                {TIER_PRESETS.map((p) => {
                  const active = p.join() === tierNames.join() && !customTiers;
                  return (
                    <button
                      key={p.join()}
                      type="button"
                      onClick={() => {
                        setCustomTiers("");
                        setTierNames(p);
                      }}
                      className={clsx(
                        "tap-scale rounded-full border px-3 py-1.5 text-[13px] font-medium",
                        active ? "border-accent bg-accent/10 text-accent" : "border-border text-text-secondary"
                      )}
                    >
                      {p.join(" · ")}
                    </button>
                  );
                })}
              </div>
              <input
                value={customTiers}
                placeholder="Custom: Must try, Fine, Skip"
                maxLength={90}
                onChange={(e) => {
                  setCustomTiers(e.target.value);
                  const names = e.target.value
                    .split(",")
                    .map((t) => t.trim().slice(0, 16))
                    .filter(Boolean)
                    .slice(0, 6);
                  setTierNames(names.length >= 2 ? names : TIER_DEFAULT);
                }}
                className="w-full rounded-2xl bg-surface-raised px-4 py-3 text-[15px] text-text-primary outline-none placeholder:text-text-muted"
              />
              {!tierValid && tierFilled.length > 0 && (
                <p className="text-xs text-danger">Add at least 3 different items.</p>
              )}
            </div>
          )}

          {!fixedAnswers && (
            <>
              {postType === "ranked_choice" && (
                <p className="text-sm text-text-secondary">Voters will rank these options instead of picking just one.</p>
              )}

              <div
                className={clsx("grid gap-1 overflow-hidden rounded-[28px]", n === 2 ? "grid-cols-2" : "grid-cols-2")}
                style={{ gridAutoRows: n === 2 ? "300px" : "200px" }}
              >
                {options.map((option, i) => (
                  <OptionField
                    key={option.key}
                    index={i}
                    count={n}
                    value={option.label}
                    onChange={(v) => updateOption(option.key, { label: v })}
                    file={option.file}
                    onFile={(f) => updateOption(option.key, { file: f, stockImageUrl: f ? null : option.stockImageUrl })}
                    stockImageUrl={option.stockImageUrl}
                    onStockImageUrl={(url) => updateOption(option.key, { stockImageUrl: url, file: null })}
                    mediaFile={option.mediaFile ?? null}
                    onMediaFile={(f) => updateOption(option.key, { mediaFile: f })}
                    onRemove={n > MIN_OPTIONS ? () => removeOption(option.key) : undefined}
                  />
                ))}
              </div>

              {n < MAX_OPTIONS && (
                <button type="button" onClick={addOption} className="tap-scale -mt-1 text-sm text-text-secondary">
                  <span className="font-semibold text-text-primary">+ Add option</span> · up to {MAX_OPTIONS}
                </button>
              )}
              {!noDuplicates && <p className="text-sm text-danger">Options need to be different from each other.</p>}

              {postType !== "ranked_choice" && n > 2 && (
                <div>
                  <p className="section-label mb-2.5">Layout · {n} options</p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {LAYOUT_CHOICES.map((l) => {
                      const allowed = layoutAllowed(l.value);
                      const active = pollLayout === l.value;
                      return (
                        <button
                          key={l.value}
                          type="button"
                          disabled={!allowed}
                          onClick={() => setPollLayout(l.value)}
                          className="tap-scale flex flex-col items-center gap-1.5 disabled:opacity-30"
                        >
                          <span
                            className={clsx(
                              "flex aspect-square w-full items-center justify-center rounded-[14px] bg-surface-raised font-mono text-base font-semibold",
                              active ? "text-accent ring-2 ring-accent" : "text-text-secondary"
                            )}
                          >
                            {l.glyph}
                          </span>
                          <span className={clsx("text-[11px]", active ? "text-text-primary" : "text-text-secondary")}>{l.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2.5 text-[13px] leading-snug text-text-secondary">{layoutHint}</p>
                </div>
              )}

              <DurationPicker
                minutes={expiryMinutes}
                onChange={setExpiryMinutes}
                label={postType === "prediction" ? "Picks lock in" : "Time limit"}
                allowNoLimit={postType !== "prediction"}
                startsAt={opensAt}
                defaultMode={postType === "prediction" ? "endsAt" : "length"}
                key={postType === "prediction" ? "predict" : "poll"}
              />
              {postType === "prediction" && (
                <p className="mt-2 text-[12.5px] text-text-secondary">
                  Set it to lock before it happens (kickoff, the award show). Afterwards you settle the result and right pickers earn points.
                </p>
              )}

              <GoesLivePicker opensAt={opensAt} onChange={setOpensAt} lengthMinutes={expiryMinutes} />

              {categories.length > 0 && (
                <label className="flex h-[52px] items-center justify-between gap-3 rounded-2xl bg-surface-raised px-4">
                  <span className="text-[15px] text-text-primary">Category</span>
                  <span className="relative flex items-center gap-1 text-[15px] text-text-secondary">
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="cursor-pointer appearance-none bg-transparent pr-4 text-right text-text-secondary outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-0">›</span>
                  </span>
                </label>
              )}
            </>
          )}

          <div className="divide-y divide-border overflow-hidden rounded-2xl bg-surface-raised">
            <SettingRow
              title="Post anonymously"
              body={
                anonymousMode
                  ? "Anonymous mode is on - all your posts go out without your name."
                  : "Your name won't show anywhere on this debate. You can still edit or delete it."
              }
            >
              <Toggle checked={isAnonymous} onChange={(v) => !anonymousMode && setIsAnonymous(v)} disabled={anonymousMode} label="Post anonymously" />
            </SettingRow>
            <SettingRow title="Who can see this" body="Followers-only debates skip Discover and search." dim={isAnonymous}>
              <select
                value={isAnonymous ? "public" : visibility}
                onChange={(e) => setVisibility(e.target.value as ComparisonVisibility)}
                className="shrink-0 cursor-pointer bg-transparent text-right text-sm text-text-secondary outline-none"
              >
                <option value="public">Everyone</option>
                <option value="followers">Followers only</option>
              </select>
            </SettingRow>
            <SettingRow title="Sensitive content" body="Blurred for people who hide sensitive posts.">
              <Toggle checked={sensitiveContent} onChange={setSensitiveContent} label="Mark as sensitive content" />
            </SettingRow>
          </div>

          {isTriviaCategory && !fixedAnswers && (
            <div className="space-y-3 rounded-2xl bg-surface-raised p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[15px] font-semibold text-text-primary">Make this a trivia question</p>
                <Toggle checked={isTrivia} onChange={setIsTrivia} label="Make this a trivia question" />
              </div>

              {isTrivia && (
                <>
                  <div>
                    <p className="section-label mb-2">Which option is correct?</p>
                    <div className="flex flex-wrap gap-2">
                      {options.map((o, i) => (
                        <button
                          key={o.key}
                          type="button"
                          onClick={() => setCorrectIndex(i)}
                          className={clsx(
                            "tap-scale h-9 rounded-full border px-3.5 text-[13px] font-medium",
                            correctIndex === i ? "border-transparent bg-accent text-white" : "border-border text-text-secondary"
                          )}
                        >
                          {o.label.trim() || `Option ${i + 1}`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    value={funFact}
                    onChange={(e) => setFunFact(e.target.value)}
                    placeholder="Explain the answer - this shows after voting (required)"
                    maxLength={500}
                    rows={3}
                    className="w-full resize-none rounded-[14px] border border-border bg-surface px-3.5 py-3 text-sm text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
                  />
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="h-11 w-full rounded-[14px] border border-border bg-surface px-3 text-sm text-text-primary outline-none focus:border-accent"
                  >
                    <option value="">No subject (shows under &quot;All&quot; in Play)</option>
                    {PLAY_SUBJECTS.map((sub) => (
                      <option key={sub.slug} value={sub.slug}>
                        {sub.emoji} {sub.label}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>
          )}

          {error && <p className="text-sm text-danger">{error}</p>}

          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="min-w-0 truncate text-sm text-text-secondary">
              {isAnonymous ? (
                "Posting anonymously"
              ) : (
                <>
                  Posting as <b className="font-semibold text-text-primary">@{username ?? "you"}</b>
                  {!anonymousMode && (
                    <>
                      {" "}·{" "}
                      <button type="button" onClick={() => setIsAnonymous(true)} className="text-accent">
                        Go anonymous
                      </button>
                    </>
                  )}
                </>
              )}
            </p>
            <Button className="shrink-0" disabled={!canPreview} onClick={primaryAction}>
              {checkingSimilar ? "Checking…" : isSubmitting ? (opensAt ? "Scheduling…" : "Posting…") : opensAt ? "Schedule" : fixedAnswers ? "Post" : "Post poll"}
            </Button>
          </div>

          {previewOpen && (
            <CreatePreview
              prompt={prompt}
              options={options}
              layout={layoutAllowed(pollLayout) ? pollLayout : "auto"}
              username={isAnonymous ? "Anonymous" : username}
              funFact={isTriviaCategory && isTrivia ? funFact.trim() : null}
              onEdit={() => setPreviewOpen(false)}
              onPublish={handleSubmit}
              isSubmitting={isSubmitting}
              error={error}
            />
          )}
        </div>
      )}

      <Sheet open={typeSheetOpen} onClose={() => setTypeSheetOpen(false)}>
        <div className="px-5 pb-[calc(var(--safe-bottom)+24px)] pt-1">
          <p className="text-[28px] font-semibold leading-[1.05] tracking-[-0.035em] text-text-primary">
            What are we <span className="serif-or">arguing</span> about?
          </p>
          <p className="label-mono mb-2 mt-5 text-text-muted">Most used</p>
          <div className="grid grid-cols-2 gap-2">
            {TYPE_PICKER.filter((t) => t.top).map((t) => (
              <TypeChoice key={t.value} t={t} active={pickerValue === t.value} big onPick={() => chooseType(t.value)} />
            ))}
          </div>
          <p className="label-mono mb-2 mt-5 text-text-muted">More ways to ask</p>
          <div className="grid grid-cols-2 gap-2">
            {TYPE_PICKER.filter((t) => !t.top).map((t) => (
              <TypeChoice key={t.value} t={t} active={pickerValue === t.value} onPick={() => chooseType(t.value)} />
            ))}
          </div>
        </div>
      </Sheet>
    </div>
  );
}

function SettingRow({
  title,
  body,
  children,
  dim,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
  dim?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5" style={dim ? { opacity: 0.5, pointerEvents: "none" } : undefined}>
      <div className="min-w-0">
        <p className="text-[15px] text-text-primary">{title}</p>
        <p className="mt-0.5 text-xs leading-snug text-text-muted">{body}</p>
      </div>
      {children}
    </div>
  );
}

function AutoGrowTextarea({
  value,
  onChange,
  placeholder,
  maxLength,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  maxLength: number;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
        e.currentTarget.style.height = "auto";
        e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
      }}
      placeholder={placeholder}
      maxLength={maxLength}
      rows={2}
      className="poll-title block w-full resize-none overflow-hidden bg-transparent text-[30px] text-text-primary caret-accent outline-none placeholder:text-text-muted"
    />
  );
}

function OptionField({
  index,
  count,
  value,
  onChange,
  file,
  onFile,
  stockImageUrl,
  onStockImageUrl,
  mediaFile,
  onMediaFile,
  onRemove,
}: {
  index: number;
  count: number;
  value: string;
  onChange: (v: string) => void;
  file: File | null;
  onFile: (f: File | null) => void;
  stockImageUrl: string | null;
  onStockImageUrl: (url: string | null) => void;
  mediaFile: File | null;
  onMediaFile: (f: File | null) => void;
  onRemove?: () => void;
}) {
  const inputId = useId();
  const clipInputId = useId();
  const [clipError, setClipError] = useState<string | null>(null);
  const [clipSeconds, setClipSeconds] = useState<number | null>(null);

  const pickClip = async (f: File | null) => {
    setClipError(null);
    if (!f) return;
    if (!clipKind(f)) return setClipError("That's not a video or audio file.");
    if (f.size > MAX_CLIP_BYTES) return setClipError("Clips can be up to 20 MB.");
    const secs = await clipDuration(f);
    if (Number.isFinite(secs) && secs > MAX_CLIP_SECONDS + 0.5) {
      return setClipError(`Keep it to ${MAX_CLIP_SECONDS} seconds (that one's ${Math.round(secs)}s).`);
    }
    setClipSeconds(Number.isFinite(secs) ? Math.round(secs) : null);
    onMediaFile(f);
  };
  const [pickerOpen, setPickerOpen] = useState(false);
  const uploadPreviewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => {
      if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl);
    };
  }, [uploadPreviewUrl]);
  const previewUrl = uploadPreviewUrl ?? stockImageUrl;
  const kicker = count === 2 ? (index === 0 ? "THIS" : "THAT") : `OPTION ${index + 1}`;
  const placeholder = count === 2 ? (index === 0 ? "This…" : "That…") : `Option ${index + 1}…`;

  return (
    <div
      className={clsx(
        "relative flex flex-col overflow-hidden",
        !previewUrl && "border border-dashed border-border-strong",
        count === 2 && index === 0 && "rounded-l-[28px] rounded-r-lg",
        count === 2 && index === 1 && "rounded-l-lg rounded-r-[28px]",
        count > 2 && "rounded-lg",
        count % 2 === 1 && index === 0 && count > 2 && "col-span-2"
      )}
      style={{ background: previewUrl ? "var(--surface-raised)" : "var(--surface)" }}
    >
      {previewUrl && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/75" />
        </>
      )}

      <div className="relative flex items-start justify-between p-3">
        <span className={clsx("label-mono", previewUrl ? "text-white/80" : "text-text-muted")}>{kicker}</span>
        <div className="flex gap-1.5">
          {previewUrl && (
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => {
                onFile(null);
                onStockImageUrl(null);
              }}
              className="tap-scale flex h-7 items-center rounded-full bg-black/50 px-2.5 text-[11px] font-semibold text-white backdrop-blur"
            >
              Photo ×
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              aria-label="Remove option"
              onClick={onRemove}
              className="tap-scale flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-sm text-white backdrop-blur"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {!previewUrl && (
        <div className="relative flex flex-1 flex-col items-center justify-center gap-1.5 px-2 text-center">
          <label htmlFor={inputId} className="tap-scale flex cursor-pointer flex-col items-center gap-1.5 text-[13px] text-text-secondary">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-raised">
              <CameraIcon size={16} />
            </span>
            Add photo
          </label>
          <button type="button" onClick={() => setPickerOpen(true)} className="tap-scale text-[13px] font-semibold text-accent">
            Search stock images
          </button>
          {mediaFile ? (
            <span className="flex items-center gap-1.5 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
              {clipKind(mediaFile) === "video" ? "Video" : "Sound"}
              {clipSeconds !== null && <span>· {clipSeconds}s</span>}
              <button
                type="button"
                aria-label="Remove clip"
                onClick={() => {
                  onMediaFile(null);
                  setClipSeconds(null);
                }}
                className="tap-scale font-semibold"
              >
                ×
              </button>
            </span>
          ) : (
            <label htmlFor={clipInputId} className="tap-scale cursor-pointer text-[11px] font-medium text-text-muted">
              + video / sound
            </label>
          )}
        </div>
      )}
      {previewUrl && <div className="flex-1" />}

      <input
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          e.target.value = "";
          if (f && !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(f.type)) {
            setClipError("Photos can be JPG, PNG, WebP or GIF.");
            return;
          }
          onFile(f);
        }}
        className="sr-only"
      />
      <input
        id={clipInputId}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp4,audio/aac,audio/x-m4a,audio/wav,audio/webm,audio/ogg"
        onChange={(e) => {
          void pickClip(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
        className="sr-only"
      />

      <div className="relative p-3 pt-0">
        {clipError && <p className="mb-1 text-[11px] text-danger">{clipError}</p>}
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={60}
          aria-label={`Option ${index + 1}`}
          className={clsx(
            "w-full bg-transparent font-semibold tracking-tight outline-none",
            count === 2 ? "text-[22px]" : "text-base",
            previewUrl ? "text-white placeholder:text-white/60" : "text-text-primary placeholder:text-text-muted"
          )}
        />
      </div>

      <StockPhotoPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        defaultQuery={value}
        onPick={(url) => onStockImageUrl(url)}
      />
    </div>
  );
}


function TypeChoice({
  t,
  active,
  big = false,
  onPick,
}: {
  t: { label: string; description: string; glyph: string };
  active: boolean;
  big?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      className={clsx(
        "tap-scale flex items-center gap-3 rounded-[20px] border p-3.5 text-left transition-colors",
        active ? "border-accent bg-accent/10" : "border-border bg-surface-raised",
        big && "flex-col items-start py-4"
      )}
    >
      <span
        aria-hidden
        className={clsx(
          "flex shrink-0 items-center justify-center rounded-full font-semibold",
          big ? "h-10 w-10 text-[18px]" : "h-8 w-8 text-[15px]",
          active ? "bg-accent text-white" : "bg-surface-2 text-text-primary"
        )}
      >
        {t.glyph}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold text-text-primary">{t.label}</span>
        <span className="block text-[12.5px] text-text-secondary">{t.description}</span>
      </span>
    </button>
  );
}