import Link from "next/link";
import { clsx } from "clsx";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { toComparisonCardData, type RawComparisonWithOptions } from "@/lib/comparisons";
import { TrendTile, DivisiveCard } from "@/components/discover/DiscoverTiles";
import { PublicTopBar } from "@/components/PublicTopBar";
import { InstallPrompt } from "@/components/InstallPrompt";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explore debates · This or That",
  description: "Browse live debates and vote once you sign up - see what people are choosing right now.",
};

const CARD_FIELDS =
  "id, prompt, view_count, expires_at, is_sponsored, sponsor_label, comparison_hashtags(hashtags(tag)), category:categories(label), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, vote_count, statement, claimant:profiles!comparison_options_claimed_by_fkey(username, avatar_url, profile_photo_url))";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // This route exists specifically for signed-out visitors browsing freely -
  // a logged-in user gets the real, personalized Discover page instead.
  if (user) redirect("/discover");

  const [{ data: categories }] = await Promise.all([
    supabase.from("categories").select("id, slug, label, emoji").eq("is_active", true).order("sort_order"),
  ]);

  const activeCategory = (categories ?? []).find((c) => c.slug === category);

  let trendingQuery = supabase
    .from("comparisons")
    .select(CARD_FIELDS)
    .eq("status", "active")
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order("vote_count", { ascending: false })
    .limit(24);
  if (activeCategory) trendingQuery = trendingQuery.eq("category_id", activeCategory.id);
  const { data: trending, error } = await trendingQuery.returns<RawComparisonWithOptions[]>();
  // An outage must not read as "Nothing trending here yet".
  if (error) throw new Error(`Explore failed to load: ${error.message}`);
  const cards = (trending ?? []).map((c) => toComparisonCardData(c, null)).filter((c) => c !== null);

  const { data: divisiveRows } = await supabase.rpc("get_most_divisive_comparisons", { p_limit: 12 });
  const divisiveIds = (divisiveRows ?? []).map((r) => r.comparison_id);
  const { data: divisiveRaw } = divisiveIds.length
    ? await supabase.from("comparisons").select(CARD_FIELDS).in("id", divisiveIds).returns<RawComparisonWithOptions[]>()
    : { data: [] as RawComparisonWithOptions[] };
  const divisiveById = new Map((divisiveRaw ?? []).map((c) => [c.id, c]));
  const divisiveCards = divisiveIds
    .map((id) => divisiveById.get(id))
    .filter((c): c is RawComparisonWithOptions => !!c)
    .map((c) => toComparisonCardData(c, null))
    .filter((c) => c !== null);

  const chip = (active: boolean) =>
    clsx(
      "tap-scale shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium",
      active ? "border-this bg-this text-this-contrast" : "border-border text-text-secondary"
    );

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 pb-16 md:max-w-3xl" style={{ paddingTop: "var(--safe-top)" }}>
      <PublicTopBar next="/explore" />

      <div>
        <h1 className="page-title">
          What are people <span className="font-serif font-normal italic text-text-secondary">debating?</span>
        </h1>
        <p className="mt-1.5 text-[14px] text-text-secondary">See the live split on anything. Sign up to vote.</p>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]">
        <Link href="/explore" className={chip(!activeCategory)}>
          All
        </Link>
        {(categories ?? []).map((c) => (
          <Link key={c.id} href={`/explore?category=${c.slug}`} className={chip(activeCategory?.id === c.id)}>
            {c.label}
          </Link>
        ))}
      </div>

      {divisiveCards.length > 0 && !activeCategory && (
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-text-primary">Most divisive</h2>
            <span className="label-mono">Closest splits</span>
          </div>
          <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 [scrollbar-width:none]">
            {divisiveCards.map((c) => (
              <DivisiveCard key={c.id} c={c} hrefBase="/d" />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-[18px] font-semibold tracking-[-0.02em] text-text-primary">
          Trending{activeCategory ? ` in ${activeCategory.label}` : ""}
        </h2>
        {cards.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-secondary">Nothing trending here yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
            {cards.map((c) => (
              <TrendTile key={c.id} c={c} hrefBase="/d" />
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-col items-center gap-3 rounded-[24px] border border-border bg-surface px-6 py-8 text-center">
        <p className="text-[24px] font-semibold tracking-[-0.03em] text-text-primary">
          Ready to <span className="font-serif font-normal italic text-text-secondary">pick a side?</span>
        </p>
        <Link
          href="/signup?next=%2Fexplore"
          className="tap-scale rounded-full bg-accent-fill px-6 py-3 text-[14px] font-semibold text-white"
        >
          Create your free account
        </Link>
      </div>

      <InstallPrompt bottomOffset={16} />
    </div>
  );
}
