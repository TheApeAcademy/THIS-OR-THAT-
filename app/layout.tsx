import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { ClientErrorReporter } from "@/components/ClientErrorReporter";
import { Analytics } from "@vercel/analytics/next";
import { SplashScreen } from "@/components/SplashScreen";
import "./globals.css";
import { SITE_URL } from "@/lib/siteUrl";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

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
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#05070d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${inter.variable}`} suppressHydrationWarning>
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
