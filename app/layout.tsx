import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { PwaRegistration } from "./components/pwa-registration";
import { AnalyticsConsent } from "./components/analytics-consent";
import { YachtInteractionTracking } from "./components/yacht-analytics";
import { pwaBrand } from "./pwa-brand";
import { Instrument_Serif } from "next/font/google";
import "./globals.css";
import "./ui.css";

// Editorial display face for headlines (self-hosted by next/font at build time).
const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-display", display: "swap" });

// Canonical and hreflang URLs resolve against the production site unless NEXT_PUBLIC_SITE_URL says otherwise.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.NEXT_PUBLIC_PLATFORM_BRAND === "schepenkring" ? "https://www.schepenkring.nl" : "https://www.nauticsecure.nl");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: `Boot kopen en verkopen | ${pwaBrand.name} jachtmakelaars`,
  description:
    "Schepenkring jachtmakelaars: boten kopen en verkopen via acht vestigingen en verkoophavens in Nederland, met HISWA-voorwaarden en NBMS-makelaars.",
  applicationName: pwaBrand.name,
};

export const viewport: Viewport = { themeColor: pwaBrand.color };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="nl" className={display.variable}>
      <body>{children}<PwaRegistration /><AnalyticsConsent /><YachtInteractionTracking /></body>
    </html>
  );
}
