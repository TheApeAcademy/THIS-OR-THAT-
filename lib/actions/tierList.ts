"use server";

import { createClient } from "@/lib/supabase/server";

// Tier lists (0117): submit every item's tier at once; results combine
// everyone into a crowd tier list.

export async function submitTierListAction(
  comparisonId: string,
  optionIds: string[],
  tiers: number[]
): Promise<{ topOptionId?: string; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_tier_list", { p_id: comparisonId, p_option_ids: optionIds, p_tiers: tiers });
  if (error) {
    const m = error.message ?? "";
    if (m.includes("Log in")) return { error: "Log in to rank." };
    if (m.includes("closed")) return { error: "This tier list has closed." };
    if (m.includes("every item")) return { error: "Place every item first." };
    return { error: "Couldn't save your list. Try again." };
  }
  return { topOptionId: data as string };
}

export interface TierResult {
  optionId: string;
  avgTier: number | null;
  lists: number;
  myTier: number | null;
}

export async function getTierResultsAction(comparisonId: string): Promise<TierResult[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("tier_list_results", { p_id: comparisonId });
  return (data ?? []).map((r) => ({
    optionId: r.option_id,
    avgTier: r.avg_tier === null ? null : Number(r.avg_tier),
    lists: r.lists,
    myTier: r.my_tier,
  }));
}
