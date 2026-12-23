"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { DashedSplit, StateTitle } from "@/components/ui/StateArt";
import { FEED_REFRESH_EVENT, setHomeFeedTab } from "@/lib/homeFeedTabStore";
import { motion } from "framer-motion";
import { FeedSlide } from "@/components/FeedSlide";
import { Button } from "@/components/ui/Button";
import { voteWithOfflineSupport } from "@/lib/voteWithOfflineSupport";
import { buzz, HAPTIC } from "@/lib/haptics";
import type { FeedComparisonData } from "@/lib/feedComparisons";

const PULL_THRESHOLD = 64;
const PULL_MAX = 96;

export function FullScreenFeed({
  initialComparisons,
  viewerId = null,
  onRefresh,
  loadMore,
}: {
  initialComparisons: FeedComparisonData[];
  viewerId?: string | null;
  /** When provided, enables pull-to-refresh at the top of the feed. */
  onRefresh?: () => Promise<FeedComparisonData[]>;
  /** When provided, the next page loads as you near the end (given the ids shown). */
  loadMore?: (seenIds: string[]) => Promise<FeedComparisonData[]>;
}) {
  const [comparisons, setComparisons] = useState(initialComparisons);
  const [, startTransition] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exhausted, setExhausted] = useState(!loadMore);
  const loadingRef = useRef(false);
  const wheelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wheelPull = useRef(0);

  const runRefresh = useCallback(() => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    setPullDistance(PULL_THRESHOLD);
    scrollRef.current?.scrollTo({ top: 0 });
    onRefresh()
      .then((fresh) => {
        setComparisons(fresh);
        setExhausted(!loadMore || fresh.length === 0);
      })
      .finally(() => {
        setRefreshing(false);
        setPullDistance(0);
      });
  }, [onRefresh, refreshing, loadMore]);

  // The header's refresh button.
  useEffect(() => {
    const on = () => runRefresh();
    window.addEventListener(FEED_REFRESH_EVENT, on);
    return () => window.removeEventListener(FEED_REFRESH_EVENT, on);
  }, [runRefresh]);

  const fetchMore = useCallback(() => {
    if (!loadMore || loadingRef.current || exhausted) return;
    loadingRef.current = true;
    setLoadingMore(true);
    const shown = comparisons.map((c) => c.id);
    loadMore(shown)
      .then((more) => {
        const have = new Set(shown);
        const fresh = more.filter((c) => !have.has(c.id));
        if (fresh.length === 0) setExhausted(true);
        else setComparisons((prev) => [...prev, ...fresh.filter((c) => !prev.some((p) => p.id === c.id))]);
      })
      .catch(() => {})
      .finally(() => {
        loadingRef.current = false;
        setLoadingMore(false);
      });
  }, [loadMore, exhausted, comparisons]);

  // Start the next page while a few screens are still left.
  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < el.clientHeight * 3) fetchMore();
  };

  // A short first page may not fill the screen; check once it renders.
  useEffect(() => {
    handleScroll();
  });

  // Desktop pull-to-refresh: scrolling up (wheel or trackpad) past the top
  // drags the feed down, and letting go past the threshold refreshes.
  const handleWheel = (e: React.WheelEvent) => {
    const el = scrollRef.current;
    if (!onRefresh || refreshing || !el) return;
    if (el.scrollTop > 0 || (e.deltaY >= 0 && wheelPull.current === 0)) return;
    wheelPull.current = Math.max(0, Math.min(wheelPull.current - e.deltaY * 0.35, PULL_MAX));
    setPullDistance(wheelPull.current);
    if (wheelTimer.current) clearTimeout(wheelTimer.current);
    wheelTimer.current = setTimeout(() => {
      const pulled = wheelPull.current;
      wheelPull.current = 0;
      if (pulled >= PULL_THRESHOLD) runRefresh();
      else setPullDistance(0);
    }, 220);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!onRefresh || refreshing) return;
    const dragging = scrollRef.current?.scrollTop === 0;
    touchStartY.current = dragging ? e.touches[0].clientY : null;
    setIsDragging(dragging);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null || refreshing) return;
    const delta = e.touches[0].clientY - touchStartY.current;
    if (delta <= 0) {
      setPullDistance(0);
      return;
    }
    setPullDistance(Math.min(delta * 0.5, PULL_MAX));
  };

  const handleTouchEnd = () => {
    if (touchStartY.current === null) {
      setIsDragging(false);
      return;
    }
    touchStartY.current = null;
    setIsDragging(false);
    if (pullDistance >= PULL_THRESHOLD && onRefresh) {
      buzz(HAPTIC.confirm);
      runRefresh();
    } else {
      setPullDistance(0);
    }
  };

  // Voting is a preference, not a one-shot commitment: newOptionId becomes
  // the vote (null = no vote), previousOptionId (if any) loses it. Handles
  // a first vote (previousOptionId null), a switch (both non-null), and
  // rollback on failure (called again with the two arguments swapped).
  const applyVote = (comparisonId: string, newOptionId: string | null, previousOptionId: string | null) => {
    setComparisons((prev) =>
      prev.map((c) => {
        if (c.id !== comparisonId) return c;
        return {
          ...c,
          votedOptionId: newOptionId,
          options: c.options.map((o) => {
            if (o.id === newOptionId) return { ...o, voteCount: o.voteCount + 1 };
            if (o.id === previousOptionId) return { ...o, voteCount: o.voteCount - 1 };
            return o;
          }),
        };
      })
    );
  };

  const handleVote = (comparisonId: string, optionId: string) => {
    const previousOptionId = comparisons.find((c) => c.id === comparisonId)?.votedOptionId ?? null;
    if (previousOptionId === optionId) return;

    applyVote(comparisonId, optionId, previousOptionId);

    startTransition(async () => {
      try {
        await voteWithOfflineSupport(comparisonId, optionId);
      } catch {
        // Roll back to exactly the state before this vote attempt.
        applyVote(comparisonId, previousOptionId, optionId);
      }
    });
  };

  if (comparisons.length === 0) {
    return (
      <div className="mx-auto flex h-full max-w-sm flex-col items-center justify-center gap-3 px-6 text-center">
        <DashedSplit className="mb-5" />
        <StateTitle text="You've seen it all." />
        <p className="text-[15px] leading-relaxed text-text-secondary">
          Nothing new here. Ask the next question yourself, or check Trending.
        </p>
        <Link href="/create" className="mt-3 w-full">
          <Button className="w-full">Create a poll</Button>
        </Link>
        <Button variant="secondary" className="w-full" onClick={() => setHomeFeedTab("trending")}>
          See Trending
        </Button>
      </div>
    );
  }

  return (
    <div className="relative h-full">
      {onRefresh && (pullDistance > 0 || refreshing) && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center"
          style={{ height: PULL_THRESHOLD }}
        >
          <motion.div
            animate={{ opacity: refreshing ? 1 : Math.min(pullDistance / PULL_THRESHOLD, 1) }}
            className="mt-3 flex h-8 w-8 items-center justify-center rounded-full glass"
          >
            <motion.span
              className="h-4 w-4 rounded-full border-2 border-accent border-t-transparent"
              animate={refreshing ? { rotate: 360 } : { rotate: (pullDistance / PULL_THRESHOLD) * 360 }}
              transition={refreshing ? { repeat: Infinity, duration: 0.7, ease: "linear" } : { duration: 0 }}
            />
          </motion.div>
        </div>
      )}
      <div
        ref={scrollRef}
        data-feed-scroll
        // Phones: one poll per swipe (snap). Desktop: a normal free-scrolling
        // feed - snapping fights mouse wheels and two-finger trackpad scroll.
        className="h-full snap-y snap-mandatory overflow-y-auto overscroll-y-contain lg:snap-none lg:overscroll-y-auto"
        style={{
          transform: pullDistance || refreshing ? `translateY(${refreshing ? PULL_THRESHOLD : pullDistance}px)` : undefined,
          transition: isDragging ? undefined : "transform 0.25s ease",
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onScroll={handleScroll}
        onWheel={handleWheel}
      >
        {comparisons.map((comparison) => (
          <FeedSlide
            key={comparison.id}
            comparison={comparison}
            onVote={(optionId) => handleVote(comparison.id, optionId)}
            viewerId={viewerId}
          />
        ))}
        {loadMore && (
          <div className="flex snap-start flex-col items-center gap-3 px-6 py-10 text-center">
            {loadingMore || !exhausted ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" role="status" aria-label="Loading more" />
            ) : (
              <>
                <p className="text-[15px] font-semibold text-text-primary">You&apos;re all caught up.</p>
                <p className="text-sm text-text-secondary">Refresh for a new mix, or ask the next question yourself.</p>
                {onRefresh && (
                  <Button variant="secondary" onClick={runRefresh}>
                    Refresh
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
