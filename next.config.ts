import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Share-card renderers read Inter from disk at runtime (lib/shareCard.tsx).
  outputFileTracingIncludes: {
    "/d/**": ["./assets/fonts/**"],
  },
  images: {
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
