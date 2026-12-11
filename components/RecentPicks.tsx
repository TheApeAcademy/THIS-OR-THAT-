import Link from "next/link";

export interface PickRow {
  comparisonId: string;
  chosenLabel: string;
  otherLabel: string;
  /** Whether the pick is with the crowd, once there are enough votes to say. */
  side?: "majority" | "minority" | null;
}

// "Night owl *over* Morning person · MINORITY"
export function RecentPicks({ picks }: { picks: PickRow[] }) {
  if (picks.length === 0) return null;

  return (
    <div className="divide-y divide-border">
      {picks.map((pick) => (
        <Link
          key={pick.comparisonId}
          href={`/comparison/${pick.comparisonId}`}
          className="flex items-center gap-2 py-3 text-[15px]"
        >
          <span className="truncate font-semibold text-text-primary">{pick.chosenLabel}</span>
          <span className="serif-or shrink-0 text-sm">over</span>
          <span className="min-w-0 flex-1 truncate text-text-secondary">{pick.otherLabel}</span>
          {pick.side && (
            <span className={pick.side === "minority" ? "label-mono shrink-0 text-accent" : "label-mono shrink-0 text-text-muted"}>
              {pick.side}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
