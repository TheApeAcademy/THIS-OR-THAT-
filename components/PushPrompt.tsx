"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { enablePush, getPushState } from "@/lib/push";

const DISMISS_KEY = "tot:push-prompt-dismissed";

// A soft ask (our own UI first, the browser's prompt only after a tap), so
// a "no" here doesn't permanently block notifications for the site.
export function PushPrompt({ reason = "Know the moment someone replies, follows or challenges you." }: { reason?: string }) {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (localStorage.getItem(DISMISS_KEY)) return;
    getPushState().then((s) => setShow(s === "off" || s === "ios-install")).catch(() => {});
  }, []);

  if (!show) return null;

  return (
    <div className="glass space-y-2 rounded-2xl p-4">
      <p className="text-sm font-semibold text-text-primary">Turn on notifications 🔔</p>
      <p className="text-xs text-text-secondary">{reason}</p>
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const res = await enablePush().catch(() => ({ error: "Couldn't turn on notifications - try again." }));
            setBusy(false);
            if (res.error) setError(res.error);
            else setShow(false);
          }}
        >
          {busy ? "Turning on…" : "Turn on"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            localStorage.setItem(DISMISS_KEY, "1");
            setShow(false);
          }}
        >
          Not now
        </Button>
      </div>
    </div>
  );
}
