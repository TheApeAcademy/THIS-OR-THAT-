import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteUrl";

export default function robots(): MetadataRoute.Robots {
  const base = SITE_URL.replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/d/", "/card/", "/explore", "/topic/", "/hashtag/", "/terms", "/privacy", "/guidelines"],
      disallow: ["/admin", "/api/", "/auth/", "/home", "/profile", "/notifications", "/saved", "/create", "/onboarding"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
