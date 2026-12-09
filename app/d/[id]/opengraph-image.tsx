import { ImageResponse } from "next/og";
import { ShareCard, SHARE_CARD_SIZES, loadShareCardData, shareCardFonts } from "@/lib/shareCard";
import { SITE_URL } from "@/lib/siteUrl";

export const alt = "This or That - a live debate";
export const size = SHARE_CARD_SIZES.og;
export const contentType = "image/png";

// Generated fresh from the *current* vote split every time the link is
// unfurled, so the same preview doubles as a live results card.
export default async function ComparisonOgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = (await loadShareCardData(id, null, new URL(SITE_URL).host)) ?? {
    heading: "This or That",
    total: 0,
    options: [],
    pickId: null,
    host: new URL(SITE_URL).host,
  };
  return new ImageResponse(<ShareCard data={data} format="og" />, { ...size, fonts: await shareCardFonts() });
}
