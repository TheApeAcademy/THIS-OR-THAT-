import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toComparisonCardData, type RawComparisonWithOptions } from "@/lib/comparisons";
import { getHiddenAuthorIds } from "@/lib/blocks";
import { Feed } from "@/components/Feed";
import { TopicFollowButton } from "@/components/TopicFollowButton";
import { PublicTopBar } from "@/components/PublicTopBar";

export const dynamic = "force-dynamic";

interface TopicComparisonRow extends RawComparisonWithOptions {
  creator_id: string | null;
  status: string;
}

interface TaggedRow {
  comparison_id: string;
  comparisons: TopicComparisonRow;
}

export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: topic } = await supabase
    .from("topics")
    .select("id, slug, label, follower_count")
    .eq("slug", slug)
    .maybeSingle();

  if (!topic) notFound();

  const [{ data: taggedRows }, hiddenAuthorIds, { data: myFollow }] = await Promise.all([
    supabase
      .from("comparison_topics")
      .select(
        "comparison_id, comparisons!inner(id, prompt, creator_id, status, view_count, expires_at, is_sponsored, sponsor_label, comparison_hashtags(hashtags(tag)), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, vote_count))"
      )
      .eq("topic_id", topic.id)
      .eq("comparisons.status", "active")
      .limit(30)
      .returns<TaggedRow[]>(),
    user ? getHiddenAuthorIds(supabase, user.id) : Promise.resolve([] as string[]),
    user
      ? supabase.from("topic_follows").select("topic_id").eq("topic_id", topic.id).eq("user_id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const hiddenSet = new Set(hiddenAuthorIds);
  const comparisons = (taggedRows ?? [])
    .map((r) => r.comparisons)
    .filter((c) => c && (!c.creator_id || !hiddenSet.has(c.creator_id)));

  const ids = comparisons.map((c) => c.id);
  const { data: myVotes } = user && ids.length
    ? await supabase.from("votes").select("comparison_id, option_id").in("comparison_id", ids)
    : { data: [] };
  const votedByComparison = new Map((myVotes ?? []).map((v) => [v.comparison_id, v.option_id]));

  const cards = comparisons
    .map((c) => toComparisonCardData(c, votedByComparison.get(c.id)))
    .filter((c) => c !== null);

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-4">
      {!user && <PublicTopBar next={`/topic/${slug}`} />}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="label-mono">Topic</p>
          <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] text-text-primary">{topic.label}</h1>
          <p className="mt-2 text-[13px] text-text-secondary">
            <span className="font-semibold text-text-primary">{topic.follower_count.toLocaleString("en")}</span> followers ·{" "}
            <span className="font-semibold text-text-primary">{cards.length}</span> debates
          </p>
        </div>
        {user && <TopicFollowButton topicId={topic.id} initialFollowing={!!myFollow} />}
      </div>

      {cards.length === 0 ? (
        <p className="py-12 text-center text-sm text-text-secondary">No debates in {topic.label} yet.</p>
      ) : (
        <div className="-mx-4">
          <Feed initialComparisons={cards} loggedIn={!!user} />
        </div>
      )}
    </div>
  );
}
