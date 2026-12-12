"use client";

import { clsx } from "clsx";
import { motion } from "framer-motion";
import type { FeedOptionData } from "@/lib/feedComparisons";
import { SCALE_DEFAULT, scaleAverage, scaleVerdict, type TypeMeta } from "@/lib/debateType";

// Agree scale (Debate Types, section 02): five points with creator-named
// ends. Before voting it's a row to tap; after, the spread is the answer,
// with an auto verdict (Divisive, Lukewarm, Settled, Leaning).
export function ScalePoll({
  options,
  hasVoted,
  votedOptionId,
  onVote,
  locked,
  typeMeta,
  height,
}: {
  options: FeedOptionData[];
  hasVoted: boolean;
  votedOptionId: string | null;
  onVote: (optionId: string) => void;
  locked?: boolean;
  typeMeta?: TypeMeta;
  height?: string;
}) {
  const ends = { left: typeMeta?.left ?? SCALE_DEFAULT.left, right: typeMeta?.right ?? SCALE_DEFAULT.right };
  const counts = options.map((o) => o.voteCount);
  const total = counts.reduce((a, b) => a + b, 0);
  const pct = (c: number) => (total ? Math.round((c / total) * 100) : 0);
  const max = Math.max(1, ...counts);
  const verdict = hasVoted ? scaleVerdict(counts, ends) : null;
  const avg = hasVoted ? scaleAverage(counts) : null;
  const mineIndex = options.findIndex((o) => o.id === votedOptionId);

  return (
    <div
      className="flex flex-col justify-center rounded-[28px] bg-surface-2 px-4 py-5"
      style={{ minHeight: height ? `min(${height}, 300px)` : 260 }}
    >
      {!hasVoted ? (
        <>
          <div className="flex items-center justify-between gap-2" role="radiogroup" aria-label={`${ends.left} to ${ends.right}`}>
            {options.map((o, i) => {
              const size = [58, 50, 44, 50, 58][i];
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={votedOptionId === o.id}
                  aria-label={`${i + 1} of 5${i === 0 ? ` · ${ends.left}` : i === 4 ? ` · ${ends.right}` : ""}`}
                  disabled={locked}
                  onClick={() => onVote(o.id)}
                  className={clsx(
                    "tap-scale flex shrink-0 items-center justify-center rounded-full border-2 font-mono text-[15px] font-medium transition-colors",
                    votedOptionId === o.id
                      ? "border-accent bg-accent-fill text-white"
                      : i === 2
                        ? "border-border-strong bg-surface-raised text-text-secondary hover:border-accent"
                        : "border-border-strong bg-surface-raised text-text-primary hover:border-accent"
                  )}
                  style={{ width: size, height: size }}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex justify-between gap-4 text-[13px] font-semibold text-text-primary">
            <span className="max-w-[45%]">{ends.left}</span>
            <span className="max-w-[45%] text-right">{ends.right}</span>
          </div>
          <p className="mt-4 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">Tap where you stand</p>
        </>
      ) : (
        <>
          {verdict && (
            <div className="mb-4 flex items-baseline gap-2.5">
              <span className="rounded-full bg-text-primary px-2.5 py-1 font-mono text-[10.5px] font-medium tracking-[0.12em] text-background">
                {verdict.label}
              </span>
              <span className="text-[13px] text-text-secondary">{verdict.line}</span>
            </div>
          )}
          <div className="flex h-[120px] items-end gap-2">
            {options.map((o, i) => {
              const mine = i === mineIndex;
              return (
                <div key={o.id} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                  <span className={clsx("mb-1 font-mono text-[12px]", mine ? "text-accent" : "text-text-secondary")}>{pct(o.voteCount)}%</span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(4, (o.voteCount / max) * 100)}%` }}
                    transition={{ duration: 0.7, delay: i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
                    className={clsx("w-full rounded-[10px]", mine ? "bg-accent" : "bg-border-strong")}
                    style={{ maxHeight: "calc(100% - 20px)" }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex gap-2">
            {options.map((o, i) => (
              <span key={o.id} className={clsx("flex-1 text-center font-mono text-[11px]", i === mineIndex ? "text-accent" : "text-text-muted")}>
                {i === mineIndex ? "YOU" : i + 1}
              </span>
            ))}
          </div>
          <div className="mt-2 flex justify-between gap-4 text-[12px] font-medium text-text-secondary">
            <span>{ends.left}</span>
            {avg !== null && <span className="font-mono text-text-muted">avg {avg}</span>}
            <span className="text-right">{ends.right}</span>
          </div>
        </>
      )}
    </div>
  );
}
