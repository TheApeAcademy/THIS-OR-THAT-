"use server";

import type { AuthenticationResponseJSON, PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
import { createClient } from "@/lib/supabase/server";
import { recordLogin } from "@/lib/loginHistory";
import { safeNextPath } from "@/lib/safeNext";

const FAILED = "Couldn't sign in with a passkey. Use your password instead.";

export async function startPasskeySignInAction(): Promise<{
  options?: PublicKeyCredentialRequestOptionsJSON;
  challengeRowId?: string;
  error?: string;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke<{
    options?: PublicKeyCredentialRequestOptionsJSON;
    challengeRowId?: string;
  }>("webauthn-auth-options");
  if (error || !data?.options || !data.challengeRowId) return { error: FAILED };
  return { options: data.options, challengeRowId: data.challengeRowId };
}

/**
 * The edge function checks the passkey and returns a one-time token; redeeming
 * it here is what sets the session cookies. Accounts with 2FA still get the
 * code screen next (proxy.ts).
 */
export async function finishPasskeySignInAction(
  challengeRowId: string,
  response: AuthenticationResponseJSON,
  next: string | null
): Promise<{ redirectTo?: string; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke<{ tokenHash?: string }>("webauthn-auth-verify", {
    body: { challengeRowId, response },
  });
  if (error || !data?.tokenHash) return { error: FAILED };

  const { data: session, error: otpError } = await supabase.auth.verifyOtp({ token_hash: data.tokenHash, type: "magiclink" });
  if (otpError || !session.user) return { error: FAILED };

  await recordLogin(supabase, session.user.id);
  return { redirectTo: safeNextPath(next) ?? "/home" };
}
