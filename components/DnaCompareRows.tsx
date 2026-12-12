export interface DnaCompareRow {
  slug: string;
  label: string;
  emoji: string | null;
  pct_a: number;
  pct_b: number;
}

export function DnaCompareRows({
  rows,
  labelA,
  labelB,
}: {
  rows: DnaCompareRow[];
  labelA: string;
  labelB: string;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-text-secondary">No shared interests yet.</p>;
  }
  return (
    <div className="space-y-2.5">
      <div className="flex justify-end gap-3 font-mono text-[11px] uppercase tracking-[0.1em] text-text-muted">
        <span className="flex items-center gap-1"><span className="h-1.5 w-3 rounded-full bg-this" />@{labelA}</span>
        <span className="flex items-center gap-1"><span className="h-1.5 w-3 rounded-full bg-accent" />@{labelB}</span>
      </div>
      {rows.map((row) => (
        <div key={row.slug} className="grid grid-cols-[84px_1fr_1fr] items-center gap-2">
          <span className="truncate text-[13px] text-text-primary">{row.label}</span>
          <span className="h-1 overflow-hidden rounded-full bg-surface-2">
            <span className="ml-auto block h-full rounded-full bg-this" style={{ width: `${row.pct_a}%` }} />
          </span>
          <span className="h-1 overflow-hidden rounded-full bg-surface-2">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${row.pct_b}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}
