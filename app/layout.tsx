import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nautic Secure | Premium jachtmarktplaats en begeleid verkoopplatform",
  description:
    "Koop of verkoop je boot met HISWA-contracten, een onafhankelijke derdenrekening en begeleiding door NBMS-makelaars.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="nl">
      <body>{children}</body>
    </html>
  );
}
