"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DateTimeChooser, formatWhen, scheduleError } from "@/components/create/WhenPicker";
import { cancelScheduledAction, postScheduledNowAction, rescheduleAction } from "@/lib/actions/scheduled";

// Creator-only banner on a poll that hasn't gone live yet (Timing.dc.html).
// Nobody else can see the poll until opensAt.

function untilText(ms: number): string {
  const mins = Math.max(0, Math.round(ms / 60_000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d) return h ? `${d}d ${h}h` : `${d}d`;
  if (h) return m ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

export function ScheduledBanner({
  comparisonId,
  opensAt,
  expiresAt,
  now,
}: {
  comparisonId: string;
  opensAt: string;
  expiresAt: string | null;
  /** Server render time, so the countdown text is stable on hydration. */
  now: number;
}) {
  const router = useRouter();
  // Times are the viewer's local time, so they're filled in after hydration.
  const inBrowser = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => new Date(opensAt));
  const [error, setError] = useState<string | null>(null);

  const opens = new Date(opensAt);
  const lengthMs = expiresAt ? new Date(expiresAt).getTime() - opens.getTime() : null;

  const run = (fn: () => Promise<{ error?: string }>, after: () => void) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (r.error) setError(r.error);
      else after();
    });

  const draftErr = editing ? scheduleError(draft) : null;

  return (
    <div className="mx-4 mb-4 mt-2 rounded-[18px] border border-accent/35 bg-accent/10 p-4 lg:mx-0">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-accent/15 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-accent">Scheduled</span>
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">Only you can see this</span>
      </div>
      <p className="mt-3 text-[15px] leading-snug text-text-primary">
        <b className="font-semibold">Goes live in {untilText(opens.getTime() - now)}</b>{" "}
        {inBrowser && <span className="text-text-secondary">· {formatWhen(opens)}</span>}
      </p>
      <p className="mt-1 text-[13px] text-text-muted">
        {lengthMs ? (inBrowser ? `Ends ${formatWhen(new Date(opens.getTime() + lengthMs))}` : "Has a time limit") : "No time limit"}. Nobody else can see or vote on it until then.
      </p>

      {editing && (
        <div className="mt-4 rounded-[16px] bg-surface-raised p-4">
          <DateTimeChooser value={draft} onChange={setDraft} />
          {draftErr && <p className="mt-2.5 text-[12px] font-medium text-danger">{draftErr}</p>}
          {lengthMs && !draftErr && (
            <p className="mt-2.5 text-[12px] text-text-muted">Keeps the same length, so it ends {formatWhen(new Date(draft.getTime() + lengthMs))}.</p>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-[13px] font-medium text-danger">{error}</p>}

      <div className="mt-4 flex gap-2">
        {editing ? (
          <>
            <button
              type="button"
              disabled={pending || !!draftErr}
              onClick={() =>
                run(
                  () =>
                    rescheduleAction(
                      comparisonId,
                      draft.toISOString(),
                      lengthMs ? new Date(draft.getTime() + lengthMs).toISOString() : null
                    ),
                  () => {
                    setEditing(false);
                    router.refresh();
                  }
                )
              }
              className="tap-scale h-10 flex-1 rounded-full bg-accent-fill text-[14px] font-semibold text-white disabled:opacity-40"
            >
              Save time
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="tap-scale h-10 flex-1 rounded-full border border-border-strong text-[14px] font-semibold text-text-primary"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => postScheduledNowAction(comparisonId), () => router.refresh())}
              className="tap-scale h-10 flex-1 rounded-full bg-accent-fill text-[14px] font-semibold text-white disabled:opacity-40"
            >
              Post now
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(new Date(opensAt));
                setEditing(true);
              }}
              className="tap-scale h-10 flex-1 rounded-full border border-border-strong text-[14px] font-semibold text-text-primary"
            >
              Change time
            </button>
            <button
              type="button"
              aria-label="Delete scheduled poll"
              disabled={pending}
              onClick={() => {
                if (!window.confirm("Delete this scheduled poll? This can't be undone.")) return;
                run(() => cancelScheduledAction(comparisonId), () => router.push("/profile"));
              }}
              className="tap-scale flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border-strong text-text-secondary"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
