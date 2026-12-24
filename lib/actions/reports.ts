"use server";

import { createClient } from "@/lib/supabase/server";

export type ReportTargetType = "comment" | "comparison" | "profile";
export type ReportReason = "spam" | "harassment" | "inappropriate" | "misinformation" | "other";

export async function reportContentAction(
  targetType: ReportTargetType,
  targetId: string,
  reason: ReportReason,
  details?: string
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    target_type: targetType,
    target_id: targetId,
    reason,
    details: details?.trim().slice(0, 500) || null,
  });

  if (error) throw error;
}

/** Report a clip on an option for copyright (0126). Admins take it down from the queue. */
export async function reportClipCopyrightAction(optionId: string, reason: string, link?: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Log in to report a clip." };
  const details = [reason.slice(0, 120), link?.trim().slice(0, 300)].filter(Boolean).join(" · ");
  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    target_type: "option",
    target_id: optionId,
    reason: "copyright",
    details: details.slice(0, 500) || null,
  });
  return error ? { error: "Couldn't send the report. Try again." } : {};
}

/** Settings > Report a problem: about the app itself, not someone's content (0136). */
export async function reportProblemAction(text: string): Promise<{ error?: string }> {
  const details = text.trim().slice(0, 500);
  if (!details) return { error: "Tell us what went wrong first." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to report a problem." };
  // target_id can't be null, and there's no content to point at.
  const { error } = await supabase
    .from("reports")
    .insert({ reporter_id: user.id, target_type: "app", target_id: user.id, reason: "other", details });
  return error ? { error: "Couldn't send that. Try again." } : {};
}
