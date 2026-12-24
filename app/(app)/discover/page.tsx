import Link from "next/link";
import { clsx } from "clsx";
import { createClient } from "@/lib/supabase/server";
import { toComparisonCardData, type RawComparisonWithOptions } from "@/lib/comparisons";
import { SearchIcon } from "@/components/ui/icons";
import { FeaturedTile, DivisiveCard, TrendTile, ShortcutTile } from "@/components/discover/DiscoverTiles";

export const dynamic = "force-dynamic";

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: categories }, { data: allComparisons }, { data: featuredId }] = await Promise.all([
    supabase.from("categories").select("id, slug, label, emoji").eq("is_active", true).order("sort_order"),
    supabase.from("comparisons").select("category_id").eq("status", "active"),
    supabase.rpc("get_daily_featured_comparison"),
  ]);

  const counts = new Map<string, number>();
  for (const c of allComparisons ?? []) {
    if (!c.category_id) continue;
    counts.set(c.category_id, (counts.get(c.category_id) ?? 0) + 1);
  }

  let featuredCard: ReturnType<typeof toComparisonCardData> = null;
  if (featuredId) {
    const [{ data: featuredRaw }, { data: myFeaturedVote }] = await Promise.all([
      supabase
        .from("comparisons")
        .select("id, prompt, view_count, expires_at, is_sponsored, sponsor_label, comparison_hashtags(hashtags(tag)), category:categories(label), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, vote_count, statement, claimant:profiles!comparison_options_claimed_by_fkey(username, avatar_url, profile_photo_url))")
        .eq("id", featuredId)
        .single<RawComparisonWithOptions>(),
      user
        ? supabase.from("votes").select("option_id").eq("comparison_id", featuredId).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    featuredCard = featuredRaw ? toComparisonCardData(featuredRaw, myFeaturedVote?.option_id) : null;
  }

  const activeCategory = (categories ?? []).find((c) => c.slug === category);

  let trendingQuery = supabase
    .from("comparisons")
    .select("id, prompt, view_count, expires_at, is_sponsored, sponsor_label, comparison_hashtags(hashtags(tag)), category:categories(label), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, vote_count, statement, claimant:profiles!comparison_options_claimed_by_fkey(username, avatar_url, profile_photo_url))")
    .eq("status", "active")
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order("vote_count", { ascending: false })
    .limit(12);

  if (activeCategory) {
    trendingQuery = trendingQuery.eq("category_id", activeCategory.id);
  }

  const { data: trending, error } = await trendingQuery.returns<RawComparisonWithOptions[]>();
  if (error) throw new Error(`Discover failed to load: ${error.message}`);

  const trendingIds = (trending ?? []).map((c) => c.id);
  const { data: myVotes } = user
    ? await supabase.from("votes").select("comparison_id, option_id").in("comparison_id", trendingIds)
    : { data: [] };
  const votedByComparison = new Map((myVotes ?? []).map((v) => [v.comparison_id, v.option_id]));

  const cards = (trending ?? [])
    .map((c) => toComparisonCardData(c, votedByComparison.get(c.id)))
    .filter((c) => c !== null);

  const { data: divisiveRows } = await supabase.rpc("get_most_divisive_comparisons", { p_limit: 15 });
  const divisiveIds = (divisiveRows ?? []).map((r) => r.comparison_id);
  const { data: divisiveRaw } = divisiveIds.length
    ? await supabase
        .from("comparisons")
        .select("id, prompt, view_count, expires_at, is_sponsored, sponsor_label, comparison_hashtags(hashtags(tag)), category:categories(label), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, vote_count, statement, claimant:profiles!comparison_options_claimed_by_fkey(username, avatar_url, profile_photo_url))")
        .in("id", divisiveIds)
        .returns<RawComparisonWithOptions[]>()
    : { data: [] as RawComparisonWithOptions[] };
  const divisiveById = new Map((divisiveRaw ?? []).map((c) => [c.id, c]));
  const orderedDivisive = divisiveIds.map((id) => divisiveById.get(id)).filter((c): c is RawComparisonWithOptions => !!c);
  const divisiveVotedByComparison = user
    ? new Map(
        ((await supabase.from("votes").select("comparison_id, option_id").in("comparison_id", divisiveIds)).data ?? []).map(
          (v) => [v.comparison_id, v.option_id]
        )
      )
    : new Map<string, string>();
  const divisiveCards = orderedDivisive
    .map((c) => toComparisonCardData(c, divisiveVotedByComparison.get(c.id)))
    .filter((c) => c !== null);

  let recentlyViewedCards: NonNullable<ReturnType<typeof toComparisonCardData>>[] = [];
  if (user) {
    const { data: recentRows } = await supabase
      .from("recently_viewed")
      .select(
        "comparison_id, comparisons(id, prompt, status, view_count, expires_at, is_sponsored, sponsor_label, comparison_hashtags(hashtags(tag)), category:categories(label), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, vote_count, statement, claimant:profiles!comparison_options_claimed_by_fkey(username, avatar_url, profile_photo_url)))"
      )
      .eq("user_id", user.id)
      .order("viewed_at", { ascending: false })
      .limit(10)
      .returns<{ comparison_id: string; comparisons: (RawComparisonWithOptions & { status: string }) | null }[]>();

    const recentValid = (recentRows ?? []).filter((r) => r.comparisons?.status === "active");
    const recentIds = recentValid.map((r) => r.comparison_id);
    const { data: recentVotes } = recentIds.length
      ? await supabase.from("votes").select("comparison_id, option_id").in("comparison_id", recentIds)
      : { data: [] };
    const recentVotedByComparison = new Map((recentVotes ?? []).map((v) => [v.comparison_id, v.option_id]));

    recentlyViewedCards = recentValid
      .map((r) => toComparisonCardData(r.comparisons!, recentVotedByComparison.get(r.comparison_id)))
      .filter((c) => c !== null);
  }

  const chip = (active: boolean) =>
    clsx(
      "tap-scale shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
      active ? "border-this bg-this text-this-contrast" : "border-border text-text-secondary"
    );

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 pb-6 pt-2 md:max-w-3xl">
      <h1 className="page-title">Discover</h1>

      <Link
        href="/search"
        className="flex h-11 items-center gap-2.5 rounded-full bg-surface px-4 text-[14px] text-text-muted"
      >
        <SearchIcon size={16} /> Polls, people, #tags
      </Link>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]">
        <Link href="/discover" className={chip(!activeCategory)}>
          All
        </Link>
        {(categories ?? [])
          .filter((c) => (counts.get(c.id) ?? 0) > 0)
          .map((c) => (
            <Link key={c.id} href={`/discover?category=${c.slug}`} className={chip(activeCategory?.id === c.id)}>
              {c.label}
            </Link>
          ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        {featuredCard && !activeCategory && <FeaturedTile c={featuredCard} />}
        {divisiveCards.length > 0 && (
          <section className="md:rounded-[24px] md:border md:border-border md:bg-surface md:p-5">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-text-primary">Most divisive</h2>
              <span className="label-mono">Closest splits</span>
            </div>
            <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-col md:px-0">
              {divisiveCards.slice(0, 8).map((c) => (
                <DivisiveCard key={c.id} c={c} />
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <ShortcutTile href="/duels" title="Duels" sub="Head to head" />
        <ShortcutTile href="/groups" title="Groups" sub="Fan clubs" />
        <ShortcutTile href={user ? "/feeds" : "/login"} title="My feeds" sub="Custom mixes" />
      </div>

      <section>
        <h2 className="mb-3 text-[18px] font-semibold tracking-[-0.02em] text-text-primary">
          Trending{activeCategory ? ` in ${activeCategory.label}` : ""}
        </h2>
        {cards.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-secondary">Nothing trending here yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
            {cards.map((c) => (
              <TrendTile key={c.id} c={c} />
            ))}
          </div>
        )}
      </section>

      {recentlyViewedCards.length > 0 && (
        <section>
          <h2 className="mb-3 text-[18px] font-semibold tracking-[-0.02em] text-text-primary">Recently viewed</h2>
          <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 [scrollbar-width:none]">
            {recentlyViewedCards.map((c) => (
              <DivisiveCard key={c.id} c={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
