"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { TourOverlay, type TourStep } from "@/components/TourOverlay";
import { buzz, HAPTIC } from "@/lib/haptics";

const STEPS: TourStep[] = [
  {
    selector: '[data-tour="home-feed"]',
    title: "Tap a side, or swipe the poll left or right.",
    body: "Every vote shapes your Preference DNA.",
  },
  { selector: '[data-tour="tab-play"]', title: "Play trivia.", body: "Same split, now with right and wrong. Climb the weekly ranks." },
  {
    selector: '[data-tour="tab-notifications"]',
    title: "Your activity.",
    body: "Results, replies, follows and card views land here.",
  },
  { selector: '[data-tour="tab-discover"]', title: "Discover.", body: "Search polls, people and #tags, and see what\u2019s most divisive." },
  { selector: '[data-tour="tab-create"]', title: "Make your own.", body: "Two options or up to eight. Add photos, pick a layout, post." },
  {
    selector: '[data-tour="tab-profile"]',
    title: "Your card.",
    body: "Your Preference DNA, archetype and settings live here.",
  },
];

export function AppTour({ onComplete }: { onComplete: () => void }) {
  const [mounted, setMounted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const raf = requestAnimationFrame(() => {
      // Mobile island nav and desktop sidebar both carry the same data-tour
      // hooks; spotlight whichever one is actually on screen.
      const el = [...document.querySelectorAll(STEPS[stepIndex].selector)].find(
        (n) => n.getBoundingClientRect().width > 0
      );
      setRect(el?.getBoundingClientRect() ?? null);
    });
    return () => cancelAnimationFrame(raf);
  }, [mounted, stepIndex]);

  if (!mounted) return null;

  const finish = () => {
    onComplete();
  };

  const next = () => {
    buzz(HAPTIC.tap);
    if (stepIndex >= STEPS.length - 1) finish();
    else setStepIndex((i) => i + 1);
  };

  return createPortal(
    <TourOverlay
      step={STEPS[stepIndex]}
      stepIndex={stepIndex}
      totalSteps={STEPS.length}
      targetRect={rect}
      onNext={next}
      onSkip={finish}
    />,
    document.body
  );
}
