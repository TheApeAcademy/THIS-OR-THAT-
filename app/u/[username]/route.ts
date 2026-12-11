import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// /u/[username] - a person's public page is their card; this resolves the
// username to the card's share link so any name in the app can link to it.
export async function GET(req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("id").ilike("username", username.replace(/[%_\\]/g, "")).maybeSingle();
  if (!profile) return NextResponse.redirect(new URL("/discover", req.url));
  const { data: card } = await supabase.from("cards").select("share_slug").eq("user_id", profile.id).maybeSingle();
  if (!card) return NextResponse.redirect(new URL("/discover", req.url));
  return NextResponse.redirect(new URL(`/card/${card.share_slug}`, req.url));
}
