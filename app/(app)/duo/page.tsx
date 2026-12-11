import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DuoPackPicker } from "@/components/duo/DuoPackPicker";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Duo test" };

export default async function DuoPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/duo");

  // "Make my own": the most-voted live two-sided debates to pick from.
  const { data } = await supabase
    .from("comparisons")
    .select("id, prompt")
    .eq("status", "active")
    .eq("visibility", "public")
    .eq("sensitive_content", false)
    .in("post_type", ["this_or_that", "yes_no"])
    .is("correct_side", null)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order("vote_count", { ascending: false })
    .limit(40);

  return <DuoPackPicker popular={(data ?? []).map((c) => ({ id: c.id, prompt: c.prompt ?? "" }))} />;
}
