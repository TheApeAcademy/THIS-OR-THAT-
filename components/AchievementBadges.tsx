// Earned badges + reputation, shown on your own profile. Locked ones stay
// visible (greyed) so people can see what's left to unlock.

const BADGES: { type: string; emoji: string; label: string; how: string }[] = [
  { type: "first_vote", emoji: "🗳️", label: "First Vote", how: "Vote on any debate" },
  { type: "first_comment", emoji: "💬", label: "First Word", how: "Comment on a debate" },
  { type: "first_take", emoji: "🎤", label: "First Take", how: "Be first to comment on a debate" },
  { type: "first_comparison", emoji: "✍️", label: "Starter", how: "Post your own debate" },
  { type: "streak_3", emoji: "🔥", label: "On Fire", how: "3-day streak" },
  { type: "streak_7", emoji: "⚡", label: "Unstoppable", how: "7-day streak" },
  { type: "trivia_master", emoji: "🧠", label: "Trivia Master", how: "Ace the Play trivia" },
];

export function AchievementBadges({ earned, reputation }: { earned: string[]; reputation: number }) {
  const have = new Set(earned);
  return (
    <section className="rounded-[20px] bg-surface-raised p-4">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="label-mono text-text-muted">Badges</h2>
        <span className="text-xs text-text-secondary">
          <span className="font-semibold text-accent">{reputation}</span> rep · {have.size}/{BADGES.length}
        </span>
      </div>
      <ul tabIndex={0} aria-label="Badges" className="flex gap-2 overflow-x-auto pb-1">
        {BADGES.map((b) => {
          const got = have.has(b.type);
          return (
            <li
              key={b.type}
              title={got ? b.label : `Locked - ${b.how}`}
              className={
                "flex w-20 shrink-0 flex-col items-center gap-1 rounded-xl p-2 text-center " +
                (got ? "bg-accent/10" : "bg-surface grayscale")
              }
            >
              <span className={got ? "text-2xl" : "text-2xl opacity-60"} aria-hidden>
                {b.emoji}
              </span>
              <span className="text-[11px] font-semibold leading-tight text-text-primary">{b.label}</span>
              {!got && <span className="text-[11px] leading-tight text-text-secondary">{b.how}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
