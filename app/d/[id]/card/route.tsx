import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { ShareCard, SHARE_CARD_SIZES, loadShareCardData, shareCardFonts } from "@/lib/shareCard";

// GET /d/[id]/card?pick=<optionId> - the 9:16 story image a user posts to
// WhatsApp Status / Snapchat / IG Stories. `pick` is opt-in and only ever
// added by the sharer themselves, so a private vote never leaks here.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pick = request.nextUrl.searchParams.get("pick");
  const data = await loadShareCardData(id, pick, request.nextUrl.host);
  if (!data) return new Response("Not found", { status: 404 });

  return new ImageResponse(<ShareCard data={data} format="story" />, {
    ...SHARE_CARD_SIZES.story,
    fonts: await shareCardFonts(),
    headers: { "Cache-Control": "public, max-age=60, s-maxage=60" },
  });
}
