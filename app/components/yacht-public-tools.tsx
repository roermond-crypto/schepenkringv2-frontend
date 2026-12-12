"use client";

import Link from "next/link";
import { useState } from "react";
import { Columns3, MapPin, Share2 } from "lucide-react";
import { trackAnalytics } from "../analytics-tracking";
import { translator, type Locale } from "../i18n";
import { listingPath, metres, money, vesselName, type ListingCard } from "../marketplace";

type Compared = Pick<ListingCard, "id" | "slug" | "title" | "vessel_type" | "build_year" | "loa_cm" | "asking_price_minor" | "currency" | "location">;

/** Share, map and side-by-side comparison for a public yacht page; each action reports its declared analytics event (consent-gated in trackAnalytics). */
export function YachtPublicTools({ listing, related, locale }: { listing: Compared; related: Compared[]; locale: Locale }) {
  const t = translator(locale);
  const [comparing, setComparing] = useState(false);
  const [notice, setNotice] = useState("");
  const others = related.filter(item => item.id !== listing.id).slice(0, 3);
  const context = { listing_public_id: listing.id };
  async function share() {
    setNotice("");
    const url = location.origin + location.pathname;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: listing.title, url });
        trackAnalytics("yacht_shared", { ...context, cta_position: "native_share" });
      } else {
        await navigator.clipboard.writeText(url);
        setNotice(t({ nl: "Link gekopieerd.", en: "Link copied.", de: "Link kopiert.", fr: "Lien copié." }));
        trackAnalytics("yacht_shared", { ...context, cta_position: "copy_link" });
      }
    } catch (error) {
      // Closing the share sheet is not a failure; only report when copying really failed.
      if (!(error instanceof DOMException && error.name === "AbortError")) setNotice(t({ nl: "Delen is in deze browser niet gelukt. Kopieer de link uit de adresbalk.", en: "Sharing did not work in this browser. Copy the link from the address bar.", de: "Teilen hat in diesem Browser nicht funktioniert. Kopieren Sie den Link aus der Adresszeile.", fr: "Le partage n’a pas fonctionné dans ce navigateur. Copiez le lien depuis la barre d’adresse." }));
    }
  }
  const toggleCompare = () => {
    if (!comparing) trackAnalytics("compare_yachts", { ...context, result_count: others.length + 1 });
    setComparing(!comparing);
  };
  const rows: [string, (item: Compared) => string][] = [
    [t({ nl: "Vraagprijs", en: "Asking price", de: "Preis", fr: "Prix demandé" }), item => money(item.asking_price_minor, item.currency, locale) ?? t({ nl: "Op aanvraag", en: "On request", de: "Auf Anfrage", fr: "Sur demande" })],
    [t({ nl: "Lengte", en: "Length", de: "Länge", fr: "Longueur" }), item => metres(item.loa_cm, locale) ?? "—"],
    [t({ nl: "Bouwjaar", en: "Year built", de: "Baujahr", fr: "Année de construction" }), item => item.build_year ? String(item.build_year) : "—"],
    [t({ nl: "Type", en: "Type", de: "Typ", fr: "Type" }), item => vesselName(item.vessel_type, locale)],
    [t({ nl: "Ligplaats", en: "Location", de: "Liegeplatz", fr: "Emplacement" }), item => item.location ?? "—"],
  ];
  return <div className="ym-tools">
    <div className="ym-tools-row">
      <button type="button" className="ym-tool" onClick={() => void share()}><Share2 size={16} aria-hidden="true" />{t({ nl: "Delen", en: "Share", de: "Teilen", fr: "Partager" })}</button>
      {listing.location && <a className="ym-tool" href={"https://www.openstreetmap.org/search?query=" + encodeURIComponent(listing.location)} target="_blank" rel="noopener noreferrer" onClick={() => trackAnalytics("map_opened", context)}><MapPin size={16} aria-hidden="true" />{t({ nl: "Op kaart", en: "View on map", de: "Auf Karte", fr: "Voir sur la carte" })}</a>}
      {others.length > 0 && <button type="button" className="ym-tool" aria-expanded={comparing} aria-controls="ym-compare" onClick={toggleCompare}><Columns3 size={16} aria-hidden="true" />{comparing ? t({ nl: "Vergelijking sluiten", en: "Close comparison", de: "Vergleich schließen", fr: "Fermer la comparaison" }) : t({ nl: "Vergelijken", en: "Compare", de: "Vergleichen", fr: "Comparer" })}</button>}
    </div>
    {notice && <p className="ym-hint" role="status">{notice}</p>}
    {comparing && <div id="ym-compare" className="ym-compare">
      <table>
        <caption>{t({ nl: "Vergelijk met vergelijkbare jachten", en: "Compare with similar yachts", de: "Mit ähnlichen Yachten vergleichen", fr: "Comparer avec des yachts similaires" })}</caption>
        <thead><tr><th scope="col"><span className="sr-only">{t({ nl: "Kenmerk", en: "Feature", de: "Merkmal", fr: "Caractéristique" })}</span></th><th scope="col">{listing.title}</th>{others.map(item => <th scope="col" key={item.id}><Link href={listingPath(locale, item.slug)}>{item.title}</Link></th>)}</tr></thead>
        <tbody>{rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value(listing)}</td>{others.map(item => <td key={item.id}>{value(item)}</td>)}</tr>)}</tbody>
      </table>
    </div>}
  </div>;
}
