import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Share-card renderers read Inter from disk at runtime (lib/shareCard.tsx).
  outputFileTracingIncludes: {
    "/d/**": ["./assets/fonts/**"],
  },
  // Baseline hardening. No CSP yet: the 3D avatar SDK and Flutterwave load
  // third-party frames, so that one needs its own pass.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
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
