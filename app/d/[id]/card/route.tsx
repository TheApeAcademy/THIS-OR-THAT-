import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { ShareCard, SHARE_CARD_SIZES, loadShareCardData, shareCardFonts, toJpeg, type ShareCardMood } from "@/lib/shareCard";

// GET /d/[id]/card?pick=<optionId> - the 9:16 story image a user posts to
// WhatsApp Status / Snapchat / IG Stories. `pick` is opt-in and only ever
// added by the sharer themselves, so a private vote never leaks here.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pick = request.nextUrl.searchParams.get("pick");
  // ?mood=called|team: result shares from the win reveal. Settled polls only.
  const moodParam = request.nextUrl.searchParams.get("mood");
  const mood: ShareCardMood = moodParam === "called" || moodParam === "team" ? moodParam : null;
  const data = await loadShareCardData(id, pick, request.nextUrl.host, mood);
  if (!data) return new Response("Not found", { status: 404 });

  const png = new ImageResponse(<ShareCard data={data} format="story" />, { ...SHARE_CARD_SIZES.story, fonts: await shareCardFonts() });
  return toJpeg(png, 60);
}
