import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@/lib/supabase/server";

// One renderer, two shapes: "og" is the 1200x630 link-preview card that
// WhatsApp / X / iMessage unfurl; "story" is the 1080x1920 image people post
// to WhatsApp Status, Snapchat and Instagram Stories - the "share the post
// itself, not just a link" move.

export type ShareCardFormat = "og" | "story";

export const SHARE_CARD_SIZES: Record<ShareCardFormat, { width: number; height: number }> = {
  og: { width: 1200, height: 630 },
  story: { width: 1080, height: 1920 },
};

// Satori's built-in font is regular-weight only; ship Inter so the card's
// headline weights actually render (fonts are OFL, see assets/fonts).
type FontWeight = 400 | 700 | 800 | 900;
let fontsPromise: Promise<{ name: string; data: Buffer; weight: FontWeight; style: "normal" }[]> | null = null;
export function shareCardFonts() {
  fontsPromise ??= Promise.all(
    ([400, 700, 800, 900] as const).map(async (weight) => ({
      name: "Inter",
      data: await readFile(join(process.cwd(), `assets/fonts/inter-latin-${weight}-normal.woff`)),
      weight,
      style: "normal" as const,
    }))
  );
  return fontsPromise;
}

export interface ShareCardOption {
  id: string;
  side: string;
  label: string;
  image: string | null; // data: URL, already fetched
  pct: number;
}

export interface ShareCardData {
  heading: string;
  total: number;
  options: ShareCardOption[];
  pickId: string | null;
  host: string;
  verified?: boolean;
}

interface Row {
  prompt: string | null;
  verified_at: string | null;
  comparison_options: { id: string; side: string; label: string; image_url: string | null; vote_count: number }[];
}

// Satori fetches <img> itself and a single slow/broken image would fail the
// whole render, so we fetch up front with a timeout and fall back to a
// gradient tile.
async function toDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/jpeg";
    if (!/^image\/(png|jpe?g|webp|gif)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > 4_000_000) return null;
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function loadShareCardData(id: string, pickId: string | null, host: string): Promise<ShareCardData | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("comparisons")
    .select("prompt, verified_at, comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, vote_count)")
    .eq("id", id)
    .maybeSingle<Row>();
  if (!data) return null;

  const raw = [...data.comparison_options].sort((a, b) => a.side.localeCompare(b.side)).slice(0, 4);
  const total = raw.reduce((s, o) => s + o.vote_count, 0);
  const images = await Promise.all(raw.slice(0, 2).map((o) => toDataUrl(o.image_url)));
  const options = raw.map((o, i) => ({
    id: o.id,
    side: o.side,
    label: o.label,
    image: images[i] ?? null,
    pct: total > 0 ? Math.round((o.vote_count / total) * 100) : 0,
  }));

  return {
    heading: data.prompt || options.map((o) => o.label).join(" or ") || "This or That",
    total,
    options,
    pickId: pickId && options.some((o) => o.id === pickId) ? pickId : null,
    host,
    verified: !!data.verified_at,
  };
}

const ACCENTS = ["#38bdf8", "#f472b6", "#a3e635", "#fbbf24"];
const TILE_BG = [
  "linear-gradient(135deg, #1d4ed8 0%, #38bdf8 100%)",
  "linear-gradient(135deg, #be185d 0%, #f472b6 100%)",
];

function headingSize(text: string, format: ShareCardFormat): number {
  const n = text.length;
  if (format === "story") return n > 90 ? 64 : n > 50 ? 78 : 96;
  return n > 80 ? 44 : n > 45 ? 52 : 60;
}

function Tile({ o, i, height, pickId, radius }: { o: ShareCardOption; i: number; height: number; pickId: string | null; radius: number }) {
  const picked = pickId === o.id;
  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        flex: 1,
        height,
        borderRadius: radius,
        overflow: "hidden",
        background: TILE_BG[i % 2],
        border: picked ? "6px solid #ffffff" : "6px solid rgba(255,255,255,0.12)",
      }}
    >
      {o.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={o.image} alt="" width="100%" height="100%" style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }} />
      )}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: "55%",
          display: "flex",
          background: "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.85) 100%)",
        }}
      />
      {picked && (
        <div
          style={{
            position: "absolute",
            top: 18,
            left: 18,
            display: "flex",
            padding: "8px 18px",
            borderRadius: 999,
            background: "#ffffff",
            color: "#050914",
            fontSize: 26,
            fontWeight: 800,
          }}
        >
          MY PICK
        </div>
      )}
      <div style={{ position: "absolute", left: 22, right: 22, bottom: 20, display: "flex", flexDirection: "column" }}>
        <span style={{ fontSize: 40, fontWeight: 800, color: "#ffffff", lineHeight: 1.1 }}>{o.label}</span>
      </div>
    </div>
  );
}

