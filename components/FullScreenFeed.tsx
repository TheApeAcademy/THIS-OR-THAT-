"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { DashedSplit, StateTitle } from "@/components/ui/StateArt";
import { setHomeFeedTab } from "@/lib/homeFeedTabStore";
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
}: {
  initialComparisons: FeedComparisonData[];
  viewerId?: string | null;
  /** When provided, enables pull-to-refresh at the top of the feed. */
  onRefresh?: () => Promise<FeedComparisonData[]>;
}) {
  const [comparisons, setComparisons] = useState(initialComparisons);
  const [, startTransition] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Mouse wheels and trackpads send small deltas (~100px a tick), and with
  // mandatory snapping anything under half a slide snaps straight back - so
  // on desktop the feed never moved. Page one slide per wheel gesture
  // instead, unless the pointer is over something that can itself scroll
  // that way (a long caption, the comments).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let acc = 0;
    let locked = false;
    let lockedAt = 0;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    const canScrollInside = (target: EventTarget | null, dy: number) => {
      let n = target instanceof Element ? target : null;
      while (n && n !== el) {
        if (n instanceof HTMLElement && n.scrollHeight > n.clientHeight + 1) {
          const oy = getComputedStyle(n).overflowY;
          if (oy === "auto" || oy === "scroll") {
            if (dy > 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1) return true;
            if (dy < 0 && n.scrollTop > 0) return true;
          }
        }
        n = n.parentElement;
      }
      return false;
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      if (canScrollInside(e.target, e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      if (idleTimer) clearTimeout(idleTimer);
      // Unlock once the gesture (including trackpad inertia) has gone quiet
      // and the page animation has had time to land.
      idleTimer = setTimeout(
        () => {
          locked = false;
          acc = 0;
        },
        locked ? Math.max(160, 450 - (now - lockedAt)) : 160
      );
      if (locked) return;
      acc += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      if (Math.abs(acc) < 24) return;
      const h = el.clientHeight;
      const idx = Math.round(el.scrollTop / h) + (acc > 0 ? 1 : -1);
      const max = Math.round((el.scrollHeight - h) / h);
      el.scrollTo({ top: Math.max(0, Math.min(max, idx)) * h, behavior: "smooth" });
      acc = 0;
      locked = true;
      lockedAt = now;
    };

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const dir = e.key === "ArrowDown" || e.key === "PageDown" || e.key === "j" ? 1 : e.key === "ArrowUp" || e.key === "PageUp" || e.key === "k" ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      const h = el.clientHeight;
      el.scrollTo({ top: (Math.round(el.scrollTop / h) + dir) * h, behavior: "smooth" });
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      if (idleTimer) clearTimeout(idleTimer);
    };
  }, [comparisons.length]);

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
      setRefreshing(true);
      buzz(HAPTIC.confirm);
      onRefresh()
        .then((fresh) => setComparisons(fresh))
        .finally(() => {
          setRefreshing(false);
          setPullDistance(0);
        });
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
        className="h-full overflow-y-auto"
        style={{
          scrollSnapType: "y mandatory",
          overscrollBehaviorY: "contain",
          transform: pullDistance || refreshing ? `translateY(${refreshing ? PULL_THRESHOLD : pullDistance}px)` : undefined,
          transition: isDragging ? undefined : "transform 0.25s ease",
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {comparisons.map((comparison) => (
          <FeedSlide
            key={comparison.id}
            comparison={comparison}
            onVote={(optionId) => handleVote(comparison.id, optionId)}
            viewerId={viewerId}
          />
        ))}
      </div>
    </div>
  );
}
