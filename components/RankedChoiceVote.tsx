"use client";

import { useState, useTransition } from "react";
import { Reorder, useDragControls } from "framer-motion";
import { submitRankedVoteAction } from "@/lib/actions/rankedChoice";
import { buzz, HAPTIC } from "@/lib/haptics";

export interface RankableOption {
  id: string;
  label: string;
  imageUrl: string | null;
}

// Drag to order (or use the arrows); the whole list is the ballot.
export function RankedChoiceVote({
  comparisonId,
  options,
  onSubmitted,
}: {
  comparisonId: string;
  options: RankableOption[];
  onSubmitted: () => void;
}) {
  const [order, setOrder] = useState<RankableOption[]>(options);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    buzz(HAPTIC.tap);
    setOrder((prev) => {
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  const submit = () => {
    setError(null);
    startTransition(async () => {
      try {
        await submitRankedVoteAction(
          comparisonId,
          order.map((o) => o.id)
        );
        onSubmitted();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't submit your ranking.");
      }
    });
  };

  return (
    <div className="space-y-3">
      <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-accent">Ranked choice · drag to order</p>
      <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-2">
        {order.map((o, i) => (
          <RankRow key={o.id} option={o} label={options.find((x) => x.id === o.id)?.label ?? o.label} index={i} onMove={move} />
        ))}
      </Reorder.Group>
      <p className="text-[12px] leading-relaxed text-text-muted">
        Results use instant runoff: last place is eliminated each round until one option has a majority.
      </p>
      {error && <p className="text-sm text-danger">{error}</p>}
      <button
        onClick={submit}
        disabled={isPending}
        className="tap-scale h-12 w-full rounded-full bg-accent-fill text-[15px] font-semibold text-white disabled:opacity-50"
      >
        {isPending ? "Submitting…" : "Submit ranking"}
      </button>
    </div>
  );
}

// Only the grip starts a drag, so the page still scrolls when you swipe over a row.
function RankRow({ option, label, index, onMove }: { option: RankableOption; label: string; index: number; onMove: (i: number, d: -1 | 1) => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={option}
      dragListener={false}
      dragControls={controls}
      whileDrag={{ scale: 1.03, rotate: -1 }}
      className={`flex items-center gap-3 rounded-[14px] px-4 py-3 ${
        index === 0 ? "bg-this text-this-contrast" : "bg-surface text-text-primary"
      }`}
    >
      <span className="w-4 font-mono text-[14px] font-medium">{index + 1}</span>
      <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{label}</span>
      <span className="flex shrink-0 items-center gap-0.5 opacity-50">
        <button type="button" aria-label={`Move ${label} up`} onClick={() => onMove(index, -1)} className="px-1">
          ↑
        </button>
        <button type="button" aria-label={`Move ${label} down`} onClick={() => onMove(index, 1)} className="px-1">
          ↓
        </button>
        <span
          aria-hidden
          onPointerDown={(e) => controls.start(e)}
          className="cursor-grab touch-none select-none px-1.5 text-[16px] tracking-[-0.2em] active:cursor-grabbing"
        >
          ⋮⋮
        </span>
      </span>
    </Reorder.Item>
  );
}
