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
  dna: { label: string; pct: number }[];
  ending: { id: string; prompt: string; left: string; image: string | null }[];
  week: { votes: number; streak: number; trivia: number | null } | null;
}

const DNA_BAR = ["bg-accent", "bg-text-primary", "bg-chart-3"];

export function RightRailView({ signedIn, viewerId, trend, bracket, people, dna, ending, week }: RightRailProps) {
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

      {signedIn && dna.length > 0 && (
        <section className={box}>
          <Head title="Your DNA" href="/profile" link="Full card" />
          {dna.map((r, i) => (
            <div key={r.label} className="py-1.5">
              <div className="flex justify-between text-[14px] text-text-primary">
                <span>{r.label}</span>
                <span className="font-mono text-[13px] text-text-secondary">{r.pct}%</span>
              </div>
              <span className="mt-1.5 block h-1 rounded-full bg-surface-2">
                <span className={`block h-1 rounded-full ${DNA_BAR[i]}`} style={{ width: `${Math.max(r.pct, 4)}%` }} />
              </span>
            </div>
          ))}
        </section>
      )}

      {ending.length > 0 && (
        <section className={box}>
          <Head title="Ending soon" />
          {ending.map((c) => (
            <Link key={c.id} href={`/comparison/${c.id}`} className="group flex items-center gap-3 py-2">
              {c.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.image} alt="" className="h-11 w-11 shrink-0 rounded-[10px] object-cover" />
              ) : (
                <span className="h-11 w-11 shrink-0 rounded-[10px] bg-accent-soft" />
              )}
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold text-text-primary group-hover:underline">{c.prompt}</span>
                <span className={`${kicker} block text-success-text`}>Ends in {c.left}</span>
              </span>
            </Link>
          ))}
        </section>
      )}

      {week && (
        <section className={box}>
          <Head title="This week" />
          <div className="flex gap-2">
            {[
              { k: "Votes", v: week.votes.toLocaleString("en"), c: "text-text-primary" },
              { k: "Streak", v: String(week.streak), c: "text-success-text" },
              { k: "Trivia", v: week.trivia ? `#${week.trivia.toLocaleString("en")}` : "–", c: "text-accent" },
            ].map((t) => (
              <div key={t.k} className="flex-1 rounded-[14px] bg-surface-raised p-3">
                <p className={`text-[22px] font-semibold tracking-[-0.02em] ${t.c}`}>{t.v}</p>
                <p className={`${kicker} mt-1 text-text-muted`}>{t.k}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {ending.length === 0 && trend.length > 0 && (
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
