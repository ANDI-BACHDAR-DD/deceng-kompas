import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Beacon } from "@/components/sos/beacon";
import { Dock } from "@/components/shell/dock";
import { Header } from "@/components/shell/header";
import { Runtime } from "@/components/shell/runtime";
import { Toast } from "@/components/shell/toast";
import { SITE } from "@/lib/site";
import "./globals.css";

const jakarta = localFont({ src: "../fonts/plus-jakarta-sans-latin-wght-normal.woff2", variable: "--font-jakarta", weight: "200 800", display: "swap" });
const jetbrains = localFont({ src: "../fonts/jetbrains-mono-latin-wght-normal.woff2", variable: "--font-jetbrains", weight: "100 800", display: "swap" });

const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: { default: `${SITE.name}: ${SITE.tagline.toLowerCase()}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.author.name, url: SITE.author.url }],
  creator: SITE.author.name,
  manifest: "/manifest.json",
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: SITE.short, statusBarStyle: "black" },
  // Coordinates look like phone numbers to some phones.
  formatDetection: { telephone: false },
  openGraph: { title: SITE.name, description: SITE.description, type: "website", siteName: SITE.name },
};

export const viewport: Viewport = { themeColor: "#000000", width: "device-width", initialScale: 1, viewportFit: "cover" };

// Before the first paint, so that eyes used to the dark never see a white letter.
const vision = `try{if(localStorage.getItem("deceng-kompas-vision")==="night")document.documentElement.dataset.vision="night"}catch{}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: vision }} />
        <a href="#content" className="fixed top-2 left-2 z-[60] -translate-y-16 rounded-lg bg-ink px-4 py-2 font-bold text-on-accent focus:translate-y-0">Skip to content</a>
        <Runtime />
        <Header />
        {children}
        <Dock />
        <Beacon />
        <Toast />
      </body>
    </html>
  );
}
