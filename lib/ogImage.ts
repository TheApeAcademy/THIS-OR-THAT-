// Satori (next/og) fetches <img> itself, and one slow/broken image - or any
// format it can't decode, like WebP - fails the whole render. So every card
// image is fetched up front with a timeout and re-encoded to a downsized JPEG
// via sharp (next's own optional dependency); anything unusable becomes null
// so the caller can fall back to a plain tile.
export async function toOgDataUrl(url: string | null | undefined, maxSize = 1080): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > 6_000_000) return null;
    const svg = type === "image/svg+xml";
    if (!svg && !/^image\/(png|jpe?g|gif|webp|avif|heic|heif)$/.test(type)) return null;
    // Shrink before embedding: full-size uploads bloat the rendered card past
    // what WhatsApp will unfurl, and slow every render.
    try {
      const sharp = (await import("sharp")).default;
      // Avatar-builder avatars are SVG data URIs: rasterize them (Satori
      // can't draw an SVG <img> reliably) at a density big enough to stay sharp.
      const input = svg ? sharp(buf, { density: 288 }) : sharp(buf).rotate();
      const jpg = await input.resize(maxSize, maxSize, { fit: "inside", withoutEnlargement: !svg }).flatten({ background: "#1a1a1f" }).jpeg({ quality: 82 }).toBuffer();
      return `data:image/jpeg;base64,${jpg.toString("base64")}`;
    } catch {
      return /^image\/(png|jpe?g|gif)$/.test(type) ? `data:${type};base64,${buf.toString("base64")}` : null;
    }
  } catch {
    return null;
  }
}
