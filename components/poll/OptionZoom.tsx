"use client";

import { useEffect } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import type { FeedOptionData } from "@/lib/feedComparisons";

// Full-screen photo viewer from Sheets (the "Vote Mountains" screen): close
// button, side kicker, the photo edge to edge, and a vote CTA for the option
// you're looking at so zooming in doesn't strand you.
export function OptionZoom({
  option,
  index,
  canVote,
  onVote,
  onClose,
}: {
  option: FeedOptionData | null;
  index: number;
  canVote: boolean;
  onVote: (optionId: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!option) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [option, onClose]);

  const side = index === 0 ? "This" : index === 1 ? "That" : `Option ${index + 1}`;

  return (
    <AnimatePresence>
      {option?.imageUrl && (
        <motion.div
          key={option.id}
          role="dialog"
          aria-modal="true"
          aria-label={option.label}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex flex-col bg-black"
          style={{ paddingTop: "var(--safe-top)", paddingBottom: "calc(var(--safe-bottom) + 16px)" }}
        >
          <div className="relative flex h-14 shrink-0 items-center justify-center px-4">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="tap-scale absolute left-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
            <p className="max-w-[60%] truncate font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">
              {side} · {option.label}
            </p>
          </div>
          <motion.div
            initial={{ scale: 0.94 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.94 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="relative min-h-0 flex-1"
            onClick={onClose}
          >
            <Image src={option.imageUrl} alt={option.label} fill sizes="100vw" className="object-contain" />
          </motion.div>
          <div className="mx-auto w-full max-w-md shrink-0 px-4 pt-4">
            {canVote ? (
              <button
                type="button"
                onClick={() => {
                  onVote(option.id);
                  onClose();
                }}
                className="tap-scale h-12 w-full truncate rounded-full bg-accent-fill px-5 text-[15px] font-semibold text-white"
              >
                Vote {option.label}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="tap-scale h-12 w-full rounded-full bg-white/10 text-[15px] font-semibold text-white"
              >
                Back to the poll
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
