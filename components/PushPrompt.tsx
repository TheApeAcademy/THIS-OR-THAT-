"use client";

import { useEffect, useState } from "react";
import { enablePush, getPushState } from "@/lib/push";

const DISMISS_KEY = "tot:push-prompt-dismissed";

// A soft ask (our own UI first, the browser's prompt only after a tap), so
// a "no" here doesn't permanently block notifications for the site.
export function PushPrompt({ reason = "Turn on push for polls you voted on." }: { reason?: string }) {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (localStorage.getItem(DISMISS_KEY)) return;
    getPushState().then((s) => setShow(s === "off" || s === "ios-install")).catch(() => {});
  }, []);

  if (!show) return null;

  return (
    <div className="rounded-[16px] border border-border bg-surface px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-text-primary">Know when results land</p>
          <p className="text-[12px] text-text-secondary">{reason}</p>
        </div>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const res = await enablePush().catch(() => ({ error: "Couldn't turn on notifications - try again." }));
            setBusy(false);
            if (res.error) setError(res.error);
            else setShow(false);
          }}
          className="tap-scale h-9 shrink-0 rounded-full bg-this px-4 text-[13px] font-semibold text-this-contrast disabled:opacity-60"
        >
          {busy ? "…" : "Turn on"}
        </button>
        <button
          aria-label="Not now"
          onClick={() => {
            localStorage.setItem(DISMISS_KEY, "1");
            setShow(false);
          }}
          className="tap-scale -mr-1 h-9 w-7 shrink-0 text-[18px] leading-none text-text-muted"
        >
          ×
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
