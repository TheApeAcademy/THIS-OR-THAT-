import type { Instrumentation } from "next";

// Server errors -> public.error_events (see 0100_error_log.sql), read on
// the admin page. Uses the anon key over plain REST so it never depends on
// request cookies, and never throws (monitoring must not cause outages).
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return;
  const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  const digest = typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : null;
  try {
    await fetch(`${url}/rest/v1/rpc/log_error_event`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        p_source: "server",
        p_message: message,
        p_digest: digest,
        p_path: request.path,
        p_context: `${context.routerKind} ${context.routeType} ${context.routePath}`,
        p_user_agent: request.headers["user-agent"] ?? null,
      }),
      signal: AbortSignal.timeout(2000),
    });
  } catch {
    /* never let reporting fail a request */
  }
};
