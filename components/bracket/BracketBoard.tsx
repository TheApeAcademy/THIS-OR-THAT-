"use client";

import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import type { BracketMatch, BracketView } from "@/lib/actions/brackets";
import { formatTimeLeft } from "@/lib/countdown";

const kicker = "font-mono text-[11px] uppercase tracking-[0.12em]";

// Full bracket (Debate Types, section 04): rounds as tabs, each matchup with
// its split, upsets called out, and the champion crowned at the top.
export function BracketBoard({ bracket }: { bracket: BracketView }) {
  const rounds = Array.from(new Set(bracket.matches.map((m) => m.round))).sort((a, b) => a - b);
  const [round, setRound] = useState(bracket.status === "done" ? rounds[rounds.length - 1] : bracket.currentRound);
  const [copied, setCopied] = useState(false);
  const champion = bracket.championSeed ? bracket.contenders.find((c) => c.seed === bracket.championSeed) : null;
  const final = bracket.matches.find((m) => m.round === rounds[rounds.length - 1] && m.settled && bracket.status === "done");
  const pickedChampion = !!(final && champion && final.sides.find((s) => s.optionId === final.myOptionId)?.seed === champion.seed);
  const inRound = bracket.matches.filter((m) => m.round === round);
  const totalRounds = Math.log2(bracket.size);
  const live = bracket.matches.filter((m) => !m.settled);
  const endsIn = live[0]?.expiresAt ? formatTimeLeft(live[0].expiresAt) : null;

  const share = async () => {
    const url = `${window.location.origin}/bracket/${bracket.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: bracket.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* dismissed */
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 pb-12 pt-4">
      <p className={`${kicker} text-accent`}>
        Bracket · {bracket.size} contenders · {bracket.status === "done" ? "Finished" : `Round ${bracket.currentRound} of ${totalRounds}`}
      </p>
      <h1 className="mt-1 text-[30px] font-semibold leading-[1.05] tracking-[-0.03em] text-text-primary">{bracket.title}</h1>
      {bracket.status === "live" && (
        <p className="mt-2 text-[14px] text-text-secondary">
          The crowd votes every matchup. Winners move on{endsIn ? `; this round ends in ${endsIn.replace(/ left$/, "")}` : ""}.
        </p>
      )}

      {champion && (
        <div className="relative mt-5 overflow-hidden rounded-[24px] bg-surface-raised">
          {champion.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={champion.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
          )}
          <div className="relative px-5 py-6">
            <p className={`${kicker} text-accent`}>👑 Champion</p>
            <p className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.03em] text-text-primary">{champion.label}</p>
            <p className="mt-1 text-[13px] text-text-secondary">
              Seed {champion.seed}
              {champion.seed > bracket.size / 2 ? " · a real underdog run" : ""}
            </p>
            {pickedChampion && (
              <span className="mt-3 inline-flex rounded-full bg-accent-fill px-3 py-1 text-[12px] font-semibold text-white">You picked the champion</span>
            )}
          </div>
        </div>
      )}

      <div className="no-scrollbar mt-5 flex gap-1.5 overflow-x-auto">
        {rounds.map((r) => {
          const name = bracket.matches.find((m) => m.round === r)?.roundName ?? `Round ${r}`;
          return (
            <button
              key={r}
              type="button"
              onClick={() => setRound(r)}
              className={clsx(
                "tap-scale shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold",
                r === round ? "bg-text-primary text-background" : "bg-surface-raised text-text-secondary"
              )}
            >
              {name}
            </button>
          );
        })}
        {Array.from({ length: totalRounds - rounds.length }, (_, i) => (
          <span key={i} className="shrink-0 rounded-full border border-dashed border-border-strong px-4 py-2 text-[13px] text-text-muted">
            {["Quarters", "Semis", "Final"].slice(-(totalRounds - rounds.length))[i]}
          </span>
        ))}
      </div>

      <div className="mt-4 space-y-2.5">
        {inRound.map((m) => (
          <MatchRow key={m.comparisonId} m={m} />
        ))}
      </div>

      <button
        type="button"
        onClick={share}
        className="tap-scale mt-6 flex h-12 w-full items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-white"
      >
        {copied ? "Link copied" : "Share the bracket"}
      </button>
    </div>
  );
}

function MatchRow({ m }: { m: BracketMatch }) {
  const total = m.sides.reduce((s, x) => s + x.votes, 0);
  const loser = m.winnerSeed ? m.sides.find((s) => s.seed !== m.winnerSeed) : null;
  const upset = !!(m.winnerSeed && loser && m.winnerSeed > loser.seed);
  const voted = !!m.myOptionId;
  return (
    <Link
      href={`/comparison/${m.comparisonId}`}
      className="tap-scale block rounded-[20px] bg-surface-raised p-3.5"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className={`${kicker} text-text-muted`}>Match {m.match}</span>
        {upset ? (
          <span className={`${kicker} rounded-full bg-danger/15 px-2 py-0.5 text-danger`}>Upset</span>
        ) : m.settled ? (
          <span className={`${kicker} text-text-muted`}>Final</span>
        ) : (
          <span className={`${kicker} text-accent`}>{voted ? "Voted · live" : "Vote ›"}</span>
        )}
      </div>
      {m.sides.map((s) => {
        const pct = total ? Math.round((s.votes / total) * 100) : 0;
        const won = m.winnerSeed === s.seed;
        const lost = m.settled && !won;
        const mine = m.myOptionId === s.optionId;
        const showPct = m.settled || voted;
        return (
          <div key={s.optionId} className={clsx("relative mt-1.5 flex h-11 items-center overflow-hidden rounded-[12px] bg-surface", lost && "opacity-45")}>
            {showPct && (
              <div
                className={clsx("absolute inset-y-0 left-0", won ? "bg-accent/25" : "bg-text-primary/10")}
                style={{ width: `${pct}%` }}
              />
            )}
            {s.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.imageUrl} alt="" className="relative ml-1.5 h-8 w-8 rounded-[8px] object-cover" />
            ) : null}
            <span className="relative ml-2.5 w-6 font-mono text-[11px] text-text-muted">{s.seed}</span>
            <span className={clsx("relative min-w-0 flex-1 truncate text-[15px]", won ? "font-semibold text-text-primary" : "text-text-primary")}>
              {s.label}
              {mine && <span className="ml-1.5 text-[11px] font-semibold text-accent">YOUR PICK</span>}
            </span>
            {showPct && <span className="relative mr-3 font-mono text-[13px] text-text-secondary">{pct}%</span>}
          </div>
        );
      })}
    </Link>
  );
}
