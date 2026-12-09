"use client";

import { createClient } from "@/lib/supabase/client";

const seen = new Set<string>();
let sent = 0;

/** Sends a client crash to public.error_events. Deduped and capped per page load. */
export function reportClientError(error: unknown, context?: string) {
  if (typeof window === "undefined") return;
  const err = error instanceof Error ? error : new Error(String(error));
  const key = `${err.message}|${context ?? ""}`;
  if (seen.has(key) || sent >= 10) return;
  seen.add(key);
  sent++;
  const digest = (err as Error & { digest?: string }).digest ?? null;
  createClient()
    .rpc("log_error_event", {
      p_source: "client",
      p_message: `${err.name}: ${err.message}`,
      p_digest: digest ?? undefined,
      p_path: window.location.pathname,
      p_context: [context, err.stack?.split("\n").slice(0, 3).join(" | ")].filter(Boolean).join(" :: "),
      p_user_agent: navigator.userAgent,
    })
    .then(
      () => {},
      () => {}
    );
}
