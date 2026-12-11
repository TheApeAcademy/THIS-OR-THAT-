import { headers } from "next/headers";
import { loadCardImage, renderCardImage, CARD_IMAGE_SIZES } from "@/lib/cardImage";

// The link preview WhatsApp / X / iMessage unfurl for a card: the person's
// real photo, name, archetype and top tastes (Card v2 · Link preview).
export const alt = "This or That taste card";
export const size = CARD_IMAGE_SIZES.og;
export const contentType = "image/png";

export default async function CardOgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const host = (await headers()).get("host") ?? "thisorthat.app";
  const loaded = await loadCardImage(slug, host, "og");
  if (!loaded) {
    return new Response("Not found", { status: 404 });
  }
  return renderCardImage(loaded, "og");
}
