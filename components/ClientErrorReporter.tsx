"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/reportClientError";

/** Catches crashes that never reach an error boundary (event handlers, promises). */
export function ClientErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      // Cross-origin script noise carries no info.
      if (!e.error && e.message === "Script error.") return;
      reportClientError(e.error ?? e.message, "window.onerror");
    };
    const onRejection = (e: PromiseRejectionEvent) => reportClientError(e.reason, "unhandledrejection");
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
