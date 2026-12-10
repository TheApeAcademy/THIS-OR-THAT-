"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { StateTitle, TippedSplit } from "@/components/ui/StateArt";
import { reportClientError } from "@/lib/reportClientError";

export function ErrorScreen({
  title = "That didn't load.",
  message = "Something went wrong on our side. Your votes are safe.",
  onRetry,
  error,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  /** The error React caught - logged to the console so a recurrence is diagnosable client-side. */
  error?: (Error & { digest?: string }) | null;
}) {
  useEffect(() => {
    if (error) {
      console.error("[ErrorScreen]", error);
      reportClientError(error, "error boundary");
    }
  }, [error]);

  return (
    <div className="mx-auto flex h-full min-h-[60vh] w-full max-w-sm flex-col items-center justify-center gap-3 px-6 text-center">
      <TippedSplit className="mb-5" />
      <StateTitle text={title} />
      <p className="text-[15px] leading-relaxed text-text-secondary">{message}</p>
      {onRetry && (
        <Button onClick={onRetry} className="mt-4 w-full !bg-this !text-this-contrast">
          Try again
        </Button>
      )}
    </div>
  );
}
