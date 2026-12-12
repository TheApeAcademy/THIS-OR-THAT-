"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { castVote } from "@/lib/castVote";
import { takePendingVote } from "@/lib/pendingVote";

/** Casts the side someone tapped on a shared debate before they had an account. */
export function PendingVoteRunner() {
  const router = useRouter();
  const [counted, setCounted] = useState<string | null>(null);

  useEffect(() => {
    const v = takePendingVote();
    if (!v) return;
    castVote(v.comparisonId, v.optionId)
      .then(() => {
        setCounted(v.label);
        router.refresh();
        setTimeout(() => setCounted(null), 3200);
      })
      .catch(() => {});
  }, [router]);

  if (!counted) return null;
  return (
    <div
      className="fixed inset-x-3 z-50 mx-auto flex max-w-md items-center gap-2.5 rounded-full bg-accent-fill px-4 py-2.5 text-white shadow-lg lg:left-[72px]"
      style={{ top: "calc(var(--safe-top) + 8px)" }}
      role="status"
    >
      <span className="label-mono">Vote counted</span>
      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{counted}</span>
    </div>
  );
}
