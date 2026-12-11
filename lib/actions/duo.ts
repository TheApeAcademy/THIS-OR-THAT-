"use server";

import { createClient } from "@/lib/supabase/server";
import type { DuoState } from "@/lib/duo";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

function fail(error: { message?: string } | null): { ok: false; error: string } {
  return { ok: false, error: error?.message || "Something went wrong. Try again." };
}

export async function createDuoAction(pack: string, ids?: string[]): Promise<Result<string>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duo_create", { p_pack: pack, p_ids: ids });
  if (error || !data) return fail(error);
  return { ok: true, data };
}

export async function joinDuoAction(code: string): Promise<Result<string>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duo_join", { p_code: code });
  if (error || !data) return fail(error);
  return { ok: true, data };
}

export async function answerDuoAction(testId: string, comparisonId: string, optionId: string): Promise<Result<DuoState>> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("duo_answer", { p_test: testId, p_comparison: comparisonId, p_option: optionId });
  if (error) return fail(error);
  const { data, error: e2 } = await supabase.rpc("duo_state", { p_test: testId });
  if (e2 || !data) return fail(e2);
  return { ok: true, data: data as unknown as DuoState };
}

export async function duoStateAction(testId: string): Promise<Result<DuoState>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duo_state", { p_test: testId });
  if (error || !data) return fail(error);
  return { ok: true, data: data as unknown as DuoState };
}

export async function nudgeDuoAction(testId: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("duo_nudge", { p_test: testId });
  if (error) return fail(error);
  return { ok: true, data: null };
}

export interface DuoMessage {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
}

export async function duoMessagesAction(testId: string): Promise<Result<DuoMessage[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("duo_messages")
    .select("id, user_id, body, created_at")
    .eq("test_id", testId)
    .order("created_at")
    .limit(300);
  if (error) return fail(error);
  return { ok: true, data: data ?? [] };
}

export async function sendDuoMessageAction(testId: string, body: string): Promise<Result<DuoMessage>> {
  const text = body.trim().slice(0, 500);
  if (!text) return { ok: false, error: "Say something first." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Log in first." };
  const { data, error } = await supabase
    .from("duo_messages")
    .insert({ test_id: testId, user_id: user.id, body: text })
    .select("id, user_id, body, created_at")
    .single();
  if (error || !data) return fail(error);
  return { ok: true, data };
}
