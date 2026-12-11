"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { AnimatePresence, motion, useMotionValue, useTransform, animate, type PanInfo } from "framer-motion";
import { SquircleTile } from "@/components/SquircleTile";
import Link from "next/link";
import { PollTitle, pollTitleSize } from "@/components/poll/PollTitle";
import { FlameIcon } from "@/components/ui/icons";
import { SPRING_BOUNCY, SPRING_SNAPPY } from "@/lib/motion";
import { buzz } from "@/lib/haptics";
import { castVote } from "@/lib/castVote";
import { recordPlayAnswerAction } from "@/lib/actions/playAnswer";
import type { PlayCardData } from "@/lib/playFeed";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { PlayDeskFeed } from "@/components/play/PlayDeskFeed";

const VOTE_DISTANCE_THRESHOLD = 110;
const VOTE_VELOCITY_THRESHOLD = 450;
const ADVANCE_DELAY_MS = 1500;
// A tap/swipe meant for the previous question can land just as the next one
// mounts (e.g. a finger still lifting off during the auto-advance), which
// would instantly answer a question the user never actually saw. Ignore
// input for a brief moment right after a new question appears.
const INPUT_COOLDOWN_MS = 350;

interface PlaySubject {
  slug: string;
  label: string;
  emoji: string;
  count: number;
}

