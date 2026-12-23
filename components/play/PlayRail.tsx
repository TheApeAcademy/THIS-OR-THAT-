"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import { FlameIcon } from "@/components/ui/icons";

const box = "rounded-[20px] border border-border bg-surface p-4";

export interface PlayRailLeader {
  userId: string;
  username: string;
  avatarUrl: string | null;
  correct: number;
  total: number;
}

export interface PlayRailProps {
  viewerId: string | null;
  score: { correct: number; total: number };
  dayStreak: number;
  rank: number | null;
  leaders: PlayRailLeader[];
  subjects: { slug: string; label: string; count: number }[];
  /** Ranks page: the rail explains points instead of listing the board again. */
  variant?: "play" | "ranks";
}

function Head({ title, right, href }: { title: string; right?: string; href?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between">
      <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-text-primary">{title}</h2>
      {right &&
        (href ? (
          <Link href={href} className="text-[13px] font-semibold text-accent hover:underline">
            {right}
          </Link>
        ) : (
          <span className="label-mono text-text-muted">{right}</span>
        ))}
    </div>
  );
}

export function ScoreRing({ pct, label, size = 96 }: { pct: number; label: string; size?: number }) {
  return (
    <div
      className="relative shrink-0 rounded-full"
      style={{ width: size, height: size, background: `conic-gradient(var(--accent) ${pct * 3.6}deg, var(--surface-raised) 0)` }}
    >
      <div className="absolute inset-[9px] flex flex-col items-center justify-center rounded-full bg-surface">
        <b className="text-[22px] font-semibold leading-none tracking-[-0.03em] text-text-primary">{pct}%</b>
        <span className="mt-1 font-mono text-[11px] tracking-[0.1em] text-text-muted">{label}</span>
      </div>
    </div>
  );
}

function YourGame({ score, rank, dayStreak }: { score: PlayRailProps["score"]; rank: number | null; dayStreak: number }) {
  const [live, setLive] = useState({ ...score, streak: 0 });
  useEffect(() => {
    const on = (e: Event) => setLive((e as CustomEvent<{ correct: number; total: number; streak: number }>).detail);
    window.addEventListener("play:score", on);
    return () => window.removeEventListener("play:score", on);
  }, []);
  const pct = live.total > 0 ? Math.round((live.correct / live.total) * 100) : 0;
  return (
    <section className={box}>
      <Head title="Your game" />
      <div className="flex items-center gap-4">
        <ScoreRing pct={pct} label="ACCURACY" />
        <div className="flex flex-col gap-1.5 text-[13.5px]">
          <span className="text-text-primary">
            <b>{live.correct}</b> <span className="text-text-secondary">of {live.total} right</span>
          </span>
          {live.streak > 1 ? (
            <span className="flex items-center gap-1 text-[#f2a23a]">
              <FlameIcon size={13} /> <b>{live.streak}</b> in a row
            </span>
          ) : (
            dayStreak > 0 && (
              <span className="flex items-center gap-1 text-[#f2a23a]">
                <FlameIcon size={13} /> <b>{dayStreak}</b> day streak
              </span>
            )
          )}
          <span>
            {rank ? <b className="text-accent">#{rank.toLocaleString("en")}</b> : <b className="text-text-muted">–</b>}{" "}
            <span className="text-text-secondary">in Trivia</span>
          </span>
        </div>
      </div>
    </section>
  );
}

export function DuoRailCard() {
  return (
    <Link href="/duo" className="tap-scale flex items-center gap-3 rounded-[20px] p-4 text-white" style={{ background: "linear-gradient(130deg,#ff5c8a,#8b6cff)" }}>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold tracking-[-0.02em]">♥ Duo test</span>
        <span className="block text-[12.5px] opacity-90">How in sync are you with your person?</span>
      </span>
      <span aria-hidden className="text-[22px]">
        →
      </span>
    </Link>
  );
}

export function PlayRail({ viewerId, score, dayStreak, rank, leaders, subjects, variant = "play" }: PlayRailProps) {
  const left = subjects.reduce((s, x) => s + x.count, 0);
  return (
    <div className="flex flex-col gap-3 py-4">
      <YourGame score={score} rank={rank} dayStreak={dayStreak} />
      {variant === "ranks" ? (
        <section className={box}>
          <Head title="How ranks work" />
          <p className="text-[13px] leading-relaxed text-text-secondary">
            Every right answer in Trivia counts. The board ranks players by right answers, so keep playing to climb. Pick a subject to see who knows it best.
          </p>
        </section>
      ) : null}
      <DuoRailCard />
      {variant === "play" && leaders.length > 0 && (
        <section className={box}>
          <Head title="Top players" right="See all" href="/play?mode=leaderboard" />
          {leaders.map((l, i) => {
            const me = l.userId === viewerId;
            return (
              <div key={l.userId} className={clsx("flex items-center gap-2.5 rounded-xl py-1.5", me && "-mx-2 bg-surface-raised px-2")}>
                <span className={clsx("w-4 font-mono text-[12px]", i < 3 ? "text-[#f2a23a]" : "text-text-muted")}>{i + 1}</span>
                <Avatar src={l.avatarUrl} name={l.username} size={26} />
                <span className={clsx("min-w-0 flex-1 truncate text-[13.5px] text-text-primary", me ? "font-bold" : "font-medium")}>@{l.username}</span>
                <span className="font-mono text-[12px] text-text-secondary">{l.correct.toLocaleString("en")}</span>
              </div>
            );
          })}
        </section>
      )}
      {variant === "play" && subjects.length > 0 && (
        <section className={box}>
          <Head title="Subjects" right={`${left.toLocaleString("en")} QUESTIONS`} />
          {subjects.map((s) => (
            <Link
              key={s.slug}
              href={`/play?mode=trivia&subject=${s.slug}`}
              className="flex justify-between border-t border-border py-2 text-[13.5px] text-text-primary first-of-type:border-t-0 hover:text-accent"
            >
              <span>{s.label}</span>
              <span className="font-mono text-[12px] text-text-muted">{s.count.toLocaleString("en")}</span>
            </Link>
          ))}
        </section>
      )}
      <p className="px-1 text-[12px] leading-relaxed text-text-muted">
        <Link href="/terms" className="hover:underline">Terms</Link> · <Link href="/privacy" className="hover:underline">Privacy</Link> ·{" "}
        <Link href="/guidelines" className="hover:underline">Guidelines</Link>
      </p>
    </div>
  );
}
