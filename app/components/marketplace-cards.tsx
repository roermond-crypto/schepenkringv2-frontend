import Link from "next/link";
import { YachtAnalytics } from "./yacht-analytics";
import { Anchor, MapPin } from "lucide-react";
import { imageProps, listingHref, listingStatus, metres, money, vesselName, type ListingCard } from "../marketplace";

export function ListingCards({ listings }: { listings: ListingCard[] }) {
  return <div className="yacht-market-grid"><YachtAnalytics count={listings.length} listingIds={listings.map(listing => listing.id).join(",")} />{listings.map(listing => {
    const image = listing.hero_image && imageProps(listing.hero_image, listing.title);
    return <article className="discovery-card yacht-market-card" key={listing.id} data-analytics-listing={listing.id}>
      <Link href={listingHref(listing.slug)} className="market-card-image" tabIndex={-1} aria-hidden="true">{image?.src ? <img {...image} alt="" loading="lazy" sizes="(max-width: 680px) 100vw, (max-width: 950px) 50vw, 33vw" /> : <div className="market-image-placeholder"><Anchor size={42} /><span>Foto volgt</span></div>}<span className="market-status">{listingStatus(listing.status)}</span></Link>
      <div className="journey-content">
        <p className="eyebrow">{[listing.make, listing.model].filter(Boolean).join(" · ")}</p>
        <h2><Link href={listingHref(listing.slug)}>{listing.title}</Link></h2>
        <p className="market-card-facts">{[listing.build_year ?? "Bouwjaar onbekend", metres(listing.loa_cm), vesselName(listing.vessel_type)].filter(Boolean).join(" · ")}</p>
        {listing.location && <p className="market-card-location"><MapPin size={15} aria-hidden="true" />{listing.location}</p>}
        {listing.status !== "sold" && <strong>{money(listing.asking_price_minor, listing.currency) ?? "Prijs op aanvraag"}</strong>}
      </div>
    </article>;
  })}</div>;
}
