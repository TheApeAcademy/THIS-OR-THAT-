import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { ClientErrorReporter } from "@/components/ClientErrorReporter";
import { Analytics } from "@vercel/analytics/next";
import { SplashScreen } from "@/components/SplashScreen";
import "./globals.css";
import { SITE_URL } from "@/lib/siteUrl";

// Self-hosted, so a build never depends on Google Fonts being reachable.
const sans = localFont({ src: "../assets/fonts/web/instrument-sans-latin-wght-normal.woff2", weight: "400 700", variable: "--font-instrument-sans", display: "swap" });
const serif = localFont({
  src: [
    { path: "../assets/fonts/web/instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../assets/fonts/web/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-instrument-serif",
  display: "swap",
});
const mono = localFont({ src: "../assets/fonts/web/geist-mono-latin-wght-normal.woff2", weight: "100 900", variable: "--font-geist-mono", display: "swap" });
const display = localFont({ src: "../assets/fonts/web/bricolage-grotesque-latin-wght-normal.woff2", weight: "200 800", variable: "--font-bricolage", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "This or That",
    template: "%s",
  },
  description: "Every choice tells a story.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "This or That",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${sans.variable} ${serif.variable} ${mono.variable} ${display.variable}`} suppressHydrationWarning>
      <body className="h-full">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <SplashScreen />
          {children}
          <ServiceWorkerRegister />
          <ClientErrorReporter />
          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  );
}
