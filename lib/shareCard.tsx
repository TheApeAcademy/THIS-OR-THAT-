import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@/lib/supabase/server";
import { toOgDataUrl } from "@/lib/ogImage";

// One renderer, two shapes: "og" is the 1200x630 link-preview card that
// WhatsApp / X / iMessage unfurl; "story" is the 1080x1920 image people post
// to WhatsApp Status, Snapchat, TikTok and Instagram Stories. Both follow the
// "Sharing" page of the design file: the app's own split shapes, live counts,
// one clear ask. Rendered fresh from the poll, so the preview is always live.

export type ShareCardFormat = "og" | "story";

export const SHARE_CARD_SIZES: Record<ShareCardFormat, { width: number; height: number }> = {
  og: { width: 1200, height: 630 },
  story: { width: 1080, height: 1920 },
};

const BG = "#0b0b0d";
const S2 = "#1a1a1f";
const S3 = "#26262c";
const TX = "#f4f4f6";
const T2 = "#9a9aa6";
const AC = "#2f7bff";
const LIVE = "#34d399";

type FontWeight = 400 | 500 | 600;
type Font = { name: string; data: Buffer; weight: FontWeight; style: "normal" | "italic" };
let fontsPromise: Promise<Font[]> | null = null;
export function shareCardFonts() {
  const load = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));
  fontsPromise ??= Promise.all([
    load("instrument-sans-latin-500-normal.woff").then((data) => ({ name: "Sans", data, weight: 500 as const, style: "normal" as const })),
    load("instrument-sans-latin-600-normal.woff").then((data) => ({ name: "Sans", data, weight: 600 as const, style: "normal" as const })),
    load("instrument-serif-latin-400-italic.woff").then((data) => ({ name: "Serif", data, weight: 400 as const, style: "italic" as const })),
    load("geist-mono-latin-500-normal.woff").then((data) => ({ name: "Mono", data, weight: 500 as const, style: "normal" as const })),
  ]);
  return fontsPromise;
}

export interface ShareCardOption {
  id: string;
  label: string;
  image: string | null; // data: URL, already fetched
  pct: number;
}

export interface ShareCardData {
  heading: string;
  total: number;
  comments: number;
  creator: string | null;
  closed: boolean;
  /** Every option has a photo: draw tiles. Otherwise draw bars. */
  photos: boolean;
  options: ShareCardOption[];
  pickId: string | null;
  host: string;
  verified?: boolean;
  /** Closed polls: the most-liked top-level take. */
  topTake?: { author: string; body: string; side: string | null } | null;
  /** Result shares: "called" = I called it, "team" = Team X% (needs pickId). */
  mood?: ShareCardMood;
}

export type ShareCardMood = "called" | "team" | null;

interface Row {
  prompt: string | null;
  verified_at: string | null;
  comment_count: number | null;
  expires_at: string | null;
  is_anonymous: boolean | null;
  profiles: { username: string } | null;
  comparison_options: { id: string; side: string; label: string; image_url: string | null; vote_count: number }[];
}

export async function loadShareCardData(
  id: string,
  pickId: string | null,
  host: string,
  mood: ShareCardMood = null
): Promise<ShareCardData | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("comparisons")
    .select(
      "prompt, verified_at, comment_count, expires_at, is_anonymous, profiles!comparisons_creator_id_fkey(username), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, vote_count)"
    )
    .eq("id", id)
    .maybeSingle<Row>();
  if (!data) return null;

  const all = [...data.comparison_options].sort((a, b) => a.side.localeCompare(b.side));
  const photos = all.length > 0 && all.length <= 6 && all.every((o) => !!o.image_url);
  // Tiles fit six (outfit polls); bars fit five. Past that, show the leaders.
  const raw = !photos && all.length > 5 ? [...all].sort((a, b) => b.vote_count - a.vote_count).slice(0, 5) : all;
  const total = all.reduce((s, o) => s + o.vote_count, 0);
  const closed = !!data.expires_at && new Date(data.expires_at).getTime() < Date.now();
  const [images, topTake] = await Promise.all([
    photos ? Promise.all(raw.map((o) => toOgDataUrl(o.image_url, raw.length > 4 ? 520 : raw.length > 2 ? 640 : 900))) : Promise.resolve([] as string[]),
    closed ? loadTopTake(supabase, id, all) : Promise.resolve(null),
  ]);
  const safePick = pickId && raw.some((o) => o.id === pickId) ? pickId : null;

  return {
    heading: data.prompt || raw.map((o) => o.label).join(" or ") || "This or That",
    total,
    comments: data.comment_count ?? 0,
    creator: data.is_anonymous ? null : (data.profiles?.username ?? null),
    closed,
    photos,
    options: raw.map((o, i) => ({
      id: o.id,
      label: o.label,
      image: images[i] ?? null,
      pct: total > 0 ? Math.round((o.vote_count / total) * 100) : 0,
    })),
    pickId: safePick,
    host,
    verified: !!data.verified_at,
    topTake,
    // A mood only makes sense once the poll is settled; "team" needs a pick.
    mood: closed && (mood === "called" || (mood === "team" && safePick)) ? mood : null,
  };
}

