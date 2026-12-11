"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Creator controls for a scheduled poll (see 0120/0122). The database
// checks ownership and the time limits; these just relay and refresh.

export async function postScheduledNowAction(id: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("post_scheduled_now", { p_id: id });
  if (error) return { error: "Couldn't post it. Try again." };
  revalidatePath(`/comparison/${id}`);
  return {};
}

export async function rescheduleAction(
  id: string,
  opensAt: string,
  expiresAt: string | null
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reschedule_comparison", {
    p_id: id,
    p_opens_at: opensAt,
    // null = no time limit; the generated type misses that it is nullable.
    p_expires_at: expiresAt as string,
  });
  if (error) return { error: error.message.includes("between") ? error.message : "Couldn't change the time. Try again." };
  revalidatePath(`/comparison/${id}`);
  return {};
}

export async function cancelScheduledAction(id: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_scheduled", { p_id: id });
  if (error) return { error: "Couldn't delete it. Try again." };
  return {};
}
