"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Keeps each option's vote_count live while a debate is open, so the bars
 * move as people vote. Option rows only carry counts (never who voted), so
 * this is safe to stream. Fresh server data (after our own vote and
 * router.refresh) always wins over a stale live value.
 */
export function useLiveVoteCounts<T extends { id: string; voteCount: number }>(comparisonId: string, options: T[]): T[] {
  const [live, setLive] = useState<Record<string, number>>({});
  const [base, setBase] = useState(options);
  if (base !== options) {
    setBase(options);
    setLive({});
  }

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`votes-${comparisonId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "comparison_options", filter: `comparison_id=eq.${comparisonId}` },
        (payload) => {
          const row = payload.new as { id?: string; vote_count?: number };
          if (row.id && typeof row.vote_count === "number") {
            const id = row.id;
            const count = row.vote_count;
            setLive((prev) => ({ ...prev, [id]: count }));
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [comparisonId]);

  if (Object.keys(live).length === 0) return options;
  return options.map((o) => (o.id in live ? { ...o, voteCount: live[o.id] } : o));
}
