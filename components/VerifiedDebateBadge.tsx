// Earned automatically once a debate crosses 250 votes + 10 comments
// (see 0098_auto_verify_popular.sql).
export function VerifiedDebateBadge({ className = "" }: { className?: string }) {
  return (
    <span
      title="Verified debate - this one blew up"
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
      Verified debate
    </span>
  );
}