interface TakeRow {
  body: string;
  option_id: string;
  parent_comment_id: string | null;
  like_count: number;
  is_anonymous: boolean;
  anon_handle: string | null;
  author_username: string | null;
}

async function loadTopTake(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: string,
  options: { id: string; label: string }[]
): Promise<ShareCardData["topTake"]> {
  const { data } = await supabase.rpc("get_comments", { p_comparison_ids: [id], p_top_per_comparison: 6 }).returns<TakeRow[]>();
  const best = (data ?? []).filter((c) => !c.parent_comment_id && c.body.trim()).sort((a, b) => b.like_count - a.like_count)[0];
  if (!best) return null;
  const body = best.body.trim().replace(/\s+/g, " ");
  return {
    author: best.is_anonymous ? (best.anon_handle ?? "Masked") : `@${best.author_username ?? "someone"}`,
    body: body.length > 140 ? `${body.slice(0, 137).trimEnd()}…` : body,
    side: options.find((o) => o.id === best.option_id)?.label ?? null,
  };
}

function storyKicker(d: ShareCardData): string {
  if (d.mood === "called") return "I CALLED IT";
  if (d.mood === "team") {
    const mine = d.options.find((o) => o.id === d.pickId);
    if (mine) return `TEAM ${mine.pct}%`;
  }
  return d.closed ? "FINAL RESULT" : d.pickId ? "I VOTED" : "LIVE POLL";
}

function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

function metaLine(d: ShareCardData): string {
  const leader = d.total > 0 ? [...d.options].sort((a, b) => b.pct - a.pct)[0] : null;
  if (d.closed) return ["FINAL", d.total > 0 ? `${compact(d.total)} VOTES` : null, leader ? `${leader.label.toUpperCase()} WINS` : null].filter(Boolean).join(" · ");
  if (d.total === 0) return "LIVE · BE THE FIRST TO PICK";
  return ["LIVE", `${compact(d.total)} VOTES`, d.comments > 0 ? `${compact(d.comments)} TAKES` : null].filter(Boolean).join(" · ");
}

function ask(d: ShareCardData): string {
  if (d.closed) return "Read the takes";
  if (d.total === 0) return "Pick a side";
  return d.pickId ? (d.options.length > 2 ? "Which would you pick?" : "Which side are you on?") : d.options.length > 2 ? "Add your vote" : "See who wins";
}

/** Drawn, not typed: the card fonts have no check-mark glyph. */
function Check({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The tipped-split mark, as in the app logo. */
function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <path d="M45 8a40 40 0 0 0 0 80Z" fill={TX} />
      <path d="M55 14a40 40 0 0 1 0 80Z" fill={AC} />
    </svg>
  );
}

function Logo({ size }: { size: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.4 }}>
      <Mark size={size * 1.3} />
      <div style={{ display: "flex", fontSize: size, fontWeight: 600, letterSpacing: -0.03 * size, color: TX }}>
        <span>this</span>
        <span style={{ color: AC, margin: `0 ${size * 0.25}px` }}>or</span>
        <span>that</span>
      </div>
    </div>
  );
}

