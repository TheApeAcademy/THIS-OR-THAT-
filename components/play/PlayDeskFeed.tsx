"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { SquircleTile } from "@/components/SquircleTile";
import { FlameIcon } from "@/components/ui/icons";
import type { PlayCardData } from "@/lib/playFeed";

interface PlaySubject {
  slug: string;
  label: string;
  emoji: string;
  count: number;
}

type Outcome = { chosenId: string | null; skipped?: boolean };

// Desktop v3 · Play A (Feed): trivia as feed posts in the same column as
// Home. Answered posts keep their reveal so you can scroll back through the
// run; the next question waits underneath. ← / → answer, space skips,
// J / K move between questions.
export function PlayDeskFeed({
  queue,
  mode,
  subject,
  subjects,
  score,
  streak,
  onAnswer,
  onReset,
}: {
  queue: PlayCardData[];
  mode: "trivia" | "classic";
  subject: string | null;
  subjects: PlaySubject[];
  score: { correct: number; total: number };
  streak: number;
  onAnswer: (card: PlayCardData, optionId: string, correct: boolean | null) => void;
  onReset: () => void;
}) {
  const router = useRouter();
  const [active, setActive] = useState(0);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const refs = useRef<(HTMLElement | null)[]>([]);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
  }, []);

  const scrollTo = useCallback((i: number, delay = 0) => {
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => refs.current[i]?.scrollIntoView({ behavior: "smooth", block: "start" }), delay);
  }, []);

  const answer = useCallback(
    (i: number, optionId: string) => {
      const card = queue[i];
      if (!card || outcomes[card.id] || i !== active) return;
      const [a, b] = card.options;
      const correctId = card.correctSide === "a" ? a.id : card.correctSide === "b" ? b.id : null;
      setOutcomes((o) => ({ ...o, [card.id]: { chosenId: optionId } }));
      onAnswer(card, optionId, correctId ? optionId === correctId : null);
      setActive(i + 1);
      // Leave the reveal on screen for a beat, then bring up the next one.
      scrollTo(i + 1, card.funFact ? 2200 : 1100);
    },
    [queue, outcomes, active, onAnswer, scrollTo]
  );

  const skip = useCallback(() => {
    const card = queue[active];
    if (!card) return;
    setOutcomes((o) => ({ ...o, [card.id]: { chosenId: null, skipped: true } }));
    setActive(active + 1);
    scrollTo(active + 1);
  }, [queue, active, scrollTo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const card = queue[active];
      if (e.key === "ArrowLeft" && card) {
        e.preventDefault();
        answer(active, card.options[0].id);
      } else if (e.key === "ArrowRight" && card) {
        e.preventDefault();
        answer(active, card.options[1].id);
      } else if (e.key === " ") {
        e.preventDefault();
        skip();
      } else if (e.key === "j" || e.key === "J") {
        scrollTo(Math.min(active, queue.length));
      } else if (e.key === "k" || e.key === "K") {
        scrollTo(Math.max(0, active - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [queue, active, answer, skip, scrollTo]);

  const subjectLabel = (slug: string | null) => (slug ? subjects.find((s) => s.slug === slug)?.label ?? slug : null);
  const goSubject = (s: string | null) => router.push(s ? `/play?mode=trivia&subject=${s}` : "/play?mode=trivia");
  const done = active >= queue.length;
  const shown = queue.slice(0, Math.min(queue.length, active + 2));

  return (
    <div className="min-h-full">
      <div className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="flex h-[60px] items-center justify-between px-5">
          <DeskTabs mode={mode} subject={subject} />
          <span className="flex items-center gap-2 font-mono text-[12px] text-text-secondary">
            {mode === "trivia" && score.total > 0 && (
              <span className="text-text-primary">
                {score.correct}/{score.total}
              </span>
            )}
            {streak > 1 && (
              <span className="flex items-center gap-1 text-[#f2a23a]">
                <FlameIcon size={12} />
                {streak}
              </span>
            )}
          </span>
        </div>
        {mode === "trivia" && subjects.length > 0 && (
          <div className="flex gap-2 overflow-x-auto border-t border-border px-5 py-3 [scrollbar-width:none]">
            <Chip on={subject === null} onClick={() => goSubject(null)}>
              All
            </Chip>
            {subjects.map((s) => (
              <Chip key={s.slug} on={subject === s.slug} onClick={() => goSubject(s.slug)}>
                {s.label}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {queue.length === 0 && (
        <div className="px-8 py-24 text-center">
          <p className="text-[22px] font-semibold text-text-primary">You&apos;ve answered everything here.</p>
          <p className="mt-2 text-[15px] text-text-secondary">Try another subject, or come back tomorrow for new questions.</p>
        </div>
      )}

      {shown.map((card, i) => (
        <DeskPost
          key={card.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          card={card}
          n={i + 1}
          kicker={subjectLabel(card.subject) ?? subjectLabel(subject) ?? (mode === "classic" ? "Classic" : "Trivia")}
          state={outcomes[card.id] ? "done" : i === active ? "open" : "next"}
          outcome={outcomes[card.id]}
          onPick={(id) => answer(i, id)}
        />
      ))}

      {done && queue.length > 0 && (
        <section
          ref={(el) => {
            refs.current[queue.length] = el;
          }}
          className="scroll-mt-[124px] px-8 py-16 text-center"
        >
          {mode === "trivia" && score.total > 0 && (
            <p className="text-[56px] font-semibold leading-none tracking-[-0.04em] text-text-primary">
              {score.correct}
              <span className="text-text-muted">/{score.total}</span>
            </p>
          )}
          <p className="mt-3 text-[24px] font-semibold tracking-[-0.03em] text-text-primary">
            Round <span className="serif-or text-text-secondary">done.</span>
          </p>
          <button
            type="button"
            onClick={() => {
              setActive(0);
              setOutcomes({});
              onReset();
              window.scrollTo({ top: 0 });
            }}
            className="tap-scale mt-5 h-12 rounded-full bg-this px-7 text-[15px] font-semibold text-this-contrast"
          >
            Play another round
          </button>
        </section>
      )}
    </div>
  );
}

function DeskPost({
  ref,
  card,
  n,
  kicker,
  state,
  outcome,
  onPick,
}: {
  ref: (el: HTMLElement | null) => void;
  card: PlayCardData;
  n: number;
  kicker: string;
  state: "open" | "done" | "next";
  outcome?: Outcome;
  onPick: (optionId: string) => void;
}) {
  const [a, b] = card.options;
  const correctId = card.correctSide === "a" ? a.id : card.correctSide === "b" ? b.id : null;
  const answered = state === "done" && !!outcome?.chosenId;
  const chosenId = outcome?.chosenId ?? null;
  const total = a.voteCount + b.voteCount + (answered ? 1 : 0);
  const pctOf = (id: string) => {
    const o = id === a.id ? a : b;
    const v = o.voteCount + (answered && chosenId === id ? 1 : 0);
    return total > 0 ? Math.round((v / total) * 100) : 0;
  };
  const tint = (id: string) => (!answered || !correctId ? undefined : id === correctId ? "var(--success)" : id === chosenId ? "var(--danger)" : undefined);
  const right = answered && correctId ? chosenId === correctId : null;
  const title = card.prompt || `${a.label} or ${b.label}?`;

  return (
    <article
      ref={ref}
      className={clsx("scroll-mt-[124px] border-b border-border px-5 pb-6 pt-5 transition-opacity", state === "next" && "pointer-events-none opacity-40")}
    >
      <div className="flex items-center justify-between">
        <span className="label-mono text-text-muted">
          {kicker.toUpperCase()} · QUESTION {n}
        </span>
        {state === "next" && <span className="label-mono text-text-muted">UP NEXT</span>}
        {outcome?.skipped && <span className="label-mono text-text-muted">SKIPPED</span>}
      </div>
      <h2 className="mb-3.5 mt-2 text-[26px] font-semibold leading-[1.1] tracking-[-0.03em] text-text-primary">{title}</h2>

      <div className="relative flex h-[280px] gap-1.5">
        {[a, b].map((o, i) => (
          <div key={o.id} className="relative flex min-w-0 flex-1">
            <SquircleTile
              option={o}
              onTap={() => state === "open" && onPick(o.id)}
              hasVoted={answered}
              locked={state !== "open"}
              chosen={answered && chosenId === o.id}
              resultTint={tint(o.id)}
              pct={answered ? pctOf(o.id) : undefined}
              kicker={i === 0 ? "THIS" : "THAT"}
              align={i === 0 ? "left" : "right"}
              radius={i === 0 ? "24px 8px 8px 24px" : "8px 24px 24px 8px"}
              size="lg"
              tone={i}
              fill
              className="flex-1"
            />
          </div>
        ))}
        {!answered && (
          <span
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex h-[50px] w-[50px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-background text-text-primary"
            style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 24, lineHeight: 1 }}
          >
            or
          </span>
        )}
      </div>

      {state === "open" && (
        <p className="mt-3 text-[12px] text-text-muted">
          Click a side, or press <b className="text-text-primary">←</b> / <b className="text-text-primary">→</b> · <b className="text-text-primary">space</b> skips
        </p>
      )}

      <AnimatePresence initial={false}>
        {answered && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={clsx(
              "mt-3 flex items-start gap-3 rounded-2xl p-4",
              right === true ? "bg-success/10" : right === false ? "bg-danger/10" : "bg-surface"
            )}
          >
            {right !== null && <span className={clsx("text-[20px] leading-none", right ? "text-success" : "text-danger")}>{right ? "✓" : "✕"}</span>}
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">
                {right === null ? (
                  <span className="text-text-primary">
                    You and {pctOf(chosenId!)}% picked {(chosenId === a.id ? a : b).label}
                  </span>
                ) : (
                  <>
                    <span className={right ? "text-success" : "text-danger"}>{right ? "Correct" : "Not this time"}</span>
                    <span className="font-medium text-text-secondary"> · {pctOf(correctId!)}% got it right</span>
                  </>
                )}
              </p>
              {card.funFact && <p className="mt-1 text-[13.5px] leading-relaxed text-text-secondary">{card.funFact}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

function DeskTabs({ mode, subject }: { mode: "trivia" | "classic" | "leaderboard"; subject: string | null }) {
  const q = subject ? `&subject=${subject}` : "";
  const tabs = [
    { id: "trivia", label: "Trivia", href: `/play?mode=trivia${q}` },
    { id: "classic", label: "Classic", href: "/play?mode=classic" },
    { id: "leaderboard", label: "Ranks", href: `/play?mode=leaderboard${q}` },
    { id: "duo", label: "Duo ♥", href: "/duo" },
  ];
  return (
    <nav className="flex h-full items-stretch gap-6">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          className={clsx(
            "flex items-center border-b-2 text-[15px] font-semibold transition-colors",
            mode === t.id ? "border-text-primary text-text-primary" : "border-transparent text-text-muted hover:text-text-secondary"
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
export { DeskTabs as PlayDeskTabs };

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "tap-scale shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
        on ? "border-this bg-this text-this-contrast" : "border-border text-text-secondary hover:border-border-strong"
      )}
    >
      {children}
    </button>
  );
}
export { Chip as PlayDeskChip };
