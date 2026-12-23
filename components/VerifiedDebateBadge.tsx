// A verified TOPIC: it stayed in the top 2% of heat for 3 of 4 weeks, and
// it loses the badge after 8 cold weeks (see 0107_topic_heat.sql).
export function VerifiedDebateBadge({ className = "", since }: { className?: string; since?: string | null }) {
  const sinceLabel = since
    ? new Date(since).toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" })
    : null;
  return (
    <span
      title="Verified topic - it's stayed hot for weeks"
      className={`tag-pill inline-flex items-center gap-1 !text-accent ${className}`}
      style={{ borderColor: "color-mix(in srgb, var(--accent) 40%, transparent)" }}
    >
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-1 2.8 1 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9L3.2 15.8l1-2.8-1-2.8 2.5-1.7.9-2.9 3 .2L12 2z"
          fill="currentColor"
        />
        <path d="M8.5 12.2l2.3 2.3 4.7-4.7" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Verified{sinceLabel ? ` · since ${sinceLabel}` : ""}
    </span>
  );
}

export function TrendingBadge({ className = "" }: { className?: string }) {
  return (
    <span
      title="One of the hottest debates right now"
      className={`tag-pill inline-flex items-center gap-1 ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden /> Trending
    </span>
  );
}

export function AngleChip({ angle, className = "" }: { angle: string; className?: string }) {
  return (
    <span
      className={`tag-pill inline-flex items-center ${className}`}
    >
      Angle · {angle}
    </span>
  );
}
