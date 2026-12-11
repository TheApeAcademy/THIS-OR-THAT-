"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { getUnseenRevealsAction, markRevealsSeenAction, type RevealData } from "@/lib/actions/results";
import { ShareSheet } from "@/components/ShareSheet";
import { buzz } from "@/lib/haptics";
import { formatCount } from "@/lib/formatCount";

// Full-screen "the results are in" moment, shown once per settled poll the
// viewer voted on (or created). Pick vs call: your pick is never a loss.
// Being in the 22% is a stance; only your *call* can be right or wrong.
export function ResultReveal({ initial }: { initial?: RevealData[] }) {
  const [queue, setQueue] = useState<RevealData[]>(initial ?? []);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (initial) return;
    let cancelled = false;
    // Let the page settle first; a reveal on top of a loading feed feels broken.
    const t = setTimeout(() => {
      getUnseenRevealsAction()
        .then((r) => {
          if (cancelled || !r.length) return;
          setQueue(r);
          markRevealsSeenAction(r.map((x) => x.id)).catch(() => {});
        })
        .catch(() => {});
    }, 1200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [initial]);

  const current = queue[0];
  const next = useCallback(() => {
    setShareOpen(false);
    setQueue((q) => q.slice(1));
  }, []);

  useEffect(() => {
    if (!current) return;
    buzz(current.kind === "called" || current.kind === "predicted" ? [20, 40, 30] : 18);
  }, [current]);

  const open = !!current;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && next();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, next]);

  return (
    <AnimatePresence mode="wait">
      {current && (
        <motion.div
          key={current.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[80] flex flex-col overflow-y-auto bg-[#0b0b0d] text-[#f4f4f6]"
          role="dialog"
          aria-modal="true"
          aria-label="Results"
        >
          {(current.kind === "called" || current.kind === "predicted") && <Confetti />}
          <RevealBody r={current} onShare={() => setShareOpen(true)} onClose={next} more={queue.length - 1} />
          <ShareSheet
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            comparisonId={current.comparisonId}
            heading={current.heading}
            initialReposted={false}
            initialRepostCount={0}
            loggedIn
            onRequireLogin={() => {}}
            pickOptionId={current.kind === "creator" ? null : current.myOptionId}
            mood={current.kind === "called" || current.kind === "predicted" ? "called" : current.kind === "minority" ? "team" : null}
            caption={shareCaption(current)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function shareCaption(r: RevealData): string {
  if (r.kind === "predicted") return `Called it before it happened ✅ ${r.heading}\nCall the next one 👇`;
  if (r.kind === "called") return `Called it ✅ ${r.heading}\nThink you can call the next one? 👇`;
  if (r.kind === "minority") return `Team ${r.myPct}% and proud. ${r.heading}\nWhich side are you on? 👇`;
  return `${r.heading}\nThe results are in 👇`;
}

function copy(r: RevealData): { kicker: string; title: string; sub: string } {
  const w = r.winnerLabel ?? "The crowd";
  switch (r.kind) {
    case "called":
      return {
        kicker: "Called it ✅",
        title: "You called it",
        sub: `${w} took it with ${r.winnerPct ?? 0}%.${r.streak && r.streak > 1 ? ` That's ${r.streak} right in a row.` : ""}`,
      };
    case "missed":
      return {
        kicker: "Results are in",
        title: `${w} took it`,
        sub: `You called ${r.calledLabel ?? "the other side"}. Your pick still stands.`,
      };
    case "minority":
      return {
        kicker: "Results are in",
        title: `You rode with the ${r.myPct ?? 0}%`,
        sub: `${w} took the crowd. You held your ground with ${r.myLabel ?? "your pick"}.`,
      };
    case "majority":
      return {
        kicker: "Results are in",
        title: `You're with the ${r.myPct ?? 0}%`,
        sub: `${r.myLabel ?? w} took it. The crowd agrees with you.`,
      };
    case "tie":
      return { kicker: "Results are in", title: "Dead heat 🤝", sub: "Nobody could split it. Read how both sides argued it." };
    case "predicted":
      return {
        kicker: `Called it ✅ +${r.points ?? 100} pts`,
        title: "You saw it coming",
        sub: `${w} happened.${(r.winnerPct ?? 100) < 30 ? ` Only ${r.winnerPct}% called it.` : ""}${r.streak && r.streak > 1 ? ` ${r.streak} right in a row.` : ""}`,
      };
    case "mispredicted":
      return { kicker: "Prediction settled", title: `${w} happened`, sub: `You went with ${r.myLabel ?? "the other side"}. Streak resets. Call the next one.` };
    case "void":
      return { kicker: "Prediction voided", title: "It didn't happen", sub: "Nobody wins or loses points on this one." };
    case "creator":
      return {
        kicker: "Your debate is settled",
        title: r.winnerLabel ? `${w} wins` : "It's a tie",
        sub: `${formatCount(r.totalVotes)} people picked a side.`,
      };
  }
}

function RevealBody({ r, onShare, onClose, more }: { r: RevealData; onShare: () => void; onClose: () => void; more: number }) {
  const c = copy(r);
  const winnerPct = r.winnerPct ?? 0;
  const winnerId = r.options.find((o) => o.label === r.winnerLabel)?.id;
  const shareLabel = r.kind === "called" || r.kind === "predicted" ? "Share my win" : r.kind === "minority" ? "Rep my side" : "Share the result";

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[460px] flex-col px-6 pb-[max(env(safe-area-inset-bottom),24px)] pt-[max(env(safe-area-inset-top),20px)]">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#9a9aa6]">
          {formatCount(r.totalVotes)} {r.totalVotes === 1 ? "vote" : "votes"} · final
        </span>
        <button type="button" onClick={onClose} aria-label="Close" className="tap-scale -mr-2 p-2 text-[#9a9aa6]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className={`mt-8 font-mono text-[12px] font-medium uppercase tracking-[0.16em] ${r.kind === "called" || r.kind === "predicted" ? "text-[#34d399]" : "text-[#2f7bff]"}`}
      >
        {c.kicker}
      </motion.p>
      <motion.h2
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 0.18, type: "spring", stiffness: 300, damping: 26 }}
        className="mt-2 text-[40px] font-semibold leading-[1.02] tracking-[-0.02em]"
      >
        {c.title}
      </motion.h2>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-3 text-[15px] leading-snug text-[#c9c9d1]">
        {c.sub}
      </motion.p>

      <p className="mt-7 line-clamp-2 text-[14px] font-medium text-[#9a9aa6]">{r.heading}</p>
      <div className="mt-3 space-y-2.5">
        {r.options.map((o, i) => {
          const mine = o.id === r.myOptionId && r.kind !== "creator";
          const won = o.id === winnerId;
          return (
            <div key={o.id} className={`relative h-[54px] overflow-hidden rounded-[16px] ${mine ? "ring-2 ring-[#2f7bff]" : ""} bg-[#1a1a1f]`}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${o.pct}%` }}
                transition={{ delay: 0.35 + i * 0.08, duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
                className={`absolute inset-y-0 left-0 ${won ? "bg-[#2f7bff]" : "bg-[#2a2a31]"}`}
              />
              <div className="relative flex h-full items-center justify-between px-4">
                <span className="flex min-w-0 items-center gap-2 truncate text-[15px] font-semibold">
                  {o.label}
                  {mine && <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-[10px] tracking-[0.1em]">YOUR PICK</span>}
                </span>
                <span className="font-mono text-[15px] font-medium">{o.pct}%</span>
              </div>
            </div>
          );
        })}
      </div>

      <Stats r={r} winnerPct={winnerPct} />

      <div className="mt-auto space-y-2.5 pt-8">
        <button
          type="button"
          onClick={onShare}
          className="tap-scale flex h-[54px] w-full items-center justify-center rounded-full bg-[#f4f4f6] text-[16px] font-semibold text-[#0b0b0d]"
        >
          {shareLabel}
        </button>
        <Link
          href={`/comparison/${r.comparisonId}`}
          onClick={onClose}
          className="tap-scale flex h-[50px] w-full items-center justify-center rounded-full border border-white/15 text-[15px] font-semibold"
        >
          Read the takes
        </Link>
        {more > 0 && (
          <button type="button" onClick={onClose} className="tap-scale w-full py-2 text-[13px] font-medium text-[#9a9aa6]">
            Next result ({more})
          </button>
        )}
      </div>
    </div>
  );
}

function Stats({ r, winnerPct }: { r: RevealData; winnerPct: number }) {
  const tiles: { k: string; v: string }[] = [];
  if (r.kind === "called") {
    tiles.push({ k: "Streak", v: `${r.streak ?? 1}🔥` });
    if (r.callRate != null) tiles.push({ k: "Hit rate", v: `${r.callRate}%` });
    tiles.push({ k: "Crowd", v: `${winnerPct}%` });
  } else if (r.kind === "minority" && r.underdogPct != null) {
    return (
      <div className="mt-5 rounded-[18px] border border-white/10 bg-[#141418] p-4">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#9a9aa6]">Contrarian</p>
        <p className="mt-1.5 text-[15px] leading-snug">
          You go against the crowd on <b className="font-semibold">{r.underdogPct}%</b> of debates. Your taste is your own.
        </p>
      </div>
    );
  } else if (r.kind === "predicted") {
    tiles.push({ k: "Points", v: `+${r.points ?? 100}` });
    tiles.push({ k: "Streak", v: `${r.streak ?? 1}🔥` });
    tiles.push({ k: "Crowd", v: `${winnerPct}%` });
  } else if (r.kind === "missed" && r.callRate != null) {
    tiles.push({ k: "Hit rate", v: `${r.callRate}%` });
    tiles.push({ k: "Streak", v: "0" });
  }
  if (!tiles.length) return null;
  return (
    <div className="mt-5 grid gap-2" style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(0, 1fr))` }}>
      {tiles.map((t) => (
        <div key={t.k} className="rounded-[16px] border border-white/10 bg-[#141418] px-3 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9a9aa6]">{t.k}</p>
          <p className="mt-1 text-[22px] font-semibold">{t.v}</p>
        </div>
      ))}
    </div>
  );
}

const CONFETTI_COLORS = ["#2f7bff", "#34d399", "#f4f4f6", "#ffcf3f", "#ff5a7a"];

function Confetti() {
  // Deterministic per mount so render stays pure.
  const bits = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => {
        const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
        return { left: r(1) * 100, delay: r(2) * 0.5, dur: 1.8 + r(3) * 1.4, rot: r(4) * 720 - 360, w: 6 + r(5) * 6, c: CONFETTI_COLORS[i % 5] };
      }),
    []
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <motion.span
          key={i}
          initial={{ y: -40, opacity: 1, rotate: 0 }}
          animate={{ y: "105vh", opacity: [1, 1, 0], rotate: b.rot }}
          transition={{ delay: b.delay, duration: b.dur, ease: "easeIn" }}
          className="absolute top-0 rounded-[2px]"
          style={{ left: `${b.left}%`, width: b.w, height: b.w * 1.6, background: b.c }}
        />
      ))}
    </div>
  );
}
