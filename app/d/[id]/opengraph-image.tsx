import { ImageResponse } from "next/og";
import { ShareCard, SHARE_CARD_SIZES, EMPTY_SHARE_CARD, loadShareCardData, shareCardFonts, toJpeg } from "@/lib/shareCard";
import { SITE_URL } from "@/lib/siteUrl";

export const alt = "This or That - a live debate";
export const size = SHARE_CARD_SIZES.og;
export const contentType = "image/jpeg";

// Generated fresh from the *current* vote split every time the link is
// unfurled, so the same preview doubles as a live results card.
export default async function ComparisonOgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const host = new URL(SITE_URL).host;
  const data = (await loadShareCardData(id, null, host)) ?? EMPTY_SHARE_CARD(host);
  const png = new ImageResponse(<ShareCard data={data} format="og" />, { ...size, fonts: await shareCardFonts() });
  return toJpeg(png, 300);
}
