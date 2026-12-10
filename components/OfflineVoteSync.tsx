"use client";

import { useEffect, useState } from "react";
import { castVote } from "@/lib/castVote";
import { flushVoteQueue, getQueuedVoteCount } from "@/lib/offlineVoteQueue";

export function OfflineVoteSync() {
  const [syncing, setSyncing] = useState(false);
  const [pending, setPending] = useState(() =>
    typeof window === "undefined" ? 0 : getQueuedVoteCount()
  );

  useEffect(() => {
    const flush = async () => {
      if (getQueuedVoteCount() === 0) return;
      setSyncing(true);
      await flushVoteQueue((comparisonId, optionId) => castVote(comparisonId, optionId));
      setPending(getQueuedVoteCount());
      setSyncing(false);
    };

    flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, []);

  if (!syncing && pending === 0) return null;

  return (
    <div
      className="fixed inset-x-3 z-50 mx-auto flex max-w-md items-center gap-2.5 rounded-full bg-surface-raised px-4 py-2.5"
      style={{ top: "calc(var(--safe-top) + 8px)" }}
      role="status"
    >
      <span className={syncing ? "h-2 w-2 animate-pulse rounded-full bg-accent" : "h-2 w-2 rounded-full bg-danger"} />
      <span className="flex-1 text-[13px] text-text-primary">
        {syncing ? "Back online. Syncing your votes…" : "You're offline. Votes will sync later."}
      </span>
      {!syncing && <span className="label-mono text-text-muted">{pending} queued</span>}
    </div>
  );
}
