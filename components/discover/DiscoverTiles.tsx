import Link from "next/link";
import Image from "next/image";
import { PollTitle, pollTitleSize } from "@/components/poll/PollTitle";
import type { ComparisonCardData } from "@/components/ComparisonCard";
import { isExpired } from "@/lib/countdown";

// Browsable tiles for Discover: a poll is a doorway to its page here, not a
// full voting card, so a screen can hold a dozen of them.

const fmt = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
export const compact = (n: number) => fmt.format(n);

function totalOf(c: ComparisonCardData) {
  return c.options.reduce((s, o) => s + o.voteCount, 0);
}
function titleOf(c: ComparisonCardData) {
  return c.prompt || c.options.map((o) => o.label).join(" or ") + "?";
}

export function FeaturedTile({ c }: { c: ComparisonCardData }) {
  const total = totalOf(c);
  const pics = c.options.filter((o) => o.imageUrl).slice(0, 2);
  const title = titleOf(c);
  return (
    <Link
      href={`/comparison/${c.id}`}
      className="tap-scale relative flex h-[230px] flex-col justify-end overflow-hidden rounded-[24px] border border-border bg-[#141416] p-4"
    >
      {pics.length > 0 && (
        <div className="absolute inset-0 flex">
          {pics.map((o) => (
            <div key={o.id} className="relative flex-1">
              <Image src={o.imageUrl!} alt="" fill sizes="(min-width: 768px) 400px, 50vw" className="object-cover" />
            </div>
          ))}
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
      <span className="absolute left-4 top-4 rounded-full bg-accent-fill px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.1em] text-white">
        Today&apos;s featured
      </span>
      <div className="relative">
        <PollTitle text={title} size={pollTitleSize(title, 26)} className="!text-white [&_.serif-or]:!text-white/60" />
        <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-white/70">
          {total.toLocaleString("en")} {total === 1 ? "vote" : "votes"} · Tap to vote
        </p>
      </div>
    </Link>
  );
}

function splitOf(c: ComparisonCardData) {
  const total = totalOf(c);
  const a = c.options[0];
  const pa = total ? Math.round((a.voteCount / total) * 100) : 50;
  return { pa, pb: 100 - pa };
}

export function DivisiveCard({
  c,
  wide = false,
  hrefBase = "/comparison",
}: {
  c: ComparisonCardData;
  wide?: boolean;
  hrefBase?: string;
}) {
  const { pa, pb } = splitOf(c);
  // Blind voting: the split (and so who's ahead) stays hidden until you've
  // picked, or the poll has closed.
  const revealed = !!c.votedOptionId || isExpired(c.expiresAt ?? null);
  return (
    <Link
      href={`${hrefBase}/${c.id}`}
      className={`tap-scale block shrink-0 rounded-[18px] border border-border bg-surface p-4 ${wide ? "w-full" : "w-[232px]"}`}
    >
      <p className="line-clamp-2 min-h-[40px] text-[15px] font-medium leading-snug text-text-primary">{titleOf(c)}</p>
      {revealed ? (
        <>
          <div className="mt-3 flex gap-1">
            <span className="h-1 rounded-full bg-this" style={{ width: `${pa}%` }} />
            <span className="h-1 rounded-full bg-accent" style={{ width: `${pb}%` }} />
          </div>
          <p className="mt-2 font-mono text-[11px] tracking-[0.08em] text-text-muted">
            {pa} / {pb}
          </p>
        </>
      ) : (
        <>
          <div className="mt-3 h-1 rounded-full bg-text-primary/10" />
          <p className="mt-2 font-mono text-[11px] tracking-[0.08em] text-text-muted">Vote to see the split</p>
        </>
      )}
    </Link>
  );
}

export function TrendTile({ c, hrefBase = "/comparison" }: { c: ComparisonCardData; hrefBase?: string }) {
  const total = totalOf(c);
  const opts = c.options.slice(0, 2);
  return (
    <Link href={`${hrefBase}/${c.id}`} className="tap-scale block rounded-[20px] border border-border bg-surface p-3">
      <div className="flex justify-between font-mono text-[11px] uppercase tracking-[0.1em] text-text-muted">
        <span>{compact(total)} {total === 1 ? "vote" : "votes"}</span>
        {c.options.length > 2 && <span>{c.options.length} options</span>}
      </div>
      <p className="mt-1.5 line-clamp-2 min-h-[40px] text-[15px] font-semibold leading-snug tracking-[-0.01em] text-text-primary">
        {titleOf(c)}
      </p>
      <div className="mt-2.5 flex h-[76px] gap-1">
        {opts.map((o, i) => (
          <div
            key={o.id}
            className={`relative flex flex-1 items-end overflow-hidden px-2 pb-1.5 ${
              i === 0 ? "rounded-[12px_4px_4px_12px] bg-this text-this-contrast" : "rounded-[4px_12px_12px_4px] bg-accent-fill text-white"
            } ${i === 1 ? "justify-end" : ""}`}
          >
            {o.imageUrl && (
              <>
                <Image src={o.imageUrl} alt="" fill sizes="160px" className="object-cover" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              </>
            )}
            <span className={`relative truncate text-[12px] font-medium ${o.imageUrl ? "text-white" : ""}`}>{o.label}</span>
          </div>
        ))}
      </div>
    </Link>
  );
}

export function ShortcutTile({ href, title, sub }: { href: string; title: string; sub: string }) {
  return (
    <Link href={href} className="tap-scale block rounded-[16px] border border-border bg-surface px-3.5 py-3">
      <p className="text-[14px] font-semibold text-text-primary">{title}</p>
      <p className="mt-0.5 text-[12px] text-text-muted">{sub}</p>
    </Link>
  );
}
