"use server";

import { createClient } from "@/lib/supabase/server";

export interface AgeGateResult {
  ok?: boolean;
  underage?: boolean;
  error?: string;
}

// 13+ only. confirm_age() does the real check and stamps the profile;
// an under-13 answer gets the account deleted outright - we don't keep a
// child's data, not even "deactivated".
export async function confirmAgeAction(birthdate: string, agreed: boolean): Promise<AgeGateResult> {
  if (!agreed) return { error: "Please agree to the Terms and Privacy Policy." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) return { error: "Enter your birthdate." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired - sign in again." };

  const { data, error } = await supabase.rpc("confirm_age", { p_birthdate: birthdate });
  if (error) return { error: error.message };
  if (data === true) return { ok: true };

  const { error: delError } = await supabase.functions.invoke("delete-account", { method: "POST" });
  if (delError) {
    // Couldn't hard-delete: at least take it offline and queue it.
    await supabase
      .from("profiles")
      .update({ deactivated_at: new Date().toISOString(), deletion_requested_at: new Date().toISOString() })
      .eq("id", user.id);
  }
  await supabase.auth.signOut();
  return { underage: true };
}
