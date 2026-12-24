import { NextResponse } from "next/server";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// The photo backfill and the AI calls can be slow.
export const maxDuration = 300;

// Only functions a signed-in person calls from the browser. Anything else
// (webhooks, scheduled jobs, account deletion) stays unreachable from here.
const ALLOWED = new Set([
  "ask-profile-question",
  "backfill-stock-images",
  "debate-ai-opinion",
  "generate-backup-codes",
  "improve-question",
  "search-stock-images",
  "summarize-profile-answers",
  "tell-me-about-me",
  "translate-content",
  "verify-backup-code",
  "webauthn-register-options",
  "webauthn-register-verify",
]);

export async function POST(request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!ALLOWED.has(name)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response;
    const detail = await res.json().catch(() => ({ error: "Something went wrong. Try again." }));
    return NextResponse.json(detail, { status: res.status });
  }
  if (error) return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 502 });
  return NextResponse.json(data);
}
