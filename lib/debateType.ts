// Debate types (Debate Types.dc.html). Every type is stored as a comparison
// with options and votes; type_meta carries the per-type settings (0115).

export type PostType =
  | "this_or_that"
  | "multi_choice"
  | "ranked_choice"
  | "hot_take"
  | "yes_no"
  | "scale"
  | "tier_list"
  | "bracket"
  | "prediction";

const POST_TYPES: PostType[] = [
  "this_or_that",
  "multi_choice",
  "ranked_choice",
  "hot_take",
  "yes_no",
  "scale",
  "tier_list",
  "bracket",
  "prediction",
];

export interface TypeMeta {
  /** yes_no: "Have you ever…" - answers are forced private. */
  variant?: "have_you_ever";
  /** scale: the creator-named ends. */
  left?: string;
  right?: string;
  /** tier_list: tier names, best first. */
  tiers?: string[];
  /** bracket matches. */
  bracketId?: string;
  round?: number;
  roundName?: string;
  match?: number;
  matchesInRound?: number;
  seeds?: number[];
  /** prediction: when the result is expected (display only). */
  resultAt?: string;
}

export function toPostType(v: string | null | undefined): PostType {
  return POST_TYPES.includes(v as PostType) ? (v as PostType) : "this_or_that";
}

const str = (v: unknown, max = 40) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** Never trust jsonb shape: pick known keys with the right types. */
export function toTypeMeta(v: unknown): TypeMeta {
  if (!v || typeof v !== "object") return {};
  const o = v as Record<string, unknown>;
  const m: TypeMeta = {};
  if (o.variant === "have_you_ever") m.variant = "have_you_ever";
  m.left = str(o.left);
  m.right = str(o.right);
  if (Array.isArray(o.tiers)) m.tiers = o.tiers.map((t) => str(t, 16)).filter((t): t is string => !!t).slice(0, 6);
  m.bracketId = str(o.bracketId, 64);
  m.round = num(o.round);
  m.roundName = str(o.roundName, 24);
  m.match = num(o.match);
  m.matchesInRound = num(o.matchesInRound);
  if (Array.isArray(o.seeds)) m.seeds = o.seeds.map(num).filter((n): n is number => n !== undefined).slice(0, 2);
  m.resultAt = str(o.resultAt, 40);
  for (const k of Object.keys(m) as (keyof TypeMeta)[]) if (m[k] === undefined) delete m[k];
  return m;
}

export const TIER_DEFAULT = ["S", "A", "B", "C", "D"];
export const TIER_PRESETS: string[][] = [TIER_DEFAULT, ["GOAT", "Great", "Mid", "Trash"]];
export const MAX_TIER_ITEMS = 20;

export const SCALE_DEFAULT = { left: "Strongly disagree", right: "Strongly agree" };
export const SCALE_PRESETS: { left: string; right: string }[] = [
  { left: "Disagree", right: "Agree" },
  { left: "Underrated", right: "Overrated" },
  { left: "Never", right: "Daily" },
  { left: "Cold", right: "Nuclear" },
];

/** The mono badge on the author row; null = show the hashtag instead. */
export function typeBadge(t: PostType, meta: TypeMeta, optionCount: number): string | null {
  switch (t) {
    case "yes_no":
      return meta.variant === "have_you_ever" ? "HAVE YOU EVER" : "YES / NO";
    case "scale":
      return "SCALE";
    case "hot_take":
      return "HOT TAKE";
    case "ranked_choice":
      return "RANKED";
    case "tier_list":
      return "TIER LIST";
    case "bracket":
      return meta.roundName ? `BRACKET · ${meta.roundName.toUpperCase()}` : "BRACKET";
    case "prediction":
      return "PREDICT";
    case "multi_choice":
      return optionCount > 2 ? `${optionCount} OPTIONS` : null;
    default:
      return null;
  }
}

export type ScaleVerdict = { key: "divisive" | "lukewarm" | "settled" | "leaning"; label: string; line: string };

/** The shape of a 5-point spread is the verdict (Debate Types, section 02). */
export function scaleVerdict(counts: number[], ends: { left: string; right: string }): ScaleVerdict | null {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total < 1 || counts.length !== 5) return null;
  const p = counts.map((c) => c / total);
  const low = p[0] + p[1];
  const high = p[3] + p[4];
  const middle = p[1] + p[2] + p[3];
  if (Math.max(low, high) >= 0.75) {
    return { key: "settled", label: "SETTLED", line: `Almost everyone says ${(high > low ? ends.right : ends.left).toLowerCase()}. Rare.` };
  }
  if (low >= 0.3 && high >= 0.3 && p[0] + p[4] >= p[2]) {
    return { key: "divisive", label: "DIVISIVE", line: "Both ends are packed. A real fight." };
  }
  if (middle >= 0.6) return { key: "lukewarm", label: "LUKEWARM", line: "Most people sit in the middle." };
  return { key: "leaning", label: "LEANING", line: `The crowd leans ${(high > low ? ends.right : ends.left).toLowerCase()}.` };
}

/** Average position on the 1-5 scale, one decimal. */
export function scaleAverage(counts: number[]): number | null {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return null;
  return Math.round((counts.reduce((s, c, i) => s + c * (i + 1), 0) / total) * 10) / 10;
}

/** Prediction lifecycle (0116): open until expires_at, then locked until the creator settles. */
export interface PredictionState {
  settledAt: string | null;
  void: boolean;
  resultOptionId: string | null;
  /** Linked to a real game (0125): settles itself at full time. */
  match: { league: string | null; status: string; homeScore: number | null; awayScore: number | null; kickoffAt: string } | null;
}

export function toPredictionState(
  postType: PostType,
  raw: {
    settled_at?: string | null;
    result_void?: boolean | null;
    correct_side?: string | null;
    match?: { league: string | null; status: string; home_score: number | null; away_score: number | null; kickoff_at: string } | null;
  },
  options: { id: string; side: string }[]
): PredictionState | undefined {
  if (postType !== "prediction") return undefined;
  return {
    settledAt: raw.settled_at ?? null,
    void: !!raw.result_void,
    resultOptionId: raw.correct_side ? (options.find((o) => o.side === raw.correct_side)?.id ?? null) : null,
    match: raw.match
      ? {
          league: raw.match.league,
          status: raw.match.status,
          homeScore: raw.match.home_score,
          awayScore: raw.match.away_score,
          kickoffAt: raw.match.kickoff_at,
        }
      : null,
  };
}