export function PlayFeed({
  queue,
  mode,
  subject,
  subjects,
  score,
  isAuthed,
}: {
  queue: PlayCardData[];
  mode: "trivia" | "classic";
  subject: string | null;
  subjects: PlaySubject[];
  score: { correct: number; total: number };
  isAuthed: boolean;
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [scoreState, setScoreState] = useState(score);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [, startTransition] = useTransition();
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
    };
  }, []);

  const card = queue[index];
  const done = index >= queue.length;

  const isDesktop = useIsDesktop();

  // The rail's "Your game" box listens for this so it stays live.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("play:score", { detail: { ...scoreState, streak } }));
  }, [scoreState, streak]);

  const record = (comparisonId: string, optionId: string, correct: boolean | null, cardSubject: string | null) => {
    if (correct === true) {
      setScoreState((s) => ({ correct: s.correct + 1, total: s.total + 1 }));
      setStreak((s) => {
        const next = s + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
      buzz([12, 40, 12]);
    } else if (correct === false) {
      setScoreState((s) => ({ ...s, total: s.total + 1 }));
      setStreak(0);
      buzz(50);
    } else {
      // Classic mode: comparisons have no right/wrong answer, so there's no
      // real streak to track here - leave streak/bestStreak untouched.
      buzz(14);
    }

    if (isAuthed) {
      startTransition(async () => {
        try {
          await castVote(comparisonId, optionId);
        } catch {
          // best-effort in Play mode - the round already advanced
        }
        if (cardSubject) {
          try {
            await recordPlayAnswerAction(comparisonId, cardSubject, correct);
          } catch {
            // best-effort
          }
        }
      });
    }
  };

  const handleAnswer = (
    comparisonId: string,
    optionId: string,
    correct: boolean | null,
    cardSubject: string | null,
    hasFact: boolean
  ) => {
    record(comparisonId, optionId, correct, cardSubject);
    // With a fact to read, wait for "Next"; otherwise move on by itself.
    if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
    if (!hasFact) advanceTimeoutRef.current = setTimeout(() => setIndex((i) => i + 1), ADVANCE_DELAY_MS);
  };

    const goSubject = (s: string | null) => {
    router.push(s ? `/play?mode=trivia&subject=${s}` : "/play?mode=trivia");
  };

  const subjectLabel = subject ? subjects.find((x) => x.slug === subject)?.label ?? subject : null;

  if (isDesktop) {
    return (
      <PlayDeskFeed
        queue={queue}
        mode={mode}
        subject={subject}
        subjects={subjects}
        score={scoreState}
        streak={streak}
        onAnswer={(c, optionId, correct) => record(c.id, optionId, correct, c.subject)}
        onReset={() => {
          setStreak(0);
          setBestStreak(0);
          router.refresh();
        }}
      />
    );
  }

  return (
    <div className="mx-auto flex h-full max-w-md flex-col gap-4 px-4" style={{ paddingTop: "calc(var(--safe-top) + 12px)" }}>
      <div className="flex shrink-0 items-center justify-between">
        <PlayModeTabs mode={mode} subject={subject} />
        <div className="flex items-center gap-2.5">
          <AnimatePresence>
            {streak > 1 && (
              <motion.span
                key={streak}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={SPRING_BOUNCY}
                className="flex items-center gap-1 font-mono text-[12px] text-accent"
              >
                <FlameIcon size={13} /> {streak}
              </motion.span>
            )}
          </AnimatePresence>
          {mode === "trivia" && scoreState.total > 0 && (
            <span className="font-mono text-[14px] font-medium text-text-primary">
              {scoreState.correct}/{scoreState.total}
            </span>
          )}
        </div>
      </div>

      {mode === "trivia" && subjects.length > 0 && (
        <div className="-mx-4 flex shrink-0 gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]">
          <SubjectPill active={subject === null} onClick={() => goSubject(null)}>
            All
          </SubjectPill>
          {subjects.map((s) => (
            <SubjectPill key={s.slug} active={subject === s.slug} onClick={() => goSubject(s.slug)}>
              {s.label}
            </SubjectPill>
          ))}
        </div>
      )}

      {/* Together Mode.dc.html · Play page card, kept slim so the game keeps the room. */}
      <Link
        href="/duo"
        className="tap-scale flex shrink-0 items-center gap-3 rounded-[20px] px-4 py-3 text-white"
        style={{ background: "linear-gradient(130deg,#ff5c8a,#8b6cff)" }}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-bold tracking-[-0.02em]">♥ Duo test</span>
          <span className="block truncate text-[12.5px] opacity-90">Test how in sync you are with your person.</span>
        </span>
        <span aria-hidden="true" className="text-[22px]">
          →
        </span>
      </Link>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-4">
        {done ? (
          <EndOfQueue
            correct={scoreState.correct}
            total={scoreState.total}
            bestStreak={bestStreak}
            mode={mode}
            onPlayAgain={() => {
              // router.refresh() re-fetches the server queue but doesn't
              // remount this component (the page's key only changes with
              // mode/subject), so per-round state has to be reset by hand
              // or the old index/streak persist against the fresh queue.
              setIndex(0);
              setStreak(0);
              setBestStreak(0);
              router.refresh();
            }}
          />
        ) : (
          <PlayCard
            key={card.id}
            card={card}
            label={`${(card.subject ? subjects.find((x) => x.slug === card.subject)?.label : null) ?? subjectLabel ?? (mode === "classic" ? "Classic" : "Trivia")} · Question ${index + 1}`}
            onAnswer={(optionId, correct) => handleAnswer(card.id, optionId, correct, card.subject, !!card.funFact)}
            onNext={() => {
              if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
              setIndex((i) => i + 1);
            }}
          />
        )}
      </div>
    </div>
  );
}

function PlayCard({
  card,
  label,
  onAnswer,
  onNext,
}: {
  card: PlayCardData;
  label: string;
  onAnswer: (optionId: string, correct: boolean | null) => void;
  onNext: () => void;
}) {
  const [answered, setAnswered] = useState(false);
  const [chosenId, setChosenId] = useState<string | null>(null);
  // A tap/swipe aimed at the previous question can land right as this one
  // mounts (e.g. a finger still lifting off during the auto-advance) - that
  // would silently answer a question the user never actually saw.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setReady(true), INPUT_COOLDOWN_MS);
    return () => clearTimeout(timeout);
  }, []);

  const x = useMotionValue(0);
  const rotate = useTransform(x, [-260, 260], [-4, 4]);
  const leftGlow = useTransform(x, [-160, 0], [0.85, 0]);
  const rightGlow = useTransform(x, [0, 160], [0, 0.85]);

  const [a, b] = card.options;
  const correctId = card.correctSide === "a" ? a.id : card.correctSide === "b" ? b.id : null;
  const total = a.voteCount + b.voteCount;
  const pctOf = (id: string) => {
    const o = id === a.id ? a : b;
    const t = total + (answered ? 1 : 0);
    const v = o.voteCount + (answered && chosenId === id ? 1 : 0);
    return t > 0 ? Math.round((v / t) * 100) : 0;
  };

  const pick = (optionId: string) => {
    if (answered || !ready) return;
    setAnswered(true);
    setChosenId(optionId);
    animate(x, 0, SPRING_SNAPPY);
    const correct = correctId ? optionId === correctId : null;
    onAnswer(optionId, correct);
  };

  useEffect(() => {
    if (!answered || !card.funFact) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answered, card.funFact, onNext]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (answered) return;
    if (info.offset.x < -VOTE_DISTANCE_THRESHOLD || info.velocity.x < -VOTE_VELOCITY_THRESHOLD) {
      pick(a.id);
    } else if (info.offset.x > VOTE_DISTANCE_THRESHOLD || info.velocity.x > VOTE_VELOCITY_THRESHOLD) {
      pick(b.id);
    } else {
      animate(x, 0, SPRING_SNAPPY);
    }
  };

  const tint = (optionId: string) => {
    if (!answered || !correctId) return undefined;
    if (optionId === correctId) return "var(--success)";
    if (optionId === chosenId) return "var(--danger)";
    return undefined;
  };

  const result = answered && correctId ? (chosenId === correctId ? "correct" : "incorrect") : null;
  const title = card.prompt || `${a.label} or ${b.label}?`;

  return (
    <motion.div
      animate={result === "incorrect" ? { x: [0, -10, 10, -6, 6, 0] } : undefined}
      transition={{ duration: 0.4 }}
      className="flex min-h-0 w-full flex-1 flex-col"
    >
      <p className="label-mono">{label}</p>
      <PollTitle text={title} size={pollTitleSize(title, 30)} className="mt-1.5" />

      <motion.div
        drag={answered ? false : "x"}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.6}
        style={{ x, rotate }}
        onDragEnd={handleDragEnd}
        className="relative mt-4 flex min-h-[240px] flex-1 gap-1.5"
        // A tall phone shouldn't stretch the split into a sliver-wide column.
      >
        <div className="relative flex max-h-[460px] min-w-0 flex-1">
          <SquircleTile
            option={a}
            onTap={() => pick(a.id)}
            glow={leftGlow}
            hasVoted={answered}
            locked={answered}
            chosen={answered && chosenId === a.id}
            resultTint={tint(a.id)}
            pct={answered ? pctOf(a.id) : undefined}
            kicker="THIS"
            radius="28px 8px 8px 28px"
            size="lg"
            tone={0}
            fill
            className="flex-1"
          />
        </div>
        <div className="relative flex max-h-[460px] min-w-0 flex-1">
          <SquircleTile
            option={b}
            onTap={() => pick(b.id)}
            glow={rightGlow}
            hasVoted={answered}
            locked={answered}
            chosen={answered && chosenId === b.id}
            resultTint={tint(b.id)}
            pct={answered ? pctOf(b.id) : undefined}
            kicker="THAT"
            align="right"
            radius="8px 28px 28px 8px"
            size="lg"
            tone={1}
            fill
            className="flex-1"
          />
        </div>
        {!answered && (
          <span
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex h-[54px] w-[54px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-background text-text-primary"
            style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 26, lineHeight: 1 }}
          >
            or
          </span>
        )}
      </motion.div>

      <div className="mt-3 min-h-[52px]">
        <AnimatePresence>
          {answered && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 30, delay: 0.1 }}
              className="flex items-center gap-3"
            >
              <div className="min-w-0 flex-1">
                <p
                  className={clsx(
                    "font-mono text-[10px] uppercase tracking-[0.12em]",
                    result === "correct" ? "text-success" : result === "incorrect" ? "text-danger" : "text-accent"
                  )}
                >
                  {result === "correct" ? "✓ Correct" : result === "incorrect" ? "✕ Not quite" : "Did you know?"}
                </p>
                {card.funFact && <p className="mt-1 text-[13px] leading-relaxed text-text-secondary">{card.funFact}</p>}
              </div>
              {card.funFact && (
                <button
                  onClick={onNext}
                  className="tap-scale h-11 shrink-0 rounded-full bg-this px-5 text-[14px] font-semibold text-this-contrast"
                >
                  Next
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function EndOfQueue({
  correct,
  total,
  bestStreak,
  mode,
  onPlayAgain,
}: {
  correct: number;
  total: number;
  bestStreak: number;
  mode: "trivia" | "classic";
  onPlayAgain: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className="m-auto flex flex-col items-center gap-3 px-8 text-center"
    >
      {mode === "trivia" && total > 0 && (
        <p className="font-display-tight text-[64px] font-semibold leading-none text-text-primary">
          {correct}
          <span className="text-text-muted">/{total}</span>
        </p>
      )}
      <p className="text-[26px] font-semibold tracking-[-0.03em] text-text-primary">
        Round <span className="font-serif font-normal italic text-text-secondary">done.</span>
      </p>
      {bestStreak > 1 && (
        <p className="flex items-center gap-1.5 text-text-secondary">
          <FlameIcon size={14} /> Best streak: {bestStreak}
        </p>
      )}
      <button
        className="tap-scale mt-3 h-12 rounded-full bg-this px-7 text-[15px] font-semibold text-this-contrast"
        onClick={onPlayAgain}
      >
        Play again
      </button>
    </motion.div>
  );
}

export function PlayModeTabs({ mode, subject }: { mode: "trivia" | "classic" | "leaderboard"; subject: string | null }) {
  const q = subject ? `&subject=${subject}` : "";
  const tabs = [
    { id: "trivia", label: "Trivia", href: `/play?mode=trivia${q}` },
    { id: "classic", label: "Classic", href: "/play?mode=classic" },
    { id: "leaderboard", label: "Ranks", href: `/play?mode=leaderboard${q}` },
  ] as const;
  return (
    <div className="flex items-center gap-0.5 rounded-full bg-surface p-1">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          className={clsx(
            "tap-scale rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors",
            mode === t.id ? "bg-this text-this-contrast" : "text-text-secondary"
          )}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

function SubjectPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        "tap-scale shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
        active ? "border-this bg-this text-this-contrast" : "border-border text-text-secondary"
      )}
    >
      {children}
    </button>
  );
}
