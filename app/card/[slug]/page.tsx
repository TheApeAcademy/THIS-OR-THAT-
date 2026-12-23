import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { CardPage } from "@/components/card/CardPage";
import { cardSerial, cardStyleOf, type CardFaceData } from "@/lib/cardStyles";
import { getZodiacByName } from "@/lib/zodiac";
import type { CardCommentNode, FlatCardComment } from "@/lib/commentTree";
import { buildCardCommentTree } from "@/lib/commentTree";
import type { DnaRow } from "@/components/DnaBreakdown";
import type { SocialLinks } from "@/lib/actions/profile";
import { generateQrDataUrl } from "@/lib/qr";
import { getArchetype } from "@/lib/archetype";
import { daysAgoIso } from "@/lib/relativeTime";
import { computeEffectiveVisibility, type CardAccessRule } from "@/lib/cardAccess";
import { CardBlocked } from "@/components/CardBlocked";
import { isProActive } from "@/lib/entitlements";
import { PublicTopBar } from "@/components/PublicTopBar";
import { InstallPrompt } from "@/components/InstallPrompt";

export const dynamic = "force-dynamic";

interface CardSnapshot {
  username?: string;
  displayName?: string | null;
  breakdown?: Record<string, { votes: number; pct: number }>;
}

interface CardRow {
  id: string;
  user_id: string;
  ai_summary: string | null;
  snapshot: CardSnapshot | null;
  like_count: number;
  comment_count: number;
  theme: string | null;
  style: string | null;
  share_dna: boolean | null;
  profiles: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
    avatar_model_url: string | null;
    avatar_fullbody_url: string | null;
    profile_photo_url: string | null;
    bio: string | null;
    ai_bio: string | null;
    social_links: SocialLinks | null;
    current_streak: number;
    zodiac_sign: string | null;
    show_play_score: boolean;
    show_streak: boolean;
    show_dna: boolean;
    show_avatar_3d: boolean;
    show_zodiac: boolean;
    show_bio: boolean;
    card_requires_follow: boolean;
    is_pro: boolean | null;
    pro_expires_at: string | null;
  } | null;
}

