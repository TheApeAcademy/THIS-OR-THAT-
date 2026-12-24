import { ScheduledBanner } from "@/components/ScheduledBanner";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toComparisonCardData, type RawComparisonWithOptions } from "@/lib/comparisons";
import { buildCommentTree, type FlatComment } from "@/lib/commentTree";
import { ComparisonDetail } from "@/components/ComparisonDetail";
import { getRankedChoiceResultAction } from "@/lib/actions/rankedChoice";
import type { SideData } from "@/components/SideSplitComments";
import type { GlobalPulseRow } from "@/components/GlobalPulse";
import type { InsightsData } from "@/components/CreatorInsights";

export const dynamic = "force-dynamic";

const EMPTY_ID = "00000000-0000-0000-0000-000000000000";

interface RawComparisonDetailRow extends RawComparisonWithOptions {
  creator_id: string | null;
  created_at: string;
  is_anonymous: boolean;
  verified_at: string | null;
  trending_since: string | null;
  angle: string | null;
  parent_id: string | null;
  fun_fact: string | null;
  comment_count: number;
  repost_count: number;
  ai_opinion: string | null;
  post_type: string;
  type_meta: unknown;
  settled_at: string | null;
  result_void: boolean;
  correct_side: string | null;
  match?: { league: string | null; status: string; home_score: number | null; away_score: number | null; kickoff_at: string } | null;
  expires_at: string | null;
  status: string;
  opens_at: string | null;
}

