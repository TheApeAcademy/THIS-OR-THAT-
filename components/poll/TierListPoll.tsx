"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { clsx } from "clsx";
import type { FeedOptionData } from "@/lib/feedComparisons";
import { TIER_DEFAULT, type TypeMeta } from "@/lib/debateType";
import { getTierResultsAction, submitTierListAction, type TierResult } from "@/lib/actions/tierList";
import { buzz } from "@/lib/haptics";

const TIER_COLORS = ["#ff5a6e", "#ff9f43", "#ffd43b", "#69db7c", "#4dabf7", "#b197fc"];

// Tier list (Debate Types, section 03). On a phone items come one at a time
// and you tap a tier; once every item is placed the list is submitted and
// the crowd tier list replaces it, with where you differ.
export function TierListPoll({
  comparisonId,
  options,
  hasVoted,
  onVote,
  typeMeta,
  locked,
}: {
  comparisonId?: string;
  options: FeedOptionData[];
  hasVoted: boolean;
  onVote: (optionId: string) => void;
  typeMeta?: TypeMeta;
  locked?: boolean;
}) {
  const tiers = typeMeta?.tiers?.length ? typeMeta.tiers : TIER_DEFAULT;
  const [placed, setPlaced] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<TierResult[] | null>(null);

  const next = options.find((o) => placed[o.id] === undefined);
  const done = options.length - (next ? options.filter((o) => placed[o.id] === undefined).length : 0);

  useEffect(() => {
    if (!hasVoted || !comparisonId) return;
    let cancelled = false;
    getTierResultsAction(comparisonId).then((r) => !cancelled && setResults(r));
    return () => {
      cancelled = true;
    };
  }, [hasVoted, comparisonId]);

  const place = async (tier: number) => {
    if (!next || submitting || locked) return;
    buzz(10);
    const nextPlaced = { ...placed, [next.id]: tier };
    setPlaced(nextPlaced);
    if (Object.keys(nextPlaced).length < options.length || !comparisonId) return;
    setSubmitting(true);
    const ids = options.map((o) => o.id);
    const res = await submitTierListAction(comparisonId, ids, ids.map((id) => nextPlaced[id]));
    setSubmitting(false);
    if (res.error || !res.topOptionId) {
      setError(res.error ?? "Couldn't save your list.");
      return;
    }
    onVote(res.topOptionId);
  };

  const label = (id: string) => options.find((o) => o.id === id);

  if (hasVoted) {
    if (!results) {
      return <div className="h-[260px] animate-pulse rounded-[28px] bg-surface-2" aria-label="Loading the crowd tier list" />;
    }
    const crowdTier = (r: TierResult) => (r.avgTier === null ? null : Math.min(tiers.length - 1, Math.round(r.avgTier)));
    const lists = Math.max(0, ...results.map((r) => r.lists));
    const diffs = results
      .filter((r) => r.myTier !== null && crowdTier(r) !== null && r.myTier !== crowdTier(r))
      .sort((a, b) => Math.abs((b.myTier ?? 0) - (b.avgTier ?? 0)) - Math.abs((a.myTier ?? 0) - (a.avgTier ?? 0)))
      .slice(0, 3);
    return (
      <div className="rounded-[28px] bg-surface-2 p-3">
        <p className="mb-2 px-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-text-muted">
          Crowd tier list · {lists.toLocaleString()} {lists === 1 ? "list" : "lists"} combined
        </p>
        <div className="space-y-1">
          {tiers.map((t, ti) => {
            const items = results.filter((r) => crowdTier(r) === ti).sort((a, b) => (a.avgTier ?? 0) - (b.avgTier ?? 0));
            return (
              <TierRow key={t} name={t} color={TIER_COLORS[ti]}>
                {items.map((r) => (
                  <Chip key={r.optionId} option={label(r.optionId)} mine={r.myTier === ti} />
                ))}
              </TierRow>
            );
          })}
        </div>
        {diffs.length > 0 && (
          <div className="mt-3 rounded-[18px] bg-surface-raised px-3 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-text-muted">You vs the crowd</p>
            {diffs.map((r) => (
              <p key={r.optionId} className="mt-1 flex items-center justify-between gap-2 text-[13px]">
                <span className="truncate font-semibold text-text-primary">{label(r.optionId)?.label}</span>
                <span className="shrink-0 font-mono text-[12px] text-text-secondary">
                  YOU <b style={{ color: TIER_COLORS[r.myTier ?? 0] }}>{tiers[r.myTier ?? 0]}</b> · CROWD{" "}
                  <b style={{ color: TIER_COLORS[crowdTier(r) ?? 0] }}>{tiers[crowdTier(r) ?? 0]}</b>
                </span>
              </p>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-[28px] bg-surface-2 p-3">
      <div className="flex items-center justify-between px-1">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-text-muted">Tier list · tap a tier</p>
        <p className="flex items-center gap-3 font-mono text-[11px] text-text-secondary">
          {Object.keys(placed).length > 0 && !submitting && (
            <button
              type="button"
              onClick={() => {
                const last = [...options].reverse().find((o) => placed[o.id] !== undefined);
                if (!last) return;
                setError(null);
                setPlaced((prev) => {
                  const nextPlaced = { ...prev };
                  delete nextPlaced[last.id];
                  return nextPlaced;
                });
              }}
              className="tap-scale font-sans text-[12px] font-semibold text-accent"
            >
              Undo
            </button>
          )}
          {Math.min(done + 1, options.length)} / {options.length}
        </p>
      </div>

      <AnimatePresence mode="popLayout">
        {next && (
          <motion.div
            key={next.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="mt-2 flex items-center gap-3 rounded-[20px] bg-surface-raised p-2.5"
          >
            {next.imageUrl ? (
              <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[14px]">
                <Image src={next.imageUrl} alt="" fill sizes="56px" className="object-cover" />
              </span>
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] bg-surface-2 text-[22px] font-semibold text-text-primary">
                {next.label.slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="min-w-0">
              <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-text-muted">Next up</span>
              <span className="block truncate text-[20px] font-semibold tracking-[-0.02em] text-text-primary">{next.label}</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-2 space-y-1">
        {tiers.map((t, ti) => (
          <button
            key={t}
            type="button"
            disabled={!next || submitting || locked}
            onClick={() => place(ti)}
            className="tap-scale block w-full text-left disabled:cursor-default"
            aria-label={next ? `Put ${next.label} in ${t}` : t}
          >
            <TierRow name={t} color={TIER_COLORS[ti]}>
              {options
                .filter((o) => placed[o.id] === ti)
                .map((o) => (
                  <Chip key={o.id} option={o} />
                ))}
            </TierRow>
          </button>
        ))}
      </div>
      {submitting && <p className="mt-2 text-center text-[12px] text-text-secondary">Combining with the crowd…</p>}
      {error && <p className="mt-2 text-center text-[12px] text-danger">{error}</p>}
    </div>
  );
}

function TierRow({ name, color, children }: { name: string; color: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[40px] items-stretch overflow-hidden rounded-[12px] bg-surface-raised">
      <span
        className="flex w-12 shrink-0 items-center justify-center px-1 text-center text-[13px] font-bold leading-tight text-black/80"
        style={{ background: color }}
      >
        {name}
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1 px-2 py-1.5">{children}</span>
    </div>
  );
}

function Chip({ option, mine = false }: { option?: FeedOptionData; mine?: boolean }) {
  if (!option) return null;
  return (
    <span
      className={clsx(
        "inline-flex max-w-[140px] items-center gap-1 truncate rounded-full px-2 py-0.5 text-[12px] font-semibold",
        mine ? "bg-accent-fill text-white" : "bg-surface-2 text-text-primary"
      )}
    >
      {option.imageUrl && (
        <span className="relative h-4 w-4 shrink-0 overflow-hidden rounded-full">
          <Image src={option.imageUrl} alt="" fill sizes="16px" className="object-cover" />
        </span>
      )}
      <span className="truncate">{option.label}</span>
    </span>
  );
}
