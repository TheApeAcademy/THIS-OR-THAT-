"use server";

import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/dbError";

export interface PushSubscriptionInput {
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
}

export async function savePushSubscriptionAction(sub: PushSubscriptionInput): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Log in to turn on notifications." };
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: sub.p256dh,
    p_auth: sub.auth,
    p_user_agent: sub.userAgent?.slice(0, 399),
  });
  if (error) return { error: friendlyDbError(error, "Couldn't turn on notifications - try again.") };
  return {};
}

export async function deletePushSubscriptionAction(endpoint: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
}
