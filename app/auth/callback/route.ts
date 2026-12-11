import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const raw = searchParams.get("next");
  // Same-origin paths only: "@evil.com" or "//evil.com" appended to the
  // origin would otherwise send a freshly signed-in user off-site.
  const next = raw && /^\/(?![/\\])/.test(raw) ? raw : null;

  if (code) {
    const supabase = await createClient();
    await supabase.auth.exchangeCodeForSession(code);
  }

  return NextResponse.redirect(`${origin}${next ?? "/onboarding"}`);
}
