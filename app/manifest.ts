import type { MetadataRoute } from "next";

// Shared links open in the installed app, Twitter-style: on Android, Chrome
// hands any link inside `scope` (every /d/, /card/, /comparison/ link) to
// the installed app instead of a browser tab. launch_handler reuses an
// open app window rather than stacking new ones; handle_links is the newer
// explicit opt-in (not in Next's type yet, hence the cast). iOS doesn't let
// home-screen web apps claim links; that needs a native app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    scope: "/",
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
    ...({ handle_links: "preferred" } as Record<string, string>),
    name: "This or That",
    short_name: "This or That",
    description: "Every choice tells a story.",
    start_url: "/home",
    display: "standalone",
    orientation: "portrait",
    background_color: "#05070d",
    theme_color: "#0066ff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
