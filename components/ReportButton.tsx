"use client";

import { useState, useTransition } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { reportContentAction, type ReportReason, type ReportTargetType } from "@/lib/actions/reports";
import { buzz, HAPTIC } from "@/lib/haptics";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "spam", label: "Spam" },
  { value: "harassment", label: "Harassment or bullying" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "misinformation", label: "Misinformation" },
  { value: "other", label: "Something else" },
];

export function ReportButton({
  targetType,
  targetId,
  className,
}: {
  targetType: ReportTargetType;
  targetId: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [reason, setReason] = useState<ReportReason | null>(null);

  const submit = (reason: ReportReason) => {
    startTransition(async () => {
      try {
        await reportContentAction(targetType, targetId, reason);
      } catch {
        // Best-effort - still close the sheet with a thank-you so the flow
        // never feels broken even if e.g. the user isn't authenticated.
      }
      buzz(HAPTIC.confirm);
      setDone(true);
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className ?? "tap-scale text-xs text-text-secondary"}
        aria-label="Report"
      >
        Report
      </button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          setDone(false);
          setReason(null);
        }}
      >
        {done ? (
          <div className="space-y-2 py-4 text-center">
            <p className="text-[22px] font-semibold tracking-[-0.03em] text-text-primary">
              Thanks for <span className="font-serif font-normal italic text-text-secondary">flagging it.</span>
            </p>
            <p className="text-[14px] text-text-secondary">We review every report within 24 hours.</p>
            <button
              className="tap-scale mt-3 h-12 w-full rounded-full bg-this text-[15px] font-semibold text-this-contrast"
              onClick={() => setOpen(false)}
            >
              Done
            </button>
          </div>
        ) : (
          <div>
            <p className="text-[22px] font-semibold tracking-[-0.03em] text-text-primary">What&apos;s wrong with it?</p>
            <p className="mt-1 text-[13px] text-text-secondary">Reports are anonymous. We review within 24 hours.</p>
            <div className="mt-4 space-y-2" role="radiogroup">
              {REASONS.map((r) => {
                const on = reason === r.value;
                return (
                  <button
                    key={r.value}
                    role="radio"
                    aria-checked={on}
                    onClick={() => setReason(r.value)}
                    className={`tap-scale flex w-full items-center justify-between rounded-[14px] border px-4 py-3 text-left text-[14px] text-text-primary ${
                      on ? "border-danger/60 bg-danger/10" : "border-border bg-background"
                    }`}
                  >
                    {r.label}
                    <span
                      className={`h-[18px] w-[18px] rounded-full border-2 ${on ? "border-danger bg-danger" : "border-border-strong"}`}
                    />
                  </button>
                );
              })}
            </div>
            <button
              disabled={!reason || isPending}
              onClick={() => reason && submit(reason)}
              className="tap-scale mt-4 h-12 w-full rounded-full bg-danger-fill text-[15px] font-semibold text-white disabled:opacity-40"
            >
              {isPending ? "Sending…" : "Send report"}
            </button>
          </div>
        )}
      </Sheet>
    </>
  );
}
