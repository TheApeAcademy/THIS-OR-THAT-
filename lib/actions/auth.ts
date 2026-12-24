"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { recordLogin } from "@/lib/loginHistory";
import { safeNextPath } from "@/lib/safeNext";

export interface AuthActionState {
  error?: string;
  needsConfirmation?: boolean;
}

export interface ResetActionState {
  error?: string;
  sent?: boolean;
}

// An outage otherwise reads as "fetch failed" or "{}".
function authErrorMessage(error: { name: string; message: string; status?: number }): string {
  const down = error.name === "AuthRetryableFetchError" || error.name === "AuthUnknownError" || (error.status ?? 0) >= 500;
  return down ? "We can't reach our servers right now. Try again in a few minutes." : error.message;
}

async function getOrigin() {
  const hdrs = await headers();
  const host = hdrs.get("host");
  const protocol = host?.startsWith("localhost") || host?.startsWith("127.0.0.1") ? "http" : "https";
  return `${protocol}://${host}`;
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(formData.get("next"));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: authErrorMessage(error) };
  await recordLogin(supabase, data.user.id);

  redirect(next ?? "/home");
}

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const username = String(formData.get("username") ?? "").trim();
  const next = safeNextPath(formData.get("next"));

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return { error: "Username must be 3-20 characters (letters, numbers, underscore)." };
  }

  const supabase = await createClient();
  // Carry `next` through the confirmation email too, so someone who signed up
  // from a shared debate lands back on it after confirming.
  const after = next ? `/onboarding?next=${encodeURIComponent(next)}` : "/onboarding";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username }, emailRedirectTo: `${await getOrigin()}/auth/callback?next=${encodeURIComponent(after)}` },
  });
  if (error) return { error: authErrorMessage(error) };

  // Supabase returns a "success" response with no error and an empty identities
  // array when the email is already registered (to avoid leaking which emails
  // exist). Without this check the user just sees "check your email" forever
  // for an email that will never get a fresh confirmation link.
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return { error: "An account with this email already exists. Try signing in instead." };
  }

  if (!data.session || !data.user) return { needsConfirmation: true };
  await recordLogin(supabase, data.user.id);

  redirect(next ? `/onboarding?next=${encodeURIComponent(next)}` : "/onboarding");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordResetAction(
  _prevState: ResetActionState,
  formData: FormData
): Promise<ResetActionState> {
  const email = String(formData.get("email") ?? "");
  const origin = await getOrigin();

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });
  if (error) return { error: authErrorMessage(error) };

  return { sent: true };
}

export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };

  redirect("/home");
}
