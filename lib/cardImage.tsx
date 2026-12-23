/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from "next/og";
import { createClient } from "@/lib/supabase/server";
import { getArchetype } from "@/lib/archetype";
import { getZodiacByName } from "@/lib/zodiac";
import { shareCardFonts } from "@/lib/shareCard";
import { toOgDataUrl } from "@/lib/ogImage";
import { generateQrDataUrl } from "@/lib/qr";
import { cardThemePalette, type CardThemePalette } from "@/lib/cardThemes";
import { CARD_BASE, cardSerial, cardStyleOf, mix, nameSize, rgba, type CardFaceData, type CardStyle } from "@/lib/cardStyles";
import { CardFace } from "@/components/card/CardFace";

// Shared images of a card (Card v2 · Sharing): Story 9:16, Post 4:5 and the
// 1200x630 link preview. They're public (anyone with the link can fetch
// them and they travel anywhere), so they follow only what the owner shows
// everyone, and the owner's "Show my DNA percentages on shared images".

export type CardImageFormat = "story" | "post" | "og";

export const CARD_IMAGE_SIZES: Record<CardImageFormat, { width: number; height: number }> = {
  story: { width: 1080, height: 1920 },
  post: { width: 1080, height: 1350 },
  og: { width: 1200, height: 630 },
};

const INK = "#0b0b0d";
const FONTS = { sans: "Sans", serif: "Serif", mono: "Mono" };

interface Row {
  user_id: string;
  ai_summary: string | null;
  snapshot: { username?: string; breakdown?: Record<string, { votes: number; pct: number }> } | null;
  theme: string | null;
  style: string | null;
  share_dna: boolean | null;
  profiles: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
    profile_photo_url: string | null;
    bio: string | null;
    ai_bio: string | null;
    zodiac_sign: string | null;
    current_streak: number | null;
    show_dna: boolean | null;
    show_play_score: boolean | null;
    show_streak: boolean | null;
    show_zodiac: boolean | null;
    show_bio: boolean | null;
    card_requires_follow: boolean | null;
  } | null;
}

export async function loadCardImage(slug: string, host: string, format: CardImageFormat) {
  const supabase = await createClient();
  const { data: card } = await supabase
    .from("cards")
    .select(
      "user_id, ai_summary, snapshot, theme, style, share_dna, profiles!cards_user_id_fkey(username, display_name, avatar_url, profile_photo_url, bio, ai_bio, zodiac_sign, current_streak, show_dna, show_play_score, show_streak, show_zodiac, show_bio, card_requires_follow)"
    )
    .eq("share_slug", slug)
    .maybeSingle<Row>();
  if (!card) return null;
  const p = card.profiles;
  const username = p?.username ?? card.snapshot?.username ?? "someone";
  const locked = !!p?.card_requires_follow;
  const showDna = p?.show_dna !== false && !locked && card.share_dna !== false;
  const showPlay = p?.show_play_score !== false && !locked;

  const [{ data: categories }, { data: playStats }, { data: rankRows }, { data: percentiles }] = await Promise.all([
    supabase.from("categories").select("slug, label, emoji"),
    showPlay ? supabase.from("play_stats").select("correct, total").eq("user_id", card.user_id) : Promise.resolve({ data: [] as { correct: number; total: number }[] }),
    showPlay ? supabase.rpc("get_user_rank", { p_user_id: card.user_id }) : Promise.resolve({ data: null }),
    showDna ? supabase.rpc("get_dna_percentiles", { p_user_id: card.user_id }) : Promise.resolve({ data: null }),
  ]);
  const meta = new Map((categories ?? []).map((c) => [c.slug, c]));
  const pmap = new Map(((percentiles ?? []) as { slug: string; percentile: number; sample_size: number }[]).map((r) => [r.slug, r]));
  const breakdown = card.snapshot?.breakdown ?? {};
  const allRows = Object.entries(breakdown)
    .map(([s, v]) => ({
      slug: s,
      label: meta.get(s)?.label ?? s,
      emoji: null,
      pct: v.pct,
      percentile: pmap.get(s) ? Number(pmap.get(s)!.percentile) : undefined,
      sampleSize: pmap.get(s) ? Number(pmap.get(s)!.sample_size) : undefined,
    }))
    .sort((a, b) => b.pct - a.pct);
  const play = (playStats ?? []).reduce((a, s) => ({ correct: a.correct + s.correct, total: a.total + s.total }), { correct: 0, total: 0 });
  const rank = (rankRows as { rank_position: number }[] | null)?.[0]?.rank_position;
  const sign = p?.show_zodiac !== false ? getZodiacByName(p?.zodiac_sign) : null;
  const showBio = p?.show_bio !== false;

  const shareUrl = `https://${host}/card/${slug}`;
  const [photo, qr] = await Promise.all([
    toOgDataUrl(p?.profile_photo_url ?? p?.avatar_url ?? null, 720),
    format === "og" ? Promise.resolve(null) : generateQrDataUrl(shareUrl),
  ]);

  const data: CardFaceData = {
    name: p?.display_name || username,
    username,
    photo,
    // The archetype comes from the top category, so it's DNA too.
    archetype: showDna ? getArchetype(allRows[0]?.slug ?? null, username) : null,
    zodiac: sign?.name ?? null,
    summary: showDna ? card.ai_summary : null,
    bio: showBio ? p?.ai_bio || p?.bio || null : null,
    rows: showDna ? allRows : [],
    showDna,
    streak: p?.show_streak !== false && !locked ? p?.current_streak ?? 0 : 0,
    trivia: showPlay && play.total > 0 ? play : null,
    rank: showPlay && rank ? Number(rank) : null,
    votes: Object.values(breakdown).reduce((s, v) => s + v.votes, 0),
    qr,
    serial: cardSerial(slug),
  };
  return { data, palette: cardThemePalette(card.theme), style: cardStyleOf(card.style), host, slug };
}

