"use client";

import { motion } from "framer-motion";
import { SPRING_SMOOTH, SPRING_SNAPPY } from "@/lib/motion";

export interface TourStep {
  selector: string;
  title: string;
  body: string;
}

export function TourOverlay({
  step,
  stepIndex,
  totalSteps,
  targetRect,
  onNext,
  onSkip,
}: {
  step: TourStep;
  stepIndex: number;
  totalSteps: number;
  targetRect: DOMRect | null;
  onNext: () => void;
  onSkip: () => void;
}) {
  const pad = 8;
  const cutout = targetRect
    ? {
        left: targetRect.left - pad,
        top: targetRect.top - pad,
        width: targetRect.width + pad * 2,
        height: targetRect.height + pad * 2,
      }
    : null;

  return (
    <div className="fixed inset-0 z-[60]">
      {cutout ? (
        <motion.div
          animate={{ left: cutout.left, top: cutout.top, width: cutout.width, height: cutout.height }}
          transition={SPRING_SMOOTH}
          className="absolute rounded-[28px] ring-2 ring-white"
          style={{ boxShadow: "0 0 0 9999px rgba(0,0,0,0.72)" }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/72" />
      )}

      {/* Anchored to a fixed spot near the bottom, never derived from the
          spotlighted element's size/position - a cutout that covers most of
          the screen (e.g. the whole feed) must never be able to push this
          off-screen, since it's the only way to advance or dismiss the tour. */}
      <motion.div
        key={`tooltip-${stepIndex}`}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING_SNAPPY}
        className="fixed inset-x-5 mx-auto max-w-md rounded-[24px] border border-white/10 bg-[#141416] p-5 shadow-2xl"
        style={
          targetRect && targetRect.top < window.innerHeight / 2
            ? { bottom: "calc(var(--safe-bottom) + 120px)" }
            : { top: "calc(var(--safe-top) + 28px)" }
        }
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent">
          Tip {stepIndex + 1} of {totalSteps}
        </p>
        <p className="mt-2 text-[26px] font-semibold leading-[1.08] tracking-[-0.03em] text-white">{step.title}</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{step.body}</p>
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={onNext}
            className="tap-scale h-10 rounded-full bg-white px-5 text-[14px] font-semibold text-black"
          >
            {stepIndex === totalSteps - 1 ? "Done" : "Next"}
          </button>
          <button type="button" onClick={onSkip} className="tap-scale text-[13px] text-white/60">
            Skip tour
          </button>
        </div>
      </motion.div>
    </div>
  );
}
