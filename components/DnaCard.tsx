import Image from "next/image";
import type { DnaRow } from "@/components/DnaBreakdown";

const SEGMENT_COLORS = ["var(--this-contrast)", "var(--accent)", "#8a8a94", "#d6d6dc"];

// Profile DNA.dc.html 1a: the white "this" card - avatar, vote count,
// the archetype with its last word in serif italic, one honest sentence,
// and a segmented bar of the top four categories.
export function DnaCard({
  username,
  photoUrl,
  totalVotes,
  archetype,
  rows,
  minorityPct,
}: {
  username: string;
  photoUrl: string | null;
  totalVotes: number;
  archetype: string | null;
  rows: DnaRow[];
  minorityPct: number | null;
}) {
  const top = rows.slice(0, 4);
  const sum = top.reduce((n, r) => n + r.pct, 0) || 1;
  const words = (archetype ?? "Still deciding").split(" ");
  const last = words.pop();
  const lead = words.join(" ");
  const strongest = rows[0]?.label;
  const softest = rows.length > 1 ? rows[rows.length - 1]?.label : null;
  const sentence = [
    minorityPct !== null ? `Sides with the minority ${minorityPct}% of the time.` : null,
    strongest ? `Strongest opinions on ${strongest.toLowerCase()}${softest ? `, softest on ${softest.toLowerCase()}` : ""}.` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="rounded-[28px] bg-this p-5 text-this-contrast">
      <div className="flex items-center justify-between">
        {photoUrl ? (
          <Image src={photoUrl} alt="" width={48} height={48} className="h-12 w-12 rounded-full object-cover" />
        ) : (
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-this-contrast text-lg font-semibold text-this">
            {username.charAt(0).toUpperCase()}
          </span>
        )}
        <span className="label-mono opacity-60">{totalVotes.toLocaleString("en")} {totalVotes === 1 ? "vote" : "votes"}</span>
      </div>

      <p className="mt-6 text-[40px] font-semibold leading-[0.98] tracking-[-0.04em]">
        {lead && <span className="block">{lead}</span>}
        <span className="block font-normal" style={{ fontFamily: "var(--font-serif)", fontStyle: "italic" }}>
          {last}
        </span>
      </p>
      <p className="mt-4 text-sm leading-relaxed opacity-70">
        {sentence || "Vote on a few polls and your Preference DNA starts to take shape."}
      </p>

      {top.length > 0 && (
        <div className="mt-5">
          <div className="flex h-2 gap-1">
            {top.map((r, i) => (
              <span
                key={r.slug}
                className="rounded-full"
                style={{ flex: r.pct / sum, background: SEGMENT_COLORS[i], minWidth: 8 }}
              />
            ))}
          </div>
          <div className="mt-2.5 flex justify-between gap-2">
            {top.map((r) => (
              <span key={r.slug} className="label-mono truncate text-[11px] opacity-60">
                {r.label} {Math.round(r.pct)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
