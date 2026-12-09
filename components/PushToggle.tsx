"use client";

import { useEffect, useState } from "react";
import { Toggle } from "@/components/ui/Toggle";
import { disablePush, enablePush, getPushState, type PushState } from "@/lib/push";

export function PushToggle() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPushState().then(setState).catch(() => setState("unsupported"));
  }, []);

  if (state === null) return null;

  const change = async (on: boolean) => {
    setBusy(true);
    setError(null);
    if (on) {
      const res = await enablePush().catch(() => ({ error: "Couldn't turn on notifications - try again." }));
      if (res.error) setError(res.error);
    } else {
      await disablePush();
    }
    setState(await getPushState().catch(() => "unsupported" as const));
    setBusy(false);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-text-primary">Push notifications</p>
          <p className="text-xs text-text-secondary">On this device: replies, follows, duels, results</p>
        </div>
        {state === "on" || state === "off" ? (
          <Toggle checked={state === "on"} onChange={(on) => !busy && change(on)} label="Push notifications" />
        ) : null}
      </div>
      {state === "ios-install" && (
        <p className="text-xs text-text-secondary">
          On iPhone: tap Share → <span className="font-semibold">Add to Home Screen</span>, open This or That from
          there, then turn this on.
        </p>
      )}
      {state === "denied" && (
        <p className="text-xs text-text-secondary">Blocked in your browser settings - allow notifications for this site to turn them on.</p>
      )}
      {state === "unsupported" && <p className="text-xs text-text-secondary">This browser can&apos;t do notifications.</p>}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
