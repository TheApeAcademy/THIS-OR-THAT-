import { loadCardImage, renderCardImage, type CardImageFormat } from "@/lib/cardImage";
import { toJpeg } from "@/lib/shareCard";
import { cardStyleOf } from "@/lib/cardStyles";

// GET /card/[slug]/image/story | post | og - the card's share images
// (Card v2 · Sharing). Public like the card page; see lib/cardImage.tsx for
// what they show. Download adds ?download=1.
const FORMATS: CardImageFormat[] = ["story", "post", "og"];

export async function GET(req: Request, { params }: { params: Promise<{ slug: string; format: string }> }) {
  const { slug, format } = await params;
  if (!FORMATS.includes(format as CardImageFormat)) return new Response("Not found", { status: 404 });
  const url = new URL(req.url);
  const loaded = await loadCardImage(slug, url.host, format as CardImageFormat);
  if (!loaded) return new Response("Not found", { status: 404 });
  // The share sheet previews a look before the owner saves it.
  const style = url.searchParams.get("style");
  if (style) loaded.style = cardStyleOf(style);
  const res = await toJpeg(await renderCardImage(loaded, format as CardImageFormat), 300);
  if (url.searchParams.get("download")) {
    res.headers.set("Content-Disposition", `attachment; filename="${loaded.data.username}-card-${format}.jpg"`);
  }
  return res;
}
