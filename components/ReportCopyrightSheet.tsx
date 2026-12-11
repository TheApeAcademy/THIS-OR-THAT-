"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { clsx } from "clsx";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { reportClipCopyrightAction } from "@/lib/actions/reports";

// Report copyright on a clip (Sports.dc.html). Rendered into <body> so it
// escapes the tile's transforms, and events stop here so nothing inside
// counts as a vote on the tile underneath.

const REASONS = [
  "It's TV or broadcast footage",
  "It's my clip and I didn't share it",
  "Something else",
] as const;

export function ReportCopyrightSheet({ optionId, open, onClose }: { optionId: string; open: boolean; onClose: () => void }) {
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [link, setLink] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (typeof document === "undefined") return null;
  return createPortal(
    <div onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()}>
      <Sheet open={open} onClose={onClose}>
        {done ? (
          <div className="space-y-3 pb-2 text-center">
            <p className="text-[22px] font-semibold tracking-[-0.02em] text-text-primary">Thanks for flagging it</p>
            <p className="text-[14px] text-text-secondary">{done}</p>
            <Button className="w-full" onClick={onClose}>
              Done
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <p className="text-[22px] font-semibold tracking-[-0.02em] text-text-primary">Report copyright</p>
              <p className="mt-1 text-[13px] text-text-secondary">We review reports within 24 hours. The clip stays up until then.</p>
            </div>
            <fieldset className="divide-y divide-border border-y border-border">
              <legend className="sr-only">Reason</legend>
              {REASONS.map((r) => (
                <label key={r} className="flex cursor-pointer items-center gap-3 py-3 text-[15px] text-text-primary">
                  <input
                    type="radio"
                    name="copyright-reason"
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="h-5 w-5 accent-[var(--accent)]"
                  />
                  {r}
                </label>
              ))}
            </fieldset>
            <label className="block">
              <span className="sr-only">Link to the original (optional)</span>
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="Link to the original (optional)"
                inputMode="url"
                maxLength={300}
                className={clsx(
                  "w-full rounded-xl border border-border-strong bg-surface-raised px-3.5 py-3 text-[14px] text-text-primary outline-none focus:border-accent"
                )}
              />
            </label>
            <Button
              className="w-full"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const r = await reportClipCopyrightAction(optionId, reason, link);
                  setDone(r.error ?? "We'll take a look within 24 hours.");
                })
              }
            >
              {pending ? "Sending…" : "Send report"}
            </Button>
          </div>
        )}
      </Sheet>
    </div>,
    document.body
  );
}