/** Word-by-word so it wraps naturally, with a standalone "or" set in the italic serif like the app's poll titles. */
function Heading({ text, size }: { text: string; size: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", fontSize: size, fontWeight: 600, lineHeight: 1.02, letterSpacing: -0.04 * size, color: TX }}>
      {words.map((w, i) => {
        const isOr = /^(or|vs\.?)$/i.test(w) && i > 0 && i < words.length - 1;
        return (
          <span
            key={i}
            style={{
              marginRight: size * 0.24,
              ...(isOr ? { fontFamily: "Serif", fontStyle: "italic", fontWeight: 400, color: T2, letterSpacing: 0 } : {}),
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
}

function headingSize(text: string, format: ShareCardFormat): number {
  const n = text.length;
  if (format === "story") return n > 80 ? 76 : n > 45 ? 92 : 108;
  return n > 80 ? 42 : n > 50 ? 50 : 60;
}

interface TileStyle {
  fs: number;
  kfs: number;
  pad: number;
}

function Tile({
  o,
  kicker,
  radius,
  showPct,
  mine,
  st,
}: {
  o: ShareCardOption;
  kicker: string;
  radius: string;
  showPct: boolean;
  mine: boolean;
  st: TileStyle;
}) {
  return (
    <div style={{ display: "flex", position: "relative", flex: 1, minWidth: 0, minHeight: 0, borderRadius: radius, overflow: "hidden", background: S2 }}>
      {o.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={o.image} alt="" width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      )}
      <div
        style={{
          position: "absolute",
          left: 0, top: 0, right: 0, bottom: 0,
          display: "flex",
          background: "linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0) 32%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.82) 100%)",
        }}
      />
      {mine && <div style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, display: "flex", borderRadius: radius, border: `${Math.max(4, st.fs / 8)}px solid ${AC}` }} />}
      <span style={{ position: "absolute", left: st.pad, top: st.pad, fontFamily: "Mono", fontSize: st.kfs, letterSpacing: st.kfs * 0.1, color: "rgba(255,255,255,0.85)" }}>
        {kicker}
      </span>
      {mine && (
        <span
          style={{
            position: "absolute",
            right: st.pad,
            top: st.pad - st.kfs * 0.4,
            padding: `${st.kfs * 0.45}px ${st.kfs * 0.8}px`,
            borderRadius: 999,
            background: AC,
            color: "#fff",
            fontFamily: "Mono",
            fontSize: st.kfs,
            letterSpacing: st.kfs * 0.08,
            display: "flex",
            alignItems: "center",
            gap: st.kfs * 0.4,
          }}
        >
          <Check size={st.kfs * 1.1} color="#fff" />
          <span>MY PICK</span>
        </span>
      )}
      <div style={{ position: "absolute", left: st.pad, right: st.pad, bottom: st.pad, display: "flex", flexDirection: "column" }}>
        {showPct && (
          <div style={{ display: "flex", alignItems: "flex-end", fontSize: st.fs * 1.9, fontWeight: 600, letterSpacing: -0.045 * st.fs * 1.9, lineHeight: 1, color: "#fff" }}>
            {o.pct}
            <span style={{ fontSize: st.fs * 0.75, marginBottom: st.fs * 0.2 }}>%</span>
          </div>
        )}
        <span style={{ fontSize: st.fs, fontWeight: 600, letterSpacing: -0.02 * st.fs, lineHeight: 1.05, color: "#fff" }}>{o.label}</span>
      </div>
    </div>
  );
}

function Orb({ size }: { size: number }) {
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        width: size,
        height: size,
        marginLeft: -size / 2,
        marginTop: -size / 2,
        borderRadius: 999,
        background: BG,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "Serif",
        fontStyle: "italic",
        fontSize: size * 0.48,
        color: TX,
      }}
    >
      or
    </div>
  );
}

/** Photo tiles: two as a split (side by side on the link card, stacked on the story), 3-6 as a grid. */
function Tiles({ d, stacked, st, R, r, gap }: { d: ShareCardData; stacked: boolean; st: TileStyle; R: number; r: number; gap: number }) {
  const showPct = d.total > 0;
  const opts = d.options;
  if (opts.length === 2) {
    // Settled and not a tie: crown the leader.
    const win = d.closed && d.total > 0 && opts[0].pct !== opts[1].pct ? (opts[0].pct > opts[1].pct ? 0 : 1) : -1;
    const [ra, rb] = stacked ? [`${R}px ${R}px ${r}px ${r}px`, `${r}px ${r}px ${R}px ${R}px`] : [`${R}px ${r}px ${r}px ${R}px`, `${r}px ${R}px ${R}px ${r}px`];
    return (
      <div style={{ display: "flex", position: "relative", flex: 1, flexDirection: stacked ? "column" : "row", gap }}>
        <Tile o={opts[0]} kicker={win === 0 ? "WINNER" : "THIS"} radius={ra} showPct={showPct} mine={d.pickId === opts[0].id} st={st} />
        <Tile o={opts[1]} kicker={win === 1 ? "WINNER" : "THAT"} radius={rb} showPct={showPct} mine={d.pickId === opts[1].id} st={st} />
        {!showPct && <Orb size={st.fs * 2} />}
      </div>
    );
  }
  // Outfit-style polls: every option gets a photo. Story is tall, so it
  // stacks rows of two; the link card is wide, so it runs rows of three.
  const n = opts.length;
  const plan = stacked ? ({ 3: [3], 4: [2, 2], 5: [2, 3], 6: [2, 2, 2] } as Record<number, number[]>)[n] : ({ 3: [3], 4: [2, 2], 5: [2, 3], 6: [3, 3] } as Record<number, number[]>)[n];
  const rows: ShareCardOption[][] = [];
  let at = 0;
  for (const len of plan ?? [2, 2]) {
    rows.push(opts.slice(at, at + len));
    at += len;
  }
  const last = rows.length - 1;
  const corner = (row: number, col: number, len: number) => {
    const tl = row === 0 && col === 0 ? R : r;
    const tr = row === 0 && col === len - 1 ? R : r;
    const br = row === last && col === len - 1 ? R : r;
    const bl = row === last && col === 0 ? R : r;
    return `${tl}px ${tr}px ${br}px ${bl}px`;
  };
  const scale = n <= 4 ? 0.8 : 0.62;
  const small = { ...st, fs: st.fs * scale, pad: st.pad * (n <= 4 ? 0.75 : 0.6), kfs: st.kfs * (n <= 4 ? 1 : 0.85) };
  const top = Math.max(...opts.map((o) => o.pct));
  const winId = d.closed && d.total > 0 && opts.filter((o) => o.pct === top).length === 1 ? opts.find((o) => o.pct === top)!.id : null;
  let idx = 0;
  return (
    <div style={{ display: "flex", flex: 1, flexDirection: "column", gap }}>
      {rows.map((row, ri) => (
        <div key={ri} style={{ display: "flex", flex: 1, gap }}>
          {row.map((o, ci) => {
            idx += 1;
            return (
              <Tile
                key={o.id}
                o={o}
                kicker={d.pickId === o.id ? "" : o.id === winId ? "WINNER" : n > 4 ? String(idx) : `OPTION ${idx}`}
                radius={corner(ri, ci, row.length)}
                showPct={showPct}
                mine={d.pickId === o.id}
                st={small}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Bars({ d, fs, h, gap }: { d: ShareCardData; fs: number; h: number; gap: number }) {
  const voted = d.total > 0;
  const top = Math.max(...d.options.map((o) => o.pct));
  return (
    <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", gap }}>
      {d.options.map((o) => {
        const lead = voted && o.pct === top;
        const mine = d.pickId === o.id;
        return (
          <div
            key={o.id}
            style={{
              display: "flex",
              position: "relative",
              alignItems: "center",
              height: h,
              padding: `0 ${h * 0.3}px`,
              borderRadius: h * 0.26,
              overflow: "hidden",
              background: S2,
              border: mine ? `3px solid ${AC}` : `1px solid ${S3}`,
            }}
          >
            {voted && <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${o.pct}%`, display: "flex", background: lead ? AC : S3 }} />}
            <span style={{ display: "flex", flex: 1, fontSize: fs, fontWeight: 600, color: TX, letterSpacing: -0.02 * fs }}>
              <span>{o.label}</span>
              {mine && (
                <span style={{ display: "flex", marginLeft: fs * 0.4, alignSelf: "center" }}>
                  <Check size={fs} color={TX} />
                </span>
              )}
            </span>
            {voted && <span style={{ fontFamily: "Mono", fontSize: fs * 0.8, color: TX }}>{o.pct}%</span>}
          </div>
        );
      })}
    </div>
  );
}

function LiveDot({ size }: { size: number }) {
  return <div style={{ display: "flex", width: size, height: size, borderRadius: 999, background: LIVE, boxShadow: `0 0 0 ${size / 2}px rgba(52,211,153,0.18)` }} />;
}

export function ShareCard({ data, format }: { data: ShareCardData; format: ShareCardFormat }) {
  const meta = metaLine(data);

  if (format === "story") {
    const n = data.options.length;
    return (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: "120px 72px 110px", background: BG, fontFamily: "Sans" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Logo size={46} />
          <span style={{ fontFamily: "Mono", fontSize: 26, letterSpacing: 3, color: data.mood ? AC : T2 }}>{storyKicker(data)}</span>
        </div>
        {data.creator && (
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 72, fontSize: 32 }}>
            <div style={{ display: "flex", width: 52, height: 52, borderRadius: 999, background: S3, alignItems: "center", justifyContent: "center", fontWeight: 600, color: TX }}>
              {data.creator[0].toUpperCase()}
            </div>
            <span style={{ fontWeight: 600, color: TX }}>@{data.creator}</span>
            <span style={{ color: T2 }}>asks</span>
          </div>
        )}
        <div style={{ display: "flex", margin: `${data.creator ? 28 : 80}px 0 56px` }}>
          <Heading text={data.heading} size={headingSize(data.heading, "story")} />
        </div>
        <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
          {data.photos ? (
            <Tiles d={data} stacked st={{ fs: 64, kfs: 26, pad: 40 }} R={64} r={16} gap={12} />
          ) : (
            <Bars d={data} fs={n > 4 ? 42 : 50} h={n > 4 ? 140 : 170} gap={22} />
          )}
        </div>
        {data.topTake && (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 40, padding: "30px 36px", borderRadius: 36, background: S2, border: `2px solid ${S3}` }}>
            <div style={{ display: "flex", alignItems: "center", fontFamily: "Mono", fontSize: 22, letterSpacing: 2.4, color: T2 }}>
              <span>BEST TAKE</span>
              {data.topTake.side && <span style={{ marginLeft: 14, color: TX }}>· {data.topTake.side.toUpperCase()}</span>}
            </div>
            <div style={{ display: "flex", marginTop: 14, fontSize: 36, lineHeight: 1.3, color: TX }}>“{data.topTake.body}”</div>
            <div style={{ display: "flex", marginTop: 12, fontSize: 26, color: T2 }}>{data.topTake.author}</div>
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 24, marginTop: data.topTake ? 40 : 64 }}>
          <div style={{ display: "flex", alignItems: "center", height: 120, padding: "0 64px", borderRadius: 999, background: TX, color: BG, fontSize: 48, fontWeight: 600 }}>
            {ask(data)}
          </div>
          <span style={{ fontFamily: "Mono", fontSize: 28, letterSpacing: 2.8, color: T2 }}>
            {[data.total > 0 ? `${compact(data.total)} VOTES` : null, data.host.toUpperCase()].filter(Boolean).join(" · ")}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", gap: 40, padding: 44, background: BG, fontFamily: "Sans" }}>
      <div style={{ display: "flex", flexDirection: "column", width: 500, flexShrink: 0 }}>
        <Logo size={26} />
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 38, fontSize: 20 }}>
          {data.creator ? (
            <div style={{ display: "flex", alignItems: "center" }}>
              <div style={{ display: "flex", width: 34, height: 34, borderRadius: 999, background: S3, alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 600, color: TX }}>
                {data.creator[0].toUpperCase()}
              </div>
              <span style={{ fontWeight: 600, color: TX, marginLeft: 10 }}>@{data.creator}</span>
              <span style={{ color: T2, marginLeft: 8 }}>asks</span>
            </div>
          ) : (
            <span style={{ color: T2 }}>{data.verified ? "Verified debate" : "Someone asks"}</span>
          )}
        </div>
        <div style={{ display: "flex", marginTop: 18 }}>
          <Heading text={data.heading} size={headingSize(data.heading, "og")} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: "auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: "Mono", fontSize: 17, letterSpacing: 1.7, color: T2 }}>
            {!data.closed && <LiveDot size={12} />}
            <span>{meta}</span>
          </div>
          <div style={{ display: "flex", alignSelf: "flex-start", alignItems: "center", gap: 12, height: 62, padding: "0 30px", borderRadius: 999, background: TX, color: BG, fontSize: 24, fontWeight: 600 }}>
            <span>{ask(data)}</span>
            <span>→</span>
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flex: 1, minWidth: 0 }}>
        {data.photos ? (
          <Tiles d={data} stacked={false} st={{ fs: 30, kfs: 14, pad: 22 }} R={28} r={8} gap={6} />
        ) : (
          <Bars d={data} fs={data.options.length > 4 ? 22 : 28} h={data.options.length > 4 ? 76 : 96} gap={data.options.length > 4 ? 10 : 14} />
        )}
      </div>
    </div>
  );
}

/** Shared by the OG route and the story route: PNG out of satori, JPEG to the client (a fraction of the size, which WhatsApp needs). */
export async function toJpeg(res: Response, cacheSeconds: number): Promise<Response> {
  const png = Buffer.from(await res.arrayBuffer());
  try {
    const sharp = (await import("sharp")).default;
    const jpg = await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    return new Response(new Uint8Array(jpg), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}` },
    });
  } catch {
    return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": `public, max-age=${cacheSeconds}` } });
  }
}

// Fallback for a removed or unreadable poll.
export const EMPTY_SHARE_CARD = (host: string): ShareCardData => ({
  heading: "This or That",
  total: 0,
  comments: 0,
  creator: null,
  closed: false,
  photos: false,
  options: [],
  pickId: null,
  host,
});

