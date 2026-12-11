"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Predictions (0116): the creator settles what happened once picks lock;
// pickers can flag a wrong result for 48 hours.

export async function settlePredictionAction(comparisonId: string, optionId: string | null): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("settle_prediction", { p_id: comparisonId, p_option_id: optionId as string });
  if (error) {
    const m = error.message ?? "";
    if (m.includes("still open")) return { error: "Picks are still open. Settle it once they lock." };
    if (m.includes("Already settled")) return { error: "This one is already settled." };
    if (m.includes("Only the creator")) return { error: "Only the person who posted it can settle it." };
    return { error: "Couldn't settle it. Try again." };
  }
  revalidatePath(`/comparison/${comparisonId}`);
  return {};
}

export async function reportPredictionAction(comparisonId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Log in to report a result." };
  const { error } = await supabase.from("prediction_reports").insert({ user_id: user.id, comparison_id: comparisonId });
  if (error) return { error: error.code === "23505" ? "You already reported this result." : "Reports close 48 hours after settling." };
  return {};
}

export interface LeaderRow {
  userId: string;
  username: string;
  avatarUrl: string | null;
  points: number;
  accuracy: number;
  total: number;
  streak: number;
}

export async function getPredictionLeaderboard(limit = 50): Promise<LeaderRow[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("prediction_leaderboard", { p_limit: limit });
  return (data ?? []).map((r) => ({
    userId: r.user_id,
    username: r.username,
    avatarUrl: r.avatar_url,
    points: r.points,
    accuracy: r.accuracy,
    total: r.total,
    streak: r.streak,
  }));
}