type Loaded = NonNullable<Awaited<ReturnType<typeof loadCardImage>>>;

function face(style: CardStyle, data: CardFaceData, palette: CardThemePalette, width: number) {
  const k = width / CARD_BASE[style].w;
  return <CardFace style={style} data={data} palette={palette} u={(n) => n * k} fonts={FONTS} />;
}

function Story({ data, palette, style, host, slug }: Loaded) {
  const width = style === "passport" ? 960 : 760;
  return (
    <div
      style={{
        width: 1080, height: 1920, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 48,
        backgroundColor: INK, fontFamily: "Sans", color: "#fff",
        backgroundImage: `radial-gradient(circle at 50% 0%, ${rgba(palette.swatch, 0.95)}, ${rgba(palette.swatch, 0)} 50%), radial-gradient(circle at 50% 100%, ${rgba(palette.swatch, 0.6)}, ${rgba(palette.swatch, 0)} 45%)`,
      }}
    >
      <span style={{ fontFamily: "Mono", fontSize: 30, letterSpacing: 4, opacity: 0.85 }}>MY TASTE, ON ONE CARD</span>
      {face(style, data, palette, width)}
      <div style={{ display: "flex", padding: "26px 44px", borderRadius: 999, background: "rgba(255,255,255,0.14)", fontSize: 34, fontWeight: 600 }}>
        Compare with me → {host}/card/{slug}
      </div>
    </div>
  );
}

function Post({ data, palette, style, host }: Loaded) {
  const width = style === "passport" ? 960 : 680;
  return (
    <div
      style={{
        width: 1080, height: 1350, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 36,
        backgroundColor: INK, fontFamily: "Sans", color: "#fff",
        backgroundImage: `radial-gradient(circle at 100% 0%, ${rgba(palette.accent, 0.35)}, ${rgba(palette.accent, 0)} 45%), ${palette.gradient}`,
      }}
    >
      {face(style, data, palette, width)}
      <span style={{ fontFamily: "Mono", fontSize: 26, letterSpacing: 3, opacity: 0.8 }}>{host.toUpperCase()}</span>
    </div>
  );
}

function Og({ data, palette }: Loaded) {
  const chips = data.rows.slice(0, 3);
  return (
    <div
      style={{
        width: 1200, height: 630, display: "flex", alignItems: "center", gap: 52, padding: 64,
        backgroundColor: INK, fontFamily: "Sans", color: "#fff",
        backgroundImage: `radial-gradient(circle at 100% 0%, ${rgba(palette.accent, 0.35)}, ${rgba(palette.accent, 0)} 50%), ${palette.gradient}`,
      }}
    >
      <div
        style={{
          width: 330, height: 330, borderRadius: 60, overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
          backgroundImage: `linear-gradient(160deg, ${mix(palette.swatch, "#ffffff", 0.2)}, ${INK})`, border: "4px solid rgba(255,255,255,0.18)",
        }}
      >
        {data.photo ? (
          <img src={data.photo} alt="" width={330} height={330} style={{ width: 330, height: 330, objectFit: "cover" }} />
        ) : (
          <span style={{ fontSize: 150, fontWeight: 600, color: "rgba(255,255,255,0.55)" }}>{(data.name.charAt(0) || "?").toUpperCase()}</span>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, opacity: 0.75 }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: "#fff" }} />
          <span style={{ fontFamily: "Mono", fontSize: 22, letterSpacing: 3 }}>THIS OR THAT · TASTE CARD</span>
        </div>
        <span style={{ marginTop: 18, fontSize: nameSize(data.name, 76, 48, 14), fontWeight: 600, letterSpacing: -2, lineHeight: 1.02, wordBreak: "break-word" }}>{data.name}</span>
        <span style={{ marginTop: 8, fontSize: 28, opacity: 0.65 }}>@{data.username}</span>
        {data.archetype && (
          <span style={{ marginTop: 10, fontFamily: "Serif", fontStyle: "italic", fontSize: 52, color: palette.accent, lineHeight: 1.05 }}>{data.archetype}</span>
        )}
        {chips.length > 0 && (
          <div style={{ display: "flex", gap: 12, marginTop: 26, flexWrap: "wrap" }}>
            {chips.map((c) => (
              <span key={c.slug} style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: "rgba(255,255,255,0.14)", fontSize: 26, fontWeight: 600 }}>
                {c.label} {Math.round(c.pct)}%
              </span>
            ))}
          </div>
        )}
        <span style={{ marginTop: 26, fontSize: 26, opacity: 0.8 }}>How do you compare? Tap to see.</span>
      </div>
    </div>
  );
}

export async function renderCardImage(loaded: Loaded, format: CardImageFormat) {
  const fonts = await shareCardFonts();
  const el = format === "story" ? <Story {...loaded} /> : format === "post" ? <Post {...loaded} /> : <Og {...loaded} />;
  return new ImageResponse(el, { ...CARD_IMAGE_SIZES[format], fonts });
}
