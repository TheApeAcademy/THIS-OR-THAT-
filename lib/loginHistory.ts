import { createHash } from "node:crypto";
import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { deviceLabelFromUserAgent } from "@/lib/deviceLabel";

/**
 * Best-effort login-history entry: never blocks the sign-in it's logging.
 * Pass the client that just signed in, so the row is written as that user.
 */
export async function recordLogin(supabase: SupabaseClient<Database>, userId: string) {
  try {
    const hdrs = await headers();
    const userAgent = hdrs.get("user-agent");
    const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();

    await supabase.from("user_sessions").insert({
      user_id: userId,
      device_label: deviceLabelFromUserAgent(userAgent),
      user_agent: userAgent,
      ip_hash: ip ? createHash("sha256").update(ip).digest("hex") : null,
    });
  } catch {
    // Login history is a nice-to-have, not a login gate.
  }
}
