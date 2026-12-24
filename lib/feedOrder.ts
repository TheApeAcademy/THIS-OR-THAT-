import type { createClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

/**
 * For You ordering. If the ranking query fails, fall back to the newest live
 * polls you haven't voted on, so a database error never shows up as an
 * empty "You've seen it all" feed.
 */
export async function getFeedOrderIds(
  supabase: SupabaseClient,
  userId: string | null,
  limit: number,
  exclude: string[] = []
): Promise<string[]> {
  const { data, error } = await supabase.rpc("get_feed_order", {
    p_user_id: userId ?? undefined,
    p_limit: limit,
    p_exclude: exclude,
  });
  if (!error) return (data ?? []).map((r) => r.comparison_id);

  console.error("get_feed_order failed, using newest polls instead", error.message);
  const [{ data: recent, error: recentError }, { data: voted }] = await Promise.all([
    supabase
      .from("comparisons")
      .select("id, expires_at")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(Math.min(limit + exclude.length + 200, 1000)),
    userId
      ? supabase.from("votes").select("comparison_id").eq("user_id", userId).limit(5000)
      : Promise.resolve({ data: [] as { comparison_id: string }[] }),
  ]);
  // Both failed: that's an outage, not an empty feed.
  if (recentError) throw new Error(`Feed failed to load: ${recentError.message}`);
  const skip = new Set([...exclude, ...(voted ?? []).map((v) => v.comparison_id)]);
  const now = new Date().toISOString();
  return (recent ?? [])
    .filter((c) => !skip.has(c.id) && (!c.expires_at || c.expires_at > now))
    .slice(0, limit)
    .map((c) => c.id);
}
