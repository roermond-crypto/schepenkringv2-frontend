"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { isUiLocale, translator } from "../../../i18n";
import "../../../yacht-market.css";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const { locale: raw } = useParams<{ locale: string }>();
  const locale = isUiLocale(raw) ? raw : "nl";
  const t = translator(locale);
  return <main id="inhoud" className="ym-page"><div className="ym-shell" style={{ paddingBlock: "4rem" }}><div className="ym-empty" role="alert">
    <h1>{t({ nl: "Het aanbod kon niet worden geladen", en: "The listings could not be loaded", de: "Das Angebot konnte nicht geladen werden", fr: "Les annonces n’ont pas pu être chargées" })}</h1>
    <p>{t({ nl: "Probeer het opnieuw of ga terug naar de jachtcollectie.", en: "Try again or go back to the yacht collection.", de: "Versuchen Sie es erneut oder kehren Sie zur Yachtkollektion zurück.", fr: "Réessayez ou revenez à la collection de yachts." })}</p>
    <div className="yacht-market-actions"><button type="button" className="ym-btn ym-btn-primary" onClick={reset}>{t({ nl: "Opnieuw proberen", en: "Try again", de: "Erneut versuchen", fr: "Réessayer" })}</button><Link href={`/${locale}/yachts`} className="ym-btn ym-btn-ghost">{t({ nl: "Alle jachten", en: "All yachts", de: "Alle Yachten", fr: "Tous les yachts" })}</Link></div>
  </div></div></main>;
}
