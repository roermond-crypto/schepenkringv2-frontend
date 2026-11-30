import Link from "next/link";
import { YachtAnalytics } from "./yacht-analytics";
import { Anchor, MapPin } from "lucide-react";
import { imageProps, listingPath, listingStatus, metres, money, vesselName, type ListingCard } from "../marketplace";
import { translate, type Locale } from "../i18n";

export function ListingCards({ listings, locale = "nl" }: { listings: ListingCard[]; locale?: Locale }) {
  return <div className="yacht-market-grid"><YachtAnalytics count={listings.length} listingIds={listings.map(listing => listing.id).join(",")} />{listings.map(listing => {
    const image = listing.hero_image && imageProps(listing.hero_image, listing.title, locale);
    const href = listingPath(locale, listing.slug);
    return <article className="discovery-card yacht-market-card" key={listing.id} data-analytics-listing={listing.id}>
      <Link href={href} className="market-card-image" tabIndex={-1} aria-hidden="true">{image?.src ? <img {...image} alt="" loading="lazy" sizes="(max-width: 680px) 100vw, (max-width: 950px) 50vw, 33vw" /> : <div className="market-image-placeholder"><Anchor size={42} /><span>{translate(locale, { nl: "Foto volgt", en: "Photo coming soon", de: "Foto folgt" })}</span></div>}<span className="market-status">{listingStatus(listing.status, locale)}</span></Link>
      <div className="journey-content">
        <p className="eyebrow">{[listing.make, listing.model].filter(Boolean).join(" · ")}</p>
        <h2><Link href={href}>{listing.title}</Link></h2>
        <p className="market-card-facts">{[listing.build_year ?? translate(locale, { nl: "Bouwjaar onbekend", en: "Build year unknown", de: "Baujahr unbekannt" }), metres(listing.loa_cm, locale), vesselName(listing.vessel_type, locale)].filter(Boolean).join(" · ")}</p>
        {listing.location && <p className="market-card-location"><MapPin size={15} aria-hidden="true" />{listing.location}</p>}
        {listing.status !== "sold" && <strong>{money(listing.asking_price_minor, listing.currency, locale) ?? translate(locale, { nl: "Prijs op aanvraag", en: "Price on request", de: "Preis auf Anfrage" })}</strong>}
      </div>
    </article>;
  })}</div>;
}
