"use client";

import { useEffect, useState, useTransition } from "react";
import { FullScreenFeed } from "@/components/FullScreenFeed";
import {
  getForYouFeedAction,
  getFollowingFeedAction,
  getLatestFeedAction,
  getTrendingFeedAction,
} from "@/lib/actions/homeFeed";
import type { FeedComparisonData } from "@/lib/feedComparisons";
import { setHomeFeedTab, useHomeFeedTab, type HomeFeedTab } from "@/lib/homeFeedTabStore";

const FETCHERS = {
  forYou: getForYouFeedAction,
  following: getFollowingFeedAction,
  latest: getLatestFeedAction,
  trending: getTrendingFeedAction,
} as const;

type Tab = HomeFeedTab;

export function HomeFeedTabs({
  forYouCards,
  viewerId,
}: {
  forYouCards: FeedComparisonData[];
  viewerId: string | null;
}) {
  // The switch itself lives in AppHeader (Feed 2a puts it beside the logo);
  // this component just reacts to the selected tab.
  const tab = useHomeFeedTab();
  const [cache, setCache] = useState<Partial<Record<Tab, FeedComparisonData[]>>>({ forYou: forYouCards });
  const [isPending, startTransition] = useTransition();

  // Coming back to Home always lands on For you.
  useEffect(() => () => setHomeFeedTab("forYou"), []);

  useEffect(() => {
    if (cache[tab]) return;
    startTransition(async () => {
      const data = await FETCHERS[tab]([]);
      setCache((prev) => ({ ...prev, [tab]: data }));
    });
  }, [tab, cache]);

  const refreshActiveTab = async () => {
    const data = await FETCHERS[tab]([]);
    setCache((prev) => ({ ...prev, [tab]: data }));
    return data;
  };

  const loadMore = (seen: string[]) => FETCHERS[tab](seen);

  const cards = cache[tab];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1">
        {cards === undefined ? (
          <div className="flex h-full items-center justify-center text-sm text-text-secondary">
            {isPending ? "Loading…" : ""}
          </div>
        ) : (
          <FullScreenFeed key={tab} initialComparisons={cards} viewerId={viewerId} onRefresh={refreshActiveTab} loadMore={loadMore} />
        )}
      </div>
    </div>
  );
}
