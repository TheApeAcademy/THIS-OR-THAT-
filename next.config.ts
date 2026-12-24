import type { NextConfig } from "next";

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "https://*.supabase.co";
const AVATURN = "https://*.avaturn.me https://*.avaturn.dev";
const FLUTTERWAVE = "https://*.flutterwave.com https://*.f4b-flutterwave.com https://*.ravepay.co";

// Limits where scripts, frames and requests may go. Inline scripts stay
// allowed: Next writes them into every page, and nonces would rule out
// static pages. Not yet tried against live Flutterwave or Avaturn: if either
// is blocked once its key is set, the browser console names the host to add.
const CSP = [
  "default-src 'self'",
  // wasm: the 3D avatar's mesh decoder.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://checkout.flutterwave.com https://www.gstatic.com/draco/${process.env.NODE_ENV === "development" ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:" + (supabase.startsWith("http:") ? ` ${supabase}` : ""),
  `media-src 'self' data: blob: ${supabase}`,
  "font-src 'self' data:",
  `connect-src 'self' data: blob: ${supabase} ${supabase.replace(/^http/, "ws")} https://www.gstatic.com/draco/ ${AVATURN} ${FLUTTERWAVE}`,
  `frame-src 'self' ${AVATURN} ${FLUTTERWAVE}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // Share-card renderers read Inter from disk at runtime (lib/shareCard.tsx).
  outputFileTracingIncludes: {
    "/d/**": ["./assets/fonts/**"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: CSP },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(), payment=(self), camera=(self \"https://*.avaturn.me\"), microphone=(self)" },
        ],
      },
    ];
  },
  images: {
    // Straight from Supabase's CDN. Vercel's free image optimisation ran out in
    // December and answered 402 for every photo it hadn't already cached, which
    // left polls blank. Uploads are capped at 8 MiB and stock photos are small.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "loremflickr.com",
      },
    ],
  },
};

export default nextConfig;
