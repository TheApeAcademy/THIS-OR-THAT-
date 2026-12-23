import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Named, not "*": birthdate isn't selectable through the API (0132).
const EXPORTED_PROFILE =
  "id, username, display_name, bio, ai_bio, social_links, country, zodiac_sign, avatar_url, avatar_meta, profile_photo_url, created_at, onboarding_completed_at, age_verified_at, terms_accepted_at, data_consent, card_visibility, preference_visibility, social_links_visibility, compatibility_visibility, discoverable_by_email, discoverable_by_phone, suggest_to_others, hide_sensitive_content, anonymous_mode, muted_notification_types, follower_count, following_count, current_streak, longest_streak, play_streak, play_best_streak, call_streak, best_call_streak, calls_total, calls_correct, predict_points, predict_total, predict_correct, reputation, verification_type, verified_at, is_pro, pro_expires_at";

// Assembles the user's own data server-side and returns it as a download -
// no new table, just a read + JSON serialize. Matches the "aggregated
// preference intelligence" framing from the data-consent work: this is the
// raw personal-data export a user is always entitled to regardless of
// their consent tier.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const [{ data: profile }, { data: votes }, { data: comments }, { data: comparisons }, { data: preferenceDna }, { data: anonIds }, { data: birthdate }] =
    await Promise.all([
      supabase.from("profiles").select(EXPORTED_PROFILE).eq("id", user.id).single(),
      supabase.from("votes").select("comparison_id, option_id, created_at").eq("user_id", user.id),
      supabase.rpc("get_my_comments"),
      supabase
        .from("comparisons")
        .select("id, prompt, created_at, status")
        .eq("creator_id", user.id),
      supabase.from("preference_dna").select("breakdown, updated_at").eq("user_id", user.id).maybeSingle(),
      supabase.rpc("get_my_anonymous_comparison_ids"),
      supabase.rpc("get_my_birthdate"),
    ]);

  const anonymousIds = (anonIds ?? []) as unknown as string[];
  const { data: anonymousComparisons } = anonymousIds.length
    ? await supabase.from("comparisons").select("id, prompt, created_at, status").in("id", anonymousIds)
    : { data: [] };

  const payload = {
    exported_at: new Date().toISOString(),
    profile: { ...profile, birthdate },
    votes,
    comments,
    comparisons,
    anonymous_comparisons: anonymousComparisons,
    preference_dna: preferenceDna,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="this-or-that-export-${user.id}.json"`,
    },
  });
}
