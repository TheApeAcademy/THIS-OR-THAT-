"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { shuffle } from "@/lib/shuffle";

const PER_CATEGORY = 2;
// Enough swipes to seed a real Preference DNA, few enough to feel instant.
const DECK_SIZE = 8;

export interface OnboardingOption {
  id: string;
  side: string;
  label: string;
  image_url: string | null;
}

export interface OnboardingComparison {
  id: string;
  prompt: string | null;
  comparison_options: OnboardingOption[];
}

export async function buildOnboardingDeckAction(
  categoryIds: string[]
): Promise<OnboardingComparison[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Picked in SQL: a row fetch is capped at 1000, so once there are
  // thousands of debates a client-side pick would only ever see the first page.
  const { data: ids } = await supabase.rpc("get_onboarding_deck", {
    p_category_ids: categoryIds,
    p_per_category: PER_CATEGORY,
  });
  const deckIds = (ids ?? []).map((r) => r.comparison_id);
  if (deckIds.length === 0) return [];

  const { data } = await supabase
    .from("comparisons")
    .select("id, prompt, category_id, comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url)")
    .in("id", deckIds);
  const rows = (data ?? []).filter((row) => row.comparison_options.length === 2);
  const catOf = new Map(rows.map((r) => [r.id, r.category_id]));
  const picks: OnboardingComparison[] = rows.map(({ id, prompt, comparison_options }) => ({ id, prompt, comparison_options }));

  // Round-robin across the chosen categories so every interest gets at
  // least one card before any gets a second, then cap the deck.
  const byCategory = new Map<string, OnboardingComparison[]>();
  for (const pick of shuffle(picks)) {
    const key = catOf.get(pick.id) ?? "";
    byCategory.set(key, [...(byCategory.get(key) ?? []), pick]);
  }
  const lists = [...byCategory.values()];
  const deck: OnboardingComparison[] = [];
  for (let round = 0; deck.length < DECK_SIZE && lists.some((l) => l.length > round); round++) {
    for (const list of lists) if (list[round] && deck.length < DECK_SIZE) deck.push(list[round]);
  }
  return shuffle(deck);
}

// Returns { error } rather than throwing so the message reaches the screen
// in production; on success the client navigates to redirectTo.
export async function completeOnboardingAction(next?: string): Promise<{ error?: string; redirectTo?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase
    .from("profiles")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("id", user.id);
  if (error) {
    return {
      error: error.message?.includes("age")
        ? "Please confirm your age first - reload the page."
        : "Couldn't finish setting up - try again.",
    };
  }

  // A visitor who signed up from a shared debate/card lands back on it
  // instead of the generic home feed - only ever a same-origin relative
  // path (the value is round-tripped through a query param the visitor
  // controls, so it's validated the same way signIn/signUpAction do).
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  return { redirectTo: safeNext ?? "/home" };
}
