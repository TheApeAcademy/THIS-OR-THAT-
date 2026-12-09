import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OnboardingFlow } from "@/components/OnboardingFlow";
import { AgeGateOnly } from "@/components/AgeGateOnly";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : undefined;

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed_at, age_verified_at")
    .eq("id", user.id)
    .single();

  // Accounts that finished onboarding before the age gate existed only
  // see the gate, once.
  if (profile?.onboarding_completed_at) {
    if (profile.age_verified_at) redirect(safeNext ?? "/home");
    return <AgeGateOnly next={safeNext} />;
  }

  const { data: categories } = await supabase
    .from("categories")
    .select("id, slug, label, emoji")
    .eq("is_active", true)
    .order("sort_order");

  return <OnboardingFlow categories={categories ?? []} next={next} ageVerified={!!profile?.age_verified_at} />;
}
