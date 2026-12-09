"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Account-wide anonymous mode. On: every vote private and every comment
 * masked, past ones included. Off: applies going forward only; nothing
 * already masked is unmasked. See 0094_anonymity.sql.
 */
export async function setAnonymousModeAction(on: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_anonymous_mode", { p_on: on });
  if (error) throw error;
  revalidatePath("/profile");
}

/** A private pick counts in results but never shows on your card or in compares. */
export async function setVotePrivacyAction(comparisonId: string, isPrivate: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_vote_privacy", {
    p_comparison_id: comparisonId,
    p_private: isPrivate,
  });
  if (error) throw error;
}
