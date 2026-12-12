import { Anchor, MapPin } from "lucide-react";
import Link from "next/link";
import type { Locale } from "../i18n";
import { imageProps, listingPath, metres, money, vesselName, type ListingCard } from "../marketplace";

const copy = {
  nl: { onRequest: "Prijs op aanvraag", underOffer: "Onder bod", sold: "Verkocht" },
  en: { onRequest: "Price on request", underOffer: "Under offer", sold: "Sold" },
  de: { onRequest: "Preis auf Anfrage", underOffer: "Unter Angebot", sold: "Verkauft" },
  fr: { onRequest: "Prix sur demande", underOffer: "Sous offre", sold: "Vendu" },
} as const;

/** Yacht cards in the Schepenkring style (same markup as the home page), always from API listing cards. */
export function SkYachtCards({ listings, locale }: { listings: ListingCard[]; locale: Locale }) {
  const c = copy[locale];
  return <div className="sk-yachts">{listings.map(listing => {
    const image = listing.hero_image ? imageProps(listing.hero_image, listing.title, locale) : undefined;
    const sold = listing.status === "sold";
    const price = sold ? c.sold : money(listing.asking_price_minor, listing.currency, locale) ?? c.onRequest;
    const badge = sold ? [c.sold, "sk-badge-grey"] : listing.status === "reserved" ? [c.underOffer, "sk-badge-amber"] : undefined;
    return <article className="sk-yacht" key={listing.id}>
      <div className="sk-yacht-media">{badge && <span className={`sk-badge ${badge[1]}`}>{badge[0]}</span>}
        {image?.src ? <img src={image.src} srcSet={image.srcSet} sizes="(max-width: 720px) 84vw, (max-width: 1180px) 33vw, 320px" alt={image.alt} loading="lazy" fetchPriority="low" decoding="async" /> : <span className="sk-yacht-placeholder"><Anchor size={30} aria-hidden="true" /></span>}</div>
      <div className="sk-yacht-body">
        <h3><Link href={listingPath(locale, listing.slug)}>{listing.title}</Link></h3>
        <p className="sk-yacht-facts">{[listing.build_year, metres(listing.loa_cm, locale), vesselName(listing.vessel_type, locale)].filter(Boolean).join(" · ")}</p>
        <div className="sk-yacht-foot"><span className="sk-yacht-price">{price}</span>{listing.location && <span className="sk-yacht-place"><MapPin size={13} aria-hidden="true" />{listing.location}</span>}</div>
      </div>
    </article>;
  })}</div>;
}
