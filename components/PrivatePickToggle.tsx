"use client";

import { useState, useTransition } from "react";
import { Toggle } from "@/components/ui/Toggle";
import { setVotePrivacyAction } from "@/lib/actions/anonymity";

/**
 * "Keep this pick off my card": a private vote still counts in the results,
 * but never appears on the voter's card or in card compares.
 */
export function PrivatePickToggle({
  comparisonId,
  initial,
  locked,
}: {
  comparisonId: string;
  initial: boolean;
  /** Anonymous mode is on: every pick is private, no per-pick choice. */
  locked: boolean;
}) {
  const [isPrivate, setIsPrivate] = useState(locked || initial);
  const [, startTransition] = useTransition();

  const change = (next: boolean) => {
    setIsPrivate(next);
    startTransition(async () => {
      try {
        await setVotePrivacyAction(comparisonId, next);
      } catch {
        setIsPrivate(!next);
      }
    });
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-surface px-4 py-3">
      <div>
        <p className="text-sm font-semibold text-text-primary">🔒 Keep this pick off my card</p>
        <p className="text-xs text-text-secondary">
          {locked
            ? "Anonymous mode is on, so all your picks are private."
            : "It still counts in the results. It just never shows on your card or in compares."}
        </p>
      </div>
      <Toggle checked={isPrivate} onChange={change} disabled={locked} label="Keep this pick off my card" />
    </div>
  );
}
