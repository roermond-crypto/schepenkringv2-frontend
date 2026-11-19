import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { PwaRegistration } from "./components/pwa-registration";
import { pwaBrand } from "./pwa-brand";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nautic Secure | Premium jachtmarktplaats en begeleid verkoopplatform",
  description:
    "Koop of verkoop je boot met HISWA-contracten, een onafhankelijke derdenrekening en begeleiding door NBMS-makelaars.",
  applicationName: pwaBrand.name,
};

export const viewport: Viewport = { themeColor: pwaBrand.color };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="nl">
      <body>{children}<PwaRegistration /></body>
    </html>
  );
}
