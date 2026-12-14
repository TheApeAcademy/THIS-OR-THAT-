"use client";

import { track } from "@/lib/analytics";

import { useEffect, useRef, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { castVote } from "@/lib/castVote";
import { buildOnboardingDeckAction, completeOnboardingAction, type OnboardingComparison } from "@/lib/actions/onboarding";
import { Button } from "@/components/ui/Button";
import { CheckIcon } from "@/components/ui/icons";
import { SPRING_BOUNCY } from "@/lib/motion";
import { SwipeDeck } from "@/components/SwipeDeck";
import { CategoryPicker, type CategoryOption } from "@/components/CategoryPicker";
import { OnboardingReview } from "@/components/OnboardingReview";
import { AgeGate } from "@/components/AgeGate";
import { NotifyStep } from "@/components/onboarding/NotifyStep";
import { getPushState } from "@/lib/push";
import { OnboardingRail, OnboardingStepsProvider, RailOffset } from "@/components/onboarding/OnboardingRail";

// Age → interests → a short swipe deck → card reveal → feed. Bio, avatar and
// the "about you" questions moved to the profile, so nobody waits at the door.
type Phase = "age" | "categories" | "voting" | "notify" | "review";

export function OnboardingFlow({
  categories,
  next,
  ageVerified,
}: {
  categories: CategoryOption[];
  next?: string;
  ageVerified: boolean;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(ageVerified ? "categories" : "age");
  const pendingVotes = useRef<Promise<unknown>[]>([]);
  const [votesSettled, setVotesSettled] = useState<Promise<unknown>>(() => Promise.resolve());
  const [deck, setDeck] = useState<OnboardingComparison[] | null>(null);
  const [index, setIndex] = useState(0);
  const [isBuilding, startBuilding] = useTransition();
  const [, startTransition] = useTransition();
  const [deckError, setDeckError] = useState<string | null>(null);
  // Only ask for notifications where the browser can actually deliver them.
  const [pushAsk, setPushAsk] = useState<"off" | "ios-install" | null>(null);
  useEffect(() => {
    getPushState()
      .then((s) => setPushAsk(s === "off" || s === "ios-install" ? s : null))
      .catch(() => {});
  }, []);

  // Segments in the top progress bar: [age], topics, swipe, [notify], card.
  const order: Phase[] = [
    ...(ageVerified ? [] : (["age"] as Phase[])),
    "categories",
    "voting",
    ...(pushAsk ? (["notify"] as Phase[]) : []),
    "review",
  ];
  const stepOf = (p: Phase) => Math.max(0, order.indexOf(p));
  const LABELS: Record<Phase, string> = { age: "Birthday", categories: "Your topics", voting: "Quick picks", notify: "Notifications", review: "Your card" };
  return <OnboardingStepsProvider value={order.map((p) => LABELS[p])}>{renderPhase()}</OnboardingStepsProvider>;

  function renderPhase() {

  const startDeck = (categoryIds: string[]) => {
    setDeckError(null);
    startBuilding(async () => {
      try {
        const built = await buildOnboardingDeckAction(categoryIds);
        setDeck(built);
        setPhase("voting");
        track("onboarding_deck_started", { categories: categoryIds.length });
      } catch {
        setDeckError("Couldn't build your deck - try again.");
      }
    });
  };

  if (phase === "age") {
    return <AgeGate step={stepOf("age")} steps={order.length} onConfirmed={() => { track("onboarding_age_confirmed"); setPhase("categories"); }} />;
  }

  const goReview = () => {
    setVotesSettled(Promise.allSettled(pendingVotes.current));
    setPhase(pushAsk ? "notify" : "review");
    track("onboarding_swipes_done");
  };

  if (phase === "notify") {
    return (
      <NotifyStep
        step={stepOf("notify")}
        steps={order.length}
        iosInstall={pushAsk === "ios-install"}
        onDone={() => setPhase("review")}
      />
    );
  }

  if (phase === "categories" || !deck) {
    return (
      <CategoryPicker step={stepOf("categories")} steps={order.length} categories={categories} onContinue={startDeck} isPending={isBuilding} error={deckError} />
    );
  }

  if (phase === "review") {
    return (
      <OnboardingReview
        step={stepOf("review")}
        steps={order.length}
        votesSettled={votesSettled}
        onFinish={() =>
          new Promise<string | null>((resolve) =>
            startTransition(async () => {
              const res = await completeOnboardingAction(next).catch(() => ({ error: "Couldn't finish - check your connection and try again." }));
              if (res && "redirectTo" in res && res.redirectTo) {
                track("onboarding_completed");
                router.replace(res.redirectTo);
                router.refresh();
              }
              resolve(res?.error ?? null);
            })
          )
        }
      />
    );
  }

  const current = deck[index];

  // Advance straight away and save the vote in the background: waiting on
  // the server made every swipe lag, and one failed vote shouldn't stop
  // someone finishing sign-up.
  const handleVote = (comparisonId: string, optionId: string) => {
    pendingVotes.current.push(castVote(comparisonId, optionId).catch(() => {}));
    if (index + 1 >= deck.length) {
      goReview();
    } else {
      setIndex((i) => i + 1);
    }
  };

  if (!current) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 px-8 text-center">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={SPRING_BOUNCY}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success"
        >
          <CheckIcon size={28} />
        </motion.div>
        <p className="text-[28px] font-semibold tracking-[-0.03em] text-text-primary">Your card is <span className="font-serif font-normal italic text-text-secondary">ready.</span></p>
        <Button onClick={goReview}>Continue</Button>
      </div>
    );
  }

  const deckItems = deck
    .map((c) => {
      const optionA = c.comparison_options.find((o) => o.side === "a");
      const optionB = c.comparison_options.find((o) => o.side === "b");
      if (!optionA || !optionB) return null;
      return { id: c.id, optionA, optionB };
    })
    .filter((item) => item !== null);

  const currentOptionA = current.comparison_options.find((o) => o.side === "a");
  const currentOptionB = current.comparison_options.find((o) => o.side === "b");

  return (
    <RailOffset>
    <OnboardingRail step={stepOf("voting")} />
    <div
      className="mx-auto flex h-[100dvh] max-w-md flex-col gap-5 px-6 lg:max-w-lg"
      style={{ paddingTop: "calc(var(--safe-top) + 20px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
    >
      <div className="flex gap-1.5 lg:hidden">
        {order.map((p, i) => (
          <span
            key={p}
            className={`h-[3px] flex-1 overflow-hidden rounded-full ${i < stepOf("voting") ? "bg-text-primary" : "bg-surface-2"}`}
          >
            {p === "voting" && (
              <span
                className="block h-full rounded-full bg-text-primary transition-[width] duration-300"
                style={{ width: `${((index + 1) / deck.length) * 100}%` }}
              />
            )}
          </span>
        ))}
      </div>
      <div className="flex items-baseline justify-between">
        <h1 className="text-[24px] font-semibold leading-[1.1] tracking-[-0.03em] text-text-primary">
          {current.prompt || <>This <span className="font-serif font-normal italic text-text-secondary">or</span> that?</>}
        </h1>
        <div className="flex shrink-0 items-baseline gap-3 pl-3">
          <span className="label-mono">
            {index + 1} / {deck.length}
          </span>
          <button type="button" onClick={() => (index + 1 >= deck.length ? goReview() : setIndex((i) => i + 1))} className="tap-scale text-[13px] font-medium text-text-secondary">
            Skip
          </button>
        </div>
      </div>
      <SwipeDeck queue={deckItems} index={index} onVote={handleVote} />
      {currentOptionA && currentOptionB && (
        <p className="text-center font-mono text-[11px] uppercase tracking-[0.1em] text-text-muted">
          ← {currentOptionA.label} · {currentOptionB.label} →
        </p>
      )}
    </div>
    </RailOffset>
  );
  }
}
