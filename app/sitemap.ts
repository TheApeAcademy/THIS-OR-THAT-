import type { MetadataRoute } from "next";
import { createClient as createSupabase } from "@supabase/supabase-js";
import { SITE_URL } from "@/lib/siteUrl";

// Rebuilt hourly. Uses a plain anon client (no cookies) so it stays
// cacheable and only ever lists what a logged-out visitor can see.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE_URL.replace(/\/$/, "");
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/explore`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/guidelines`, changeFrequency: "yearly", priority: 0.2 },
  ];

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return entries;
  const supabase = createSupabase(url, key, { auth: { persistSession: false } });

  // Most-voted first: Google's sitemap limit is 50k URLs; stay well under.
  const { data: debates } = await supabase
    .from("comparisons")
    .select("id, created_at, vote_count")
    .eq("status", "active")
    .order("vote_count", { ascending: false })
    .limit(10000);
  for (const d of debates ?? []) {
    entries.push({
      url: `${base}/d/${d.id}`,
      lastModified: new Date(d.created_at),
      changeFrequency: "daily",
      priority: d.vote_count > 100 ? 0.8 : 0.6,
    });
  }
  return entries;
}
