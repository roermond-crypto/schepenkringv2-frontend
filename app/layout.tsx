import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { PwaRegistration } from "./components/pwa-registration";
import { AnalyticsConsent } from "./components/analytics-consent";
import { YachtInteractionTracking } from "./components/yacht-analytics";
import { pwaBrand } from "./pwa-brand";
import "./globals.css";

// Canonical and hreflang URLs resolve against the production site unless NEXT_PUBLIC_SITE_URL says otherwise.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.NEXT_PUBLIC_PLATFORM_BRAND === "schepenkring" ? "https://www.schepenkring.nl" : "https://www.nauticsecure.nl");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: `${pwaBrand.name} | Premium jachtmarktplaats en begeleid verkoopplatform`,
  description:
    "Koop of verkoop je boot met HISWA-contracten, een onafhankelijke derdenrekening en begeleiding door NBMS-makelaars.",
  applicationName: pwaBrand.name,
};

export const viewport: Viewport = { themeColor: pwaBrand.color };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="nl">
      <body>{children}<PwaRegistration /><AnalyticsConsent /><YachtInteractionTracking /></body>
    </html>
  );
}
