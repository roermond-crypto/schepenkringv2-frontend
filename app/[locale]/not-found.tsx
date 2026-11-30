"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Anchor } from "lucide-react";
import { translator, type Locale } from "../i18n";
import "../yacht-market.css";

/** Branded 404 inside the public site chrome, in the language of the requested URL. */
export default function NotFound() {
  const segment = usePathname()?.split("/")[1];
  const locale: Locale = segment === "en" || segment === "de" ? segment : "nl";
  const t = translator(locale);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  return <main id="inhoud" className="reference-home reference-interior">
    <section className="reference-width yacht-market">
      <div className="market-state" role="status" style={{ margin: "72px auto", maxWidth: 560 }}>
        <Anchor size={36} aria-hidden="true" />
        <p className="eyebrow">404</p>
        <h1 style={{ fontSize: "clamp(28px, 4vw, 40px)", margin: "8px 0 12px" }}>{t({ nl: "Deze pagina bestaat niet (meer)", en: "This page does not exist (anymore)", de: "Diese Seite gibt es nicht (mehr)" })}</h1>
        <p>{t({ nl: "Het jacht is mogelijk verkocht of uit het aanbod gehaald, of de link is niet juist.", en: "The yacht may have been sold or withdrawn, or the link is not correct.", de: "Die Yacht wurde möglicherweise verkauft oder aus dem Angebot genommen, oder der Link ist nicht korrekt." })}</p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginTop: 20 }}>
          <Link href={`/${locale}/yachts`} className="button button-primary">{t({ nl: "Bekijk het aanbod", en: "Browse yachts", de: "Yachten ansehen" })}</Link>
          <Link href={`/${locale}`} className="button button-outline">{t({ nl: "Naar de homepage", en: "Go to the homepage", de: "Zur Startseite" })}</Link>
        </div>
      </div>
    </section>
  </main>;
}
