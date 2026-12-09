// The public origin used for absolute URLs (link-preview images, shared
// links). NEXT_PUBLIC_SITE_URL wins when set; otherwise Vercel's own system
// variables, so a missing setting can't silently send WhatsApp/iMessage
// previews to http://localhost:3000 (which is what happened in production).
function resolveSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const vercelHost =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  if (vercelHost) return `https://${vercelHost}`;
  return "http://localhost:3000";
}

export const SITE_URL = resolveSiteUrl();
