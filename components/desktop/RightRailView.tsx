import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { CardFollowButton } from "@/components/CardFollowButton";

const box = "rounded-[20px] border border-border bg-surface p-4";
const kicker = "font-mono text-[11px] uppercase tracking-[0.1em]";

function Head({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between">
      <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-text-primary">{title}</h2>
      {href && link && (
        <Link href={href} className="text-[13px] font-semibold text-accent hover:underline">
          {link}
        </Link>
      )}
    </div>
  );
}

export const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

export interface RightRailProps {
  signedIn: boolean;
  viewerId: string | null;
  stats: { streak: number; points: number; rank: number | null } | null;
  trend: { id: string; prompt: string; heat: number; votes: number }[];
  bracket: { id: string; matchId: string; revealed: boolean; line: string; sides: { seed: number | null; label: string; votes: number }[] } | null;
  people: { id: string; username: string; avatarUrl: string | null; line: string }[];
}

export function RightRailView({ signedIn, viewerId, stats, trend, bracket, people }: RightRailProps) {
  const total = bracket?.revealed ? bracket.sides.reduce((s, o) => s + o.votes, 0) : 0;
  return (
    <div className="flex flex-col gap-3 py-4">
      <Link
        href="/search"
        className="flex h-11 items-center gap-2.5 rounded-full border border-border bg-surface px-4 text-[15px] text-text-muted transition-colors hover:border-border-strong"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
        Search debates, people, tags
      </Link>

      {signedIn && stats && (
        <section className={box}>
          <Head title="Your week" href="/predictions" link="Predictions ›" />
          <div className="flex gap-2">
            {[
              { k: "Streak", v: String(stats.streak) },
              { k: "Points", v: stats.points.toLocaleString() },
              { k: "Rank", v: stats.rank ? `#${stats.rank.toLocaleString()}` : "–" },
            ].map((t) => (
              <div key={t.k} className="flex-1 rounded-[14px] bg-surface-raised p-3">
                <p className={`${kicker} text-[10px] text-text-muted`}>{t.k}</p>
                <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-text-primary">{t.v}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {trend.length > 0 && (
        <section className={box}>
          <Head title="Trending now" href="/discover" link="See all" />
          {trend.map((t, i) => {
            const heat = t.heat;
            return (
              <Link key={t.id} href={`/comparison/${t.id}`} className="group block border-t border-border py-2.5 first-of-type:border-t-0">
                <span className="flex gap-2.5">
                  <span className="w-3.5 font-mono text-[12px] text-text-muted">{i + 1}</span>
                  <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-text-primary group-hover:underline">{t.prompt}</span>
                </span>
                <span className="mt-1.5 flex items-center gap-2 pl-6">
                  <span className="h-1 flex-1 rounded-full bg-surface-raised">
                    <span className={`block h-1 rounded-full ${heat > 80 ? "bg-danger" : "bg-accent"}`} style={{ width: `${Math.max(heat, 6)}%` }} />
                  </span>
                  <span className="font-mono text-[11px] text-text-muted">{compact(t.votes)} {t.votes === 1 ? "vote" : "votes"}</span>
                </span>
              </Link>
            );
          })}
        </section>
      )}

      {people.length > 0 && (
        <section className={box}>
          <Head title="Who to follow" />
          {people.map((p) => (
            <div key={p.id} className="flex items-center gap-2.5 py-2">
              <Avatar src={p.avatarUrl} name={p.username} size={34} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-text-primary">@{p.username}</span>
                <span className="block truncate text-[12px] text-text-muted">{p.line}</span>
              </span>
              <CardFollowButton profileUserId={p.id} viewerId={viewerId} initialFollowing={false} />
            </div>
          ))}
        </section>
      )}

      {bracket && (
        <section className={box}>
          <Head title="Live bracket" href={`/bracket/${bracket.id}`} link="Full bracket ›" />
          <p className={`${kicker} mb-2 truncate text-text-secondary`}>{bracket.line}</p>
          <Link href={`/comparison/${bracket.matchId}`} className="block">
            {bracket.sides.map((o) => {
              const pct = total ? Math.round((o.votes / total) * 100) : 0;
              const lead = total > 0 && o.votes * 2 >= total;
              return (
                <span key={o.label} className="relative mt-1.5 flex h-[38px] items-center overflow-hidden rounded-[10px] bg-surface-raised">
                  <span className={`absolute inset-y-0 left-0 ${lead ? "bg-accent/30" : "bg-text-primary/10"}`} style={{ width: `${pct}%` }} />
                  <span className="relative w-[30px] text-center font-mono text-[11px] text-text-muted">{o.seed ?? ""}</span>
                  <span className={`relative min-w-0 flex-1 truncate text-[14px] ${lead ? "font-semibold" : ""} text-text-primary`}>{o.label}</span>
                  <span className="relative pr-2.5 font-mono text-[12px] text-text-secondary">{total ? `${pct}%` : "Vote"}</span>
                </span>
              );
            })}
          </Link>
        </section>
      )}

      <p className="px-1 text-[12px] leading-relaxed text-text-muted">
        <Link href="/terms" className="hover:underline">Terms</Link> · <Link href="/privacy" className="hover:underline">Privacy</Link> ·{" "}
        <Link href="/guidelines" className="hover:underline">Guidelines</Link>
        <br />© 2026 This or That
      </p>
    </div>
  );
}
