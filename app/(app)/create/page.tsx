import { createClient } from "@/lib/supabase/server";
import { CreateForm } from "@/components/CreateForm";

export const dynamic = "force-dynamic";

export default async function CreatePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("anonymous_mode, username").eq("id", user.id).single()
    : { data: null };
  const { data: categories } = await supabase
    .from("categories")
    .select("id, slug, label, emoji")
    .eq("is_active", true)
    .order("sort_order");

  return <CreateForm categories={categories ?? []} anonymousMode={!!me?.anonymous_mode} username={me?.username ?? null} />;
}
