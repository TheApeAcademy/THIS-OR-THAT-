import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Runs the caller's own uploaded images through the moderate-image edge
 * function. Throws a user-facing error if any are blocked (they've already
 * been deleted from storage). Non-storage URLs (e.g. stock photos) skip.
 */
export async function assertImagesAllowed(supabase: SupabaseClient, urls: (string | null | undefined)[]) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const own = urls.filter((u): u is string => !!u && !!base && u.startsWith(`${base}/storage/v1/object/public/`));
  if (own.length === 0) return;

  const { data, error } = await supabase.functions.invoke<{ ok: boolean; blocked: { url: string; reason: string }[] }>(
    "moderate-image",
    { body: { urls: own } }
  );
  if (error || !data) return; // fail open - reports and moderators backstop this
  if (data.blocked?.length) {
    throw new Error(
      "One of your images can't be posted - it looks like it breaks our Community Guidelines (no nudity, gore or hate imagery)."
    );
  }
}
