"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { makeCallAction } from "@/lib/actions/results";
import { buzz } from "@/lib/haptics";

// "Your call": shown right after a vote on a timed poll, before the split.
// Your pick is who you are; your call is a guess at what the crowd backs.
// Optional, and skipping just reveals the split.
export function CallCard({
  comparisonId,
  options,
  pickedLabel,
  onDone,
}: {
  comparisonId: string;
  options: { id: string; label: string }[];
  pickedLabel: string | null;
  onDone: (calledLabel: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);

  const call = async (o: { id: string; label: string }) => {
    if (busy) return;
    setBusy(true);
    buzz(12);
    const res = await makeCallAction(comparisonId, o.id);
    onDone(res.error ? null : o.label);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className="absolute inset-0 z-20 flex items-center px-5"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-label="Make your call"
        className="w-full rounded-[22px] border border-border bg-surface/95 p-4 shadow-2xl backdrop-blur-xl"
      >
        <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-accent">
          Your call · optional
        </p>
        <h3 className="mt-1.5 text-[19px] font-semibold leading-tight text-text-primary">
          Who&apos;s the crowd backing?
        </h3>
        <p className="mt-1 text-[13px] text-text-secondary">
          {pickedLabel ? (
            <>
              You picked{" "}
              <b className="font-semibold text-text-primary">{pickedLabel}</b>.
              That&apos;s yours either way.{" "}
            </>
          ) : null}
          Call it right when it closes for a streak.
        </p>
        <div
          className={
            options.length > 2
              ? "mt-3.5 grid grid-cols-2 gap-2"
              : "mt-3.5 flex gap-2"
          }
        >
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              disabled={busy}
              onClick={() => call(o)}
              className="tap-scale min-w-0 flex-1 truncate rounded-full border border-border bg-background px-3 py-2.5 text-[14px] font-semibold text-text-primary transition-colors hover:border-accent disabled:opacity-50"
            >
              {o.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => onDone(null)}
          className="tap-scale mt-2.5 w-full py-1.5 text-[13px] font-medium text-text-secondary"
        >
          Skip and see the split
        </button>
      </div>
    </motion.div>
  );
}