function Bars({ data, fontSize }: { data: ShareCardData; fontSize: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", height: 22, borderRadius: 999, overflow: "hidden", background: "#ffffff1a" }}>
        {data.total > 0 &&
          data.options.map((o, i) => (
            <div key={o.id} style={{ display: "flex", width: `${o.pct}%`, height: "100%", background: ACCENTS[i % ACCENTS.length] }} />
          ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize, fontWeight: 800 }}>
        {data.total > 0 ? (
          data.options.slice(0, 2).map((o, i) => (
            <span key={o.id} style={{ color: ACCENTS[i % ACCENTS.length] }}>
              {o.pct}%
            </span>
          ))
        ) : (
          <span style={{ color: "#ffffffcc" }}>No votes yet - be the first</span>
        )}
      </div>
    </div>
  );
}

function Brand({ size, verified }: { size: number; verified?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <div style={{ width: size * 0.55, height: size * 0.55, borderRadius: 999, background: "#ffffff", display: "flex" }} />
      <span style={{ fontSize: size, fontWeight: 800, color: "#ffffffdd", letterSpacing: 3 }}>THIS OR THAT</span>
      {verified && (
        <span
          style={{
            display: "flex",
            marginLeft: 8,
            padding: `${size * 0.2}px ${size * 0.5}px`,
            borderRadius: 999,
            background: "#38bdf8",
            color: "#050914",
            fontSize: size * 0.7,
            fontWeight: 900,
            letterSpacing: 1,
          }}
        >
          VERIFIED DEBATE
        </span>
      )}
    </div>
  );
}

export function ShareCard({ data, format }: { data: ShareCardData; format: ShareCardFormat }) {
  const bg = "linear-gradient(160deg, #050914 0%, #0a1a3d 50%, #0b3d91 100%)";
  const twoUp = data.options.slice(0, 2);
  const votes = data.total > 0 ? `${data.total.toLocaleString("en-US")} votes` : "";

  if (format === "story") {
    return (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: "110px 72px 120px", background: bg, fontFamily: "Inter" }}>
        <Brand size={34} verified={data.verified} />
        <span style={{ marginTop: 70, fontSize: headingSize(data.heading, "story"), fontWeight: 900, color: "#ffffff", lineHeight: 1.05 }}>
          {data.heading}
        </span>
        <div style={{ display: "flex", gap: 22, marginTop: 64 }}>
          {twoUp.map((o, i) => (
            <Tile key={o.id} o={o} i={i} height={820} pickId={data.pickId} radius={40} />
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 48 }}>
          <Bars data={data} fontSize={54} />
        </div>
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", padding: "26px 56px", borderRadius: 999, background: "#ffffff", color: "#050914", fontSize: 44, fontWeight: 900 }}>
            {data.pickId ? "Which side are you on?" : "Pick a side"}
          </div>
          <span style={{ fontSize: 30, color: "#ffffffaa", fontWeight: 600 }}>
            {votes ? `${votes} · ` : ""}
            {data.host}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", padding: 48, gap: 44, background: bg, fontFamily: "Inter" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 520 }}>
        <Brand size={24} verified={data.verified} />
        <span style={{ fontSize: headingSize(data.heading, "og"), fontWeight: 900, color: "#ffffff", lineHeight: 1.1 }}>{data.heading}</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Bars data={data} fontSize={40} />
          <span style={{ fontSize: 24, color: "#ffffff99" }}>{votes ? `${votes} · tap to pick a side` : "Tap to pick a side"}</span>
        </div>
      </div>
      <div style={{ display: "flex", flex: 1, gap: 16 }}>
        {twoUp.map((o, i) => (
          <Tile key={o.id} o={o} i={i} height={534} pickId={data.pickId} radius={28} />
        ))}
      </div>
    </div>
  );
}
