"use client";

import { track } from "@/lib/analytics";

import { useRef, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { castVote } from "@/lib/castVote";
import { buildOnboardingDeckAction, completeOnboardingAction, type OnboardingComparison } from "@/lib/actions/onboarding";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { CheckIcon } from "@/components/ui/icons";
import { SPRING_BOUNCY } from "@/lib/motion";
import { SwipeDeck } from "@/components/SwipeDeck";
import { CategoryPicker, type CategoryOption } from "@/components/CategoryPicker";
import { OnboardingReview } from "@/components/OnboardingReview";
import { AgeGate } from "@/components/AgeGate";

// Age → interests → a short swipe deck → card reveal → feed. Bio, avatar and
// the "about you" questions moved to the profile, so nobody waits at the door.
type Phase = "age" | "categories" | "voting" | "review";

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
    return <AgeGate onConfirmed={() => { track("onboarding_age_confirmed"); setPhase("categories"); }} />;
  }

  const goReview = () => {
    setVotesSettled(Promise.allSettled(pendingVotes.current));
    setPhase("review");
    track("onboarding_swipes_done");
  };

  if (phase === "categories" || !deck) {
    return (
      <CategoryPicker categories={categories} onContinue={startDeck} isPending={isBuilding} error={deckError} />
    );
  }

  if (phase === "review") {
    return (
      <OnboardingReview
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
        <p className="text-2xl font-semibold text-text-primary">Your This or That profile is ready.</p>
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
    <div
      className="flex h-[100dvh] flex-col gap-6 px-6 pb-10"
      style={{ paddingTop: "calc(var(--safe-top) + 24px)" }}
    >
      <div>
        <p className="mb-2 text-sm font-medium text-text-secondary">
          {index + 1} of {deck.length}
        </p>
        <ProgressBar percentage={(index / deck.length) * 100} />
      </div>
      <p className="text-center text-lg font-semibold text-text-primary">This or that?</p>
      <SwipeDeck queue={deckItems} index={index} onVote={handleVote} />
      {currentOptionA && currentOptionB && (
        <p className="text-center text-xs text-text-secondary">
          Swipe left for {currentOptionA.label} · Swipe right for {currentOptionB.label}
        </p>
      )}
    </div>
  );
}
