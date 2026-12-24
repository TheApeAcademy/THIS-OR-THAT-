"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { reportProblemAction } from "@/lib/actions/reports";

/** Settings > Report a problem. Lands in the admin report queue. */
export function ReportProblem({ onClose }: { onClose?: () => void }) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (sent) {
    return (
      <div className="space-y-3 pb-2 text-center">
        <p className="text-[22px] font-semibold tracking-[-0.03em] text-text-primary">Got it, thanks.</p>
        <p className="text-[14px] text-text-secondary">We read every one of these.</p>
        <Button className="w-full" onClick={onClose}>
          Done
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-[22px] font-semibold tracking-[-0.03em] text-text-primary">Report a problem</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="What went wrong?"
        placeholder="What went wrong, and where?"
        rows={5}
        maxLength={500}
        className="w-full resize-none rounded-[14px] border border-border-strong bg-background px-4 py-3 text-[15px] text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button
        className="w-full"
        disabled={pending || !text.trim()}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await reportProblemAction(text);
            if (result.error) setError(result.error);
            else setSent(true);
          })
        }
      >
        {pending ? "Sending…" : "Send"}
      </Button>
    </div>
  );
}
