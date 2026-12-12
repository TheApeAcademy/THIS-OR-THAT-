// Card v2: the three looks a user can pick for their card, plus the helpers
// the shared CardFace needs (color mixing, name sizing, the passport line).

export type CardStyle = "split" | "trading" | "passport" | "poster";

export const CARD_STYLES: { key: CardStyle; label: string; short: string; hint: string }[] = [
  { key: "split", label: "This or That", short: "Split", hint: "Your top two tastes, side by side" },
  { key: "trading", label: "Trading card", short: "Trading", hint: "Big photo, flips to your full DNA" },
  { key: "passport", label: "Taste passport", short: "Passport", hint: "Landscape ID with your stats" },
  { key: "poster", label: "Wrapped poster", short: "Poster", hint: "Your top taste, huge" },
];

/** Design size of each look, in px. Everything inside scales from these. */
export const CARD_BASE: Record<CardStyle, { w: number; h: number }> = {
  split: { w: 360, h: 540 },
  trading: { w: 360, h: 540 },
  passport: { w: 520, h: 329 },
  poster: { w: 360, h: 540 },
};

export function cardStyleOf(v: string | null | undefined): CardStyle {
  return v === "passport" || v === "poster" || v === "trading" ? v : "split";
}

export interface CardFaceRow {
  slug: string;
  label: string;
  emoji: string | null;
  pct: number;
  percentile?: number;
  sampleSize?: number;
}

export interface CardFaceData {
  name: string;
  username: string;
  photo: string | null;
  archetype: string | null;
  zodiac: string | null;
  summary: string | null;
  bio: string | null;
  rows: CardFaceRow[];
  showDna: boolean;
  streak: number;
  trivia: { correct: number; total: number } | null;
  rank: number | null;
  votes: number;
  qr: string | null;
  serial: string;
}

function hex(c: string): [number, number, number] {
  const h = c.replace("#", "");
  const full = h.length === 3 ? h.split("").map((x) => x + x).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mix color a toward b by t (0..1). */
export function mix(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  const m = x.map((v, i) => Math.round(v + (y[i] - v) * t));
  return `#${m.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function rgba(c: string, alpha: number): string {
  const [r, g, b] = hex(c);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** The name never truncates: full size up to `fit` chars, then shrinks to `min`, then wraps. */
export function nameSize(name: string, max: number, min: number, fit: number): number {
  const len = [...name].length;
  if (len <= fit) return max;
  return Math.max(min, Math.round((max * fit) / len));
}

export function clip(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[,.;:!?-]+$/, "")}…`;
}

/** Passport-style machine line: TOT<<NAME<<ARCHETYPE<<<<75VOTES, fixed width. */
export function mrzLine(d: Pick<CardFaceData, "name" | "archetype" | "votes">): string {
  const clean = (s: string) => s.toUpperCase().replace(/^THE\s+/, "").replace(/[^A-Z0-9]+/g, "<").replace(/^<+|<+$/g, "");
  const tail = `${d.votes}VOTES`;
  let head = `TOT<<${clean(d.name) || "PLAYER"}<<${clean(d.archetype ?? "") || "TASTE"}`;
  const width = 44;
  if (head.length > width - tail.length - 2) head = head.slice(0, width - tail.length - 2);
  return head + "<".repeat(Math.max(2, width - head.length - tail.length)) + tail;
}

/** A stable 4-digit passport number from the share slug. */
export function cardSerial(slug: string): string {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return String(Math.abs(h) % 10000).padStart(4, "0");
}
