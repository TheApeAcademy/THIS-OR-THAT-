import Link from "next/link";
import clsx from "clsx";
import type { TypeMeta } from "@/lib/debateType";
import { formatTimeLeft } from "@/lib/countdown";

// The kicker over a bracket matchup in the feed and on the detail page:
// "QUARTERS · MATCH 3 OF 4 · ENDS IN 18H" plus a way into the full bracket.
export function BracketStrip({
  meta,
  expiresAt,
  className,
}: {
  meta: TypeMeta;
  expiresAt: string | null;
  className?: string;
}) {
  if (!meta.bracketId) return null;
  const left = expiresAt ? formatTimeLeft(expiresAt) : null;
  const parts = [
    meta.roundName,
    meta.match && meta.matchesInRound && meta.matchesInRound > 1 ? `Match ${meta.match} of ${meta.matchesInRound}` : null,
    left ? `Ends in ${left.replace(/ left$/, "")}` : "Decided",
  ].filter(Boolean);
  return (
    <div className={clsx("flex items-center justify-between gap-3 rounded-[14px] bg-surface-raised px-3.5 py-2.5", className)}>
      <span className="min-w-0 truncate font-mono text-[11px] uppercase tracking-[0.12em] text-text-secondary">{parts.join(" · ")}</span>
      <Link
        href={`/bracket/${meta.bracketId}`}
        onClick={(e) => e.stopPropagation()}
        className="shrink-0 text-[13px] font-semibold text-accent"
      >
        See the full bracket ›
      </Link>
    </div>
  );
}