export default async function ComparisonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: comparison, error }, { data: me }] = await Promise.all([
    supabase
      .from("comparisons")
      .select(
        "id, prompt, creator_id, created_at, is_anonymous, verified_at, trending_since, angle, parent_id, fun_fact, view_count, comment_count, repost_count, ai_opinion, post_type, type_meta, settled_at, result_void, correct_side, match:sports_matches(league, status, home_score, away_score, kickoff_at), expires_at, status, opens_at, is_sponsored, sponsor_label, poll_layout, category:categories(label), comparison_hashtags(hashtags(tag)), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, image_credit, media_url, media_type, media_removed_at, vote_count, claimed_by, statement, claimant:profiles!comparison_options_claimed_by_fkey(username, avatar_url, profile_photo_url))"
      )
      .eq("id", id)
      .maybeSingle<RawComparisonDetailRow>(),
    supabase.from("profiles").select("is_admin, anonymous_mode").eq("id", user.id).single(),
  ]);

  // 22P02 is a malformed id, so genuinely not found. Anything else is an outage.
  if (error && error.code !== "22P02") throw new Error(`Debate failed to load: ${error.message}`);
  if (!comparison) notFound();
  const isAdmin = me?.is_admin ?? false;
  const anonymousMode = me?.anonymous_mode ?? false;

  const claimants = comparison.comparison_options.map((o) => o.claimed_by).filter((id): id is string => !!id);
  let rivalry: { winsA: number; winsB: number; ties: number; usernameA: string; usernameB: string } | null = null;
  if (claimants.length === 2) {
    const [{ data: rivalryData }, optionA, optionB] = await Promise.all([
      supabase.rpc("get_duel_record", { p_user_a: claimants[0], p_user_b: claimants[1] }),
      Promise.resolve(comparison.comparison_options.find((o) => o.claimed_by === claimants[0])),
      Promise.resolve(comparison.comparison_options.find((o) => o.claimed_by === claimants[1])),
    ]);
    const row = rivalryData?.[0];
    if (row && optionA?.claimant && optionB?.claimant) {
      rivalry = {
        winsA: row.wins_a,
        winsB: row.wins_b,
        ties: row.ties,
        usernameA: optionA.claimant.username,
        usernameB: optionB.claimant.username,
      };
    }
  }

  const [{ data: myVote }, { data: pulseRows }, { data: rankedVote }, { data: myRepost }] = await Promise.all([
    supabase.from("votes").select("option_id, is_private").eq("comparison_id", id).eq("user_id", user.id).maybeSingle(),
    supabase.rpc("get_global_pulse", { p_comparison_id: id }),
    comparison.post_type === "ranked_choice"
      ? supabase.from("vote_rankings").select("rank").eq("comparison_id", id).eq("user_id", user.id).limit(1)
      : Promise.resolve({ data: null }),
    supabase.from("comparison_reposts").select("comparison_id").eq("comparison_id", id).eq("user_id", user.id).maybeSingle(),
  ]);

  const cardData = toComparisonCardData(comparison, myVote?.option_id);
  if (!cardData) notFound();

  const hasRanked = !!rankedVote && rankedVote.length > 0;
  const rankedResults =
    comparison.post_type === "ranked_choice" && hasRanked ? await getRankedChoiceResultAction(id) : [];

  const isOwner =
    comparison.creator_id === user.id ||
    (comparison.is_anonymous && !!(await supabase.rpc("owns_comparison", { p_comparison_id: id })).data);

  // Angles people have added on this topic, hottest first.
  // A separate query: PostgREST can't embed a table into itself by constraint
  // name, and the failed embed turned the whole page into a 404.
  const { data: parentTopic } = comparison.parent_id
    ? await supabase.from("comparisons").select("id, prompt").eq("id", comparison.parent_id).maybeSingle()
    : { data: null };
  const { data: angleRows } = comparison.parent_id
    ? { data: [] }
    : await supabase
        .from("comparisons")
        .select("id, angle, vote_count")
        .eq("parent_id", id)
        .eq("status", "active")
        .order("heat", { ascending: false })
        .order("vote_count", { ascending: false })
        .limit(6);

  // Typo window: 10 minutes after posting, until the first vote lands.
  const editDeadline = new Date(comparison.created_at).getTime() + 10 * 60_000;
  const totalVotes = comparison.comparison_options.reduce((n, o) => n + (o.vote_count ?? 0), 0);
  // eslint-disable-next-line react-hooks/purity -- server render, read once
  const canEdit = isOwner && totalVotes === 0 && editDeadline > Date.now();

  const insights: InsightsData | null =
    isOwner
      ? {
          viewCount: comparison.view_count ?? 0,
          dailyVotes: ((await supabase.rpc("get_comparison_insights", { p_comparison_id: id })).data ?? []).map(
            (r) => ({ day: r.day, votes: r.votes })
          ),
        }
      : null;

  let sides: SideData[] | null = null;

  if (myVote) {
    // get_comments masks anonymous authors and applies blocks/mutes
    // server-side; comments.user_id itself is not readable.
    const { data: comments } = await supabase
      .rpc("get_comments", { p_comparison_ids: [id] })
      .returns<FlatComment[]>();

    const commentIds = (comments ?? []).map((c) => c.id);
    const [{ data: likedRows }, { data: reactionRows }] = await Promise.all([
      supabase
        .from("comment_likes")
        .select("comment_id")
        .eq("user_id", user.id)
        .in("comment_id", commentIds.length > 0 ? commentIds : [EMPTY_ID]),
      supabase
        .from("comment_reactions")
        .select("comment_id, type")
        .eq("user_id", user.id)
        .in("comment_id", commentIds.length > 0 ? commentIds : [EMPTY_ID]),
    ]);

    const likedIds = new Set((likedRows ?? []).map((r) => r.comment_id));
    const myReactionsByComment = new Map<string, Set<string>>();
    for (const r of reactionRows ?? []) {
      const set = myReactionsByComment.get(r.comment_id) ?? new Set<string>();
      set.add(r.type);
      myReactionsByComment.set(r.comment_id, set);
    }
    const byOption = buildCommentTree(comments ?? [], likedIds, myReactionsByComment);

    const orderedOptions = [...comparison.comparison_options].sort((a, b) =>
      a.side.localeCompare(b.side)
    );

    sides = orderedOptions.map((option) => ({
      optionId: option.id,
      label: option.label,
      comments: byOption[option.id] ?? [],
    }));
  }

  return (
    <div className="lg:mx-auto lg:w-full lg:max-w-[1160px] lg:px-4">
      {comparison.status === "scheduled" && comparison.opens_at && comparison.creator_id === user.id && (
        <ScheduledBanner
          comparisonId={id}
          opensAt={comparison.opens_at}
          expiresAt={comparison.expires_at}
          // Server render time; a request-time value is what we want here.
          // eslint-disable-next-line react-hooks/purity
          now={Date.now()}
        />
      )}
      <ComparisonDetail
        comparisonId={id}
        cardData={cardData}
        sides={sides}
        viewerId={user.id}
        anonymousMode={anonymousMode}
        votePrivate={myVote?.is_private ?? false}
        commentCount={comparison.comment_count ?? 0}
        repostCount={comparison.repost_count ?? 0}
        repostedByMe={!!myRepost}
        rivalry={rivalry}
        isAdmin={isAdmin}
        verified={!!comparison.verified_at}
        verifiedSince={comparison.verified_at}
        trending={!!comparison.trending_since}
        angle={comparison.angle}
        parentTopic={parentTopic}
        angles={(angleRows ?? []).map((a) => ({ id: a.id, angle: a.angle ?? "", votes: a.vote_count }))}
        funFact={comparison.fun_fact}
        isSponsored={comparison.is_sponsored ?? false}
        sponsorLabel={comparison.sponsor_label ?? null}
        initialAiOpinion={comparison.ai_opinion}
        globalPulse={(pulseRows ?? []) as GlobalPulseRow[]}
        insights={insights}
        postType={comparison.post_type}
        hasRanked={hasRanked}
        rankedResults={rankedResults}
        editDeadline={canEdit ? editDeadline : null}
        isOwner={isOwner}
        photoCredits={[...comparison.comparison_options]
          .sort((a, b) => a.side.localeCompare(b.side))
          .filter((o) => o.image_credit && o.image_url)
          .map((o) => `${o.label}: ${o.image_credit}`)}
      />
    </div>
  );
}
