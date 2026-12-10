// A verified TOPIC: it stayed in the top 2% of heat for 3 of 4 weeks, and
// it loses the badge after 8 cold weeks (see 0107_topic_heat.sql).
export function VerifiedDebateBadge({ className = "", since }: { className?: string; since?: string | null }) {
  const sinceLabel = since
    ? new Date(since).toLocaleDateString(undefined, { month: "short", year: "numeric" })
    : null;
  return (
    <span
      title="Verified topic - it's stayed hot for weeks"
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${className}`}
      style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-1 2.8 1 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9L3.2 15.8l1-2.8-1-2.8 2.5-1.7.9-2.9 3 .2L12 2z"
          fill="currentColor"
        />
        <path d="M8.5 12.2l2.3 2.3 4.7-4.7" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Verified topic{sinceLabel ? ` · since ${sinceLabel}` : ""}
    </span>
  );
}

export function TrendingBadge({ className = "" }: { className?: string }) {
  return (
    <span
      title="One of the hottest debates right now"
      className={`inline-flex items-center gap-1 rounded-full bg-orange-500/15 px-2.5 py-1 text-xs font-bold text-orange-500 ${className}`}
    >
      🔥 Trending
    </span>
  );
}

export function AngleChip({ angle, className = "" }: { angle: string; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border border-border px-2.5 py-1 text-xs font-semibold text-text-secondary ${className}`}
    >
      Angle: {angle}
    </span>
  );
}