const getCard = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data: card } = await supabase
    .from("cards")
    .select(
      "id, user_id, ai_summary, snapshot, like_count, comment_count, theme, style, share_dna, profiles!cards_user_id_fkey(username, display_name, avatar_url, avatar_model_url, avatar_fullbody_url, profile_photo_url, bio, ai_bio, social_links, current_streak, zodiac_sign, show_play_score, show_streak, show_dna, show_avatar_3d, show_zodiac, show_bio, card_requires_follow, is_pro, pro_expires_at)"
    )
    .eq("share_slug", slug)
    .single<CardRow>();
  return card;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const card = await getCard(slug);
  if (!card) return { title: "Card not found · This or That" };

  const username = card.profiles?.username ?? card.snapshot?.username ?? "unknown";
  const dnaPublic = card.profiles?.show_dna !== false && !card.profiles?.card_requires_follow;
  const breakdown = dnaPublic ? card.snapshot?.breakdown ?? {} : {};
  const topCategory = Object.entries(breakdown).sort((a, b) => b[1].pct - a[1].pct)[0];
  const archetype = getArchetype(topCategory?.[0] ?? null, username);
  const description =
    (dnaPublic ? card.ai_summary : null) ??
    (topCategory
      ? `@${username}'s top preference is ${topCategory[0]} at ${topCategory[1].pct}%. See their full Preference DNA.`
      : `See @${username}'s Preference DNA on This or That - every choice tells a story.`);

  const title = archetype
    ? `@${username} is ${archetype} · This or That`
    : `@${username}'s Preference DNA · This or That`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
      url: `/card/${slug}`,
      images: [`/card/${slug}/opengraph-image`],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/card/${slug}/opengraph-image`],
    },
  };
}

export default async function PublicCardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();

  const hdrs = await headers();
  const host = hdrs.get("host");
  const protocol = host?.startsWith("localhost") || host?.startsWith("127.0.0.1") ? "http" : "https";
  const shareUrl = host ? `${protocol}://${host}/card/${slug}` : null;

  const [{
    data: { user },
  }, card, qrDataUrl] = await Promise.all([
    supabase.auth.getUser(),
    getCard(slug),
    shareUrl ? generateQrDataUrl(shareUrl) : Promise.resolve(null),
  ]);
  if (!card) notFound();

  const { data: viewer } = user
    ? await supabase
        .from("profiles")
        .select("username, avatar_url, profile_photo_url")
        .eq("id", user.id)
        .single()
    : { data: null };

  const historyThreshold = daysAgoIso(20);

  const [
    { data: categories },
    { data: likedRow },
    { data: commentRows },
    { data: playStats },
    { data: followRow },
    { data: percentiles },
    { data: historyRow },
    { data: rankRows },
    { data: accessRule },
    { count: followerCount },
  ] = await Promise.all([
    supabase.from("categories").select("slug, label, emoji"),
    user
      ? supabase
          .from("card_likes")
          .select("card_id")
          .eq("card_id", card.id)
          .eq("user_id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("card_comments")
      .select("id, body, parent_comment_id, created_at, profiles(username, avatar_url, profile_photo_url)")
      .eq("card_id", card.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(200)
      .returns<FlatCardComment[]>(),
    supabase.from("play_stats").select("correct, total").eq("user_id", card.user_id),
    user && user.id !== card.user_id
      ? supabase
          .from("follows")
          .select("follower_id")
          .eq("follower_id", user.id)
          .eq("followee_id", card.user_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.rpc("get_dna_percentiles", { p_user_id: card.user_id }),
    supabase
      .from("preference_dna_history")
      .select("breakdown, captured_at")
      .eq("user_id", card.user_id)
      .lt("captured_at", historyThreshold)
      .order("captured_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase.rpc("get_user_rank", { p_user_id: card.user_id }),
    user && user.id !== card.user_id
      ? supabase
          .from("card_access_rules")
          .select("show_dna, show_play_score, show_streak, show_avatar_3d, show_zodiac, show_bio, blocked")
          .eq("owner_id", card.user_id)
          .eq("viewer_id", user.id)
          .maybeSingle<CardAccessRule>()
      : Promise.resolve({ data: null }),
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("followee_id", card.user_id),
  ]);
  const playScore = (playStats ?? []).reduce(
    (acc, s) => ({ correct: acc.correct + s.correct, total: acc.total + s.total }),
    { correct: 0, total: 0 }
  );
  const categoryMeta = new Map((categories ?? []).map((c) => [c.slug, c]));
  const comments: CardCommentNode[] = buildCardCommentTree(commentRows ?? []);

  const percentileMap = new Map((percentiles ?? []).map((p) => [p.slug, p]));
  const historyBreakdown = (historyRow?.breakdown ?? null) as Record<string, { pct: number }> | null;
  const triviaRank = rankRows?.[0]?.rank_position ? Number(rankRows[0].rank_position) : null;

  const breakdown = card.snapshot?.breakdown ?? {};
  const rows: DnaRow[] = Object.entries(breakdown)
    .map(([catSlug, v]) => {
      const p = percentileMap.get(catSlug);
      const priorPct = historyBreakdown?.[catSlug]?.pct;
      return {
        slug: catSlug,
        label: categoryMeta.get(catSlug)?.label ?? catSlug,
        emoji: categoryMeta.get(catSlug)?.emoji ?? null,
        pct: v.pct,
        votes: v.votes,
        percentile: p ? Number(p.percentile) : undefined,
        sampleSize: p ? Number(p.sample_size) : undefined,
        deltaPct: priorPct !== undefined ? Math.round(v.pct - priorPct) : undefined,
      };
    })
    .sort((a, b) => b.pct - a.pct);

  const username = card.profiles?.username ?? card.snapshot?.username ?? "unknown";
  const totalVotes = Object.values(breakdown).reduce((sum, v) => sum + v.votes, 0);

  const visibility = computeEffectiveVisibility(
    {
      showDna: card.profiles?.show_dna ?? true,
      showPlayScore: card.profiles?.show_play_score ?? true,
      showStreak: card.profiles?.show_streak ?? true,
      showAvatar3d: card.profiles?.show_avatar_3d ?? true,
      showZodiac: card.profiles?.show_zodiac ?? true,
      showBio: card.profiles?.show_bio ?? true,
    },
    accessRule ?? null
  );

  if (visibility.blocked) {
    return <CardBlocked username={username} />;
  }

  const isOwner = user?.id === card.user_id;
  if (card.profiles?.card_requires_follow && !isOwner && !followRow) {
    return <CardBlocked username={username} reason="followers-only" />;
  }

  const name = card.profiles?.display_name || username;
  const sign = visibility.showZodiac ? getZodiacByName(card.profiles?.zodiac_sign) : null;
  const bio = visibility.showBio ? card.profiles?.ai_bio || card.profiles?.bio || null : null;
  const face: CardFaceData = {
    name,
    username,
    photo: card.profiles?.profile_photo_url ?? card.profiles?.avatar_url ?? card.profiles?.avatar_fullbody_url ?? null,
    archetype: visibility.showDna ? getArchetype(rows[0]?.slug ?? null, username) : null,
    zodiac: sign?.name ?? null,
    summary: visibility.showDna ? card.ai_summary : null,
    bio,
    rows: visibility.showDna ? rows : [],
    showDna: visibility.showDna,
    streak: visibility.showStreak ? card.profiles?.current_streak ?? 0 : 0,
    trivia: visibility.showPlayScore && playScore.total > 0 ? playScore : null,
    rank: visibility.showPlayScore ? triviaRank : null,
    votes: totalVotes,
    qr: qrDataUrl,
    serial: cardSerial(slug),
  };

  return (
    <>
      {!user && (
        <div className="mx-auto max-w-md px-4 lg:max-w-[1180px] lg:px-10">
          <PublicTopBar next={`/card/${slug}`} />
        </div>
      )}
      <CardPage
        face={face}
        rows={visibility.showDna ? rows : []}
        style={cardStyleOf(card.style)}
        theme={card.theme ?? "blue"}
        shareDna={card.share_dna !== false}
        slug={slug}
        cardId={card.id}
        bio={visibility.showBio ? card.profiles?.bio ?? null : null}
        followers={followerCount ?? 0}
        socialLinks={card.profiles?.social_links ?? {}}
        avatarModelUrl={visibility.showAvatar3d && isProActive(card.profiles) ? card.profiles?.avatar_model_url ?? null : null}
        isOwner={isOwner}
        isPro={isProActive(card.profiles)}
        isAuthed={!!user}
        viewerId={user?.id ?? null}
        viewerUsername={viewer?.username && viewer.username !== username ? viewer.username : null}
        viewerAvatarUrl={viewer?.profile_photo_url ?? viewer?.avatar_url ?? null}
        profileUserId={card.user_id}
        followedByMe={!!followRow}
        likeCount={card.like_count}
        likedByMe={!!likedRow}
        commentCount={card.comment_count}
        comments={comments}
      />
      {!user && <InstallPrompt bottomOffset={16} />}
    </>
  );
}
