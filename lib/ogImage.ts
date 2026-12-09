// Satori (next/og) fetches <img> itself, and one slow/broken image - or any
// format it can't decode, like WebP - fails the whole render. So every card
// image is fetched up front with a timeout, WebP/AVIF is re-encoded to PNG
// via sharp (next's own optional dependency), and anything else unusable
// becomes null so the caller can fall back to a gradient.
export async function toOgDataUrl(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > 6_000_000) return null;
    if (/^image\/(png|jpe?g|gif)$/.test(type)) {
      return `data:${type};base64,${buf.toString("base64")}`;
    }
    if (/^image\/(webp|avif|heic|heif)$/.test(type)) {
      const sharp = (await import("sharp")).default;
      const png = await sharp(buf).resize(1080, 1080, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
      return `data:image/png;base64,${png.toString("base64")}`;
    }
    return null;
  } catch {
    return null;
  }
}
