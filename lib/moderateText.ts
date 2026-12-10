import type { SupabaseClient } from "@supabase/supabase-js";

const REASONS: Record<string, string> = {
  hate: "hate speech",
  threats: "threats or violence",
  sexual: "sexual content",
  harassment: "harassment or personal info",
  spam: "spam",
};

/**
 * Screens text through the moderate-text edge function. Returns a
 * user-facing error string if blocked, null if fine. Fails open (returns
 * null) on any error or timeout - reports and moderators backstop it.
 */
export async function checkTextAllowed(supabase: SupabaseClient, texts: (string | null | undefined)[]): Promise<string | null> {
  const clean = texts.filter((t): t is string => !!t && t.trim().length > 0);
  if (clean.length === 0) return null;
  try {
    const result = await Promise.race([
      supabase.functions.invoke<{ allowed: boolean; category?: string }>("moderate-text", { body: { texts: clean } }),
      new Promise<null>((r) => setTimeout(() => r(null), 9000)),
    ]);
    if (!result || result.error || !result.data) return null;
    if (result.data.allowed === false) {
      const why = REASONS[result.data.category ?? ""] ?? "something our Community Guidelines don't allow";
      return `That can't be posted - it looks like ${why}. Trash talk is fine, attacks aren't.`;
    }
    return null;
  } catch {
    return null;
  }
}
