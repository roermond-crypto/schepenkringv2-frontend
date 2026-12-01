import Link from "next/link";
import { YachtAnalytics } from "./yacht-analytics";
import { Anchor, ArrowUpRight, MapPin } from "lucide-react";
import { availabilityTone, imageProps, listingPath, listingStatus, metres, money, vesselName, type ListingCard } from "../marketplace";
import { translate, type Locale } from "../i18n";

export function ListingCards({ listings, locale = "nl", compact = false }: { listings: ListingCard[]; locale?: Locale; compact?: boolean }) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  return <div className={`yacht-market-grid ym-grid${compact ? " ym-grid-compact" : ""}`}><YachtAnalytics count={listings.length} listingIds={listings.map(listing => listing.id).join(",")} />{listings.map((listing, index) => {
    const image = listing.hero_image && imageProps(listing.hero_image, listing.title, locale);
    const href = listingPath(locale, listing.slug);
    const sold = listing.status === "sold";
    const facts = [listing.build_year ? String(listing.build_year) : null, metres(listing.loa_cm, locale), vesselName(listing.vessel_type, locale)].filter(Boolean);
    return <article className="ym-card" key={listing.id} data-analytics-listing={listing.id} style={{ ["--ym-i" as string]: index }}>
      <Link href={href} className="ym-card-media" tabIndex={-1} aria-hidden="true">
        {image?.src ? <img {...image} alt="" loading={index < 2 ? "eager" : "lazy"} sizes="(max-width: 680px) 100vw, (max-width: 1100px) 50vw, 33vw" /> : <span className="ym-card-placeholder"><Anchor size={34} /><span>{t("Foto volgt", "Photo coming soon", "Foto folgt", "Photo à venir")}</span></span>}
        <span className={`ym-pill ym-pill-${availabilityTone(listing.status)}`}><span className="ym-pill-dot" />{listingStatus(listing.status, locale)}</span>
        <span className="ym-card-go"><ArrowUpRight size={18} /></span>
      </Link>
      <div className="ym-card-body">
        <p className="ym-card-eyebrow">{[listing.make, listing.model].filter(Boolean).join(" · ")}</p>
        <h3 className="ym-card-title"><Link href={href}>{listing.title}</Link></h3>
        {facts.length > 0 && <ul className="ym-card-facts">{facts.map(fact => <li key={fact}>{fact}</li>)}</ul>}
        <div className="ym-card-foot">
          {listing.location ? <span className="ym-card-location"><MapPin size={14} aria-hidden="true" />{listing.location}</span> : <span />}
          <strong className="ym-card-price">{sold ? t("Verkocht", "Sold", "Verkauft", "Vendu") : money(listing.asking_price_minor, listing.currency, locale) ?? t("Prijs op aanvraag", "Price on request", "Preis auf Anfrage", "Prix sur demande")}</strong>
        </div>
      </div>
    </article>;
  })}</div>;
}
