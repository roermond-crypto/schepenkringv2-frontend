import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { Locale } from "../i18n";
import { soldListings } from "./sk-api";
import { SkYachtCards } from "./sk-yacht-cards";

const copy = {
  nl: { title: "Recent verkocht via Schepenkring", count: "{n} verkochte boten", none: "Er staan op dit moment geen verkochte boten in het openbare archief.", more: "Oudere verkochte boten", first: "Recentere verkochte boten", error: "Het archief is tijdelijk niet beschikbaar. Probeer het later opnieuw.", sell: "Ook uw boot verkopen?" },
  en: { title: "Recently sold through Schepenkring", count: "{n} sold boats", none: "There are currently no sold boats in the public archive.", more: "Older sold boats", first: "More recently sold", error: "The archive is temporarily unavailable. Please try again later.", sell: "Selling your boat too?" },
  de: { title: "Kürzlich über Schepenkring verkauft", count: "{n} verkaufte Boote", none: "Derzeit sind keine verkauften Boote im öffentlichen Archiv.", more: "Ältere verkaufte Boote", first: "Kürzlich verkaufte Boote", error: "Das Archiv ist vorübergehend nicht verfügbar. Bitte versuchen Sie es später erneut.", sell: "Möchten Sie Ihr Boot auch verkaufen?" },
  fr: { title: "Récemment vendus via Schepenkring", count: "{n} bateaux vendus", none: "Il n’y a actuellement aucun bateau vendu dans l’archive publique.", more: "Bateaux vendus plus anciens", first: "Vendus plus récemment", error: "L’archive est momentanément indisponible. Réessayez plus tard.", sell: "Vous vendez aussi votre bateau ?" },
} as const;

const PAGE = 24;
const cursorOk = (value: unknown): value is string => typeof value === "string" && value.length <= 500 && /^[A-Za-z0-9_=-]+$/.test(value);

/** Sold archive: GET /public/listings?status=sold, newest first, 24 per page; the API cursor travels in the URL (?vanaf=). */
export async function SkSoldArchive({ locale, from }: { locale: Locale; from?: string }) {
  const c = copy[locale];
  const { listings: sold, next: cursor, prev, total, failed } = await soldListings(cursorOk(from) ? from : undefined, PAGE);
  const base = `/${locale}/verkochte-boten`;
  return <section className="sk-section-tight" aria-labelledby="sk-sold"><div className="sk-wrap">
    <header className="sk-head"><div><h2 id="sk-sold" className="sk-h2">{c.title}</h2>{!failed && sold.length > 0 && <p className="sk-lead" role="status">{c.count.replace("{n}", String(total ?? sold.length))}</p>}</div></header>
    {failed ? <p role="alert" className="sk-muted">{c.error}</p> : sold.length ? <SkYachtCards listings={sold} locale={locale} /> : <p className="sk-muted">{c.none}</p>}
    <nav className="sk-actions" style={{ marginTop: 28 }} aria-label={c.title}>
      {from && <Link className="sk-btn sk-btn-outline" href={prev ? `${base}?vanaf=${encodeURIComponent(prev)}` : base} rel="prev">{c.first}<ArrowRight size={16} aria-hidden="true" /></Link>}
      {cursor && <Link className="sk-btn sk-btn-navy" href={`${base}?vanaf=${encodeURIComponent(cursor)}`} rel="next">{c.more}<ArrowRight size={16} aria-hidden="true" /></Link>}
      <Link className="sk-btn sk-btn-outline" href={`/${locale}/verkopen/start`}>{c.sell}<ArrowRight size={16} aria-hidden="true" /></Link>
    </nav>
  </div></section>;
}
