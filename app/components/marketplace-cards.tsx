import Link from "next/link";
import { imageProps, listingHref, listingStatus, metres, money, vesselName, type ListingCard } from "../marketplace";

export function ListingCards({ listings }: { listings: ListingCard[] }) {
  return <div className="yacht-market-grid">{listings.map(listing => {
    const image = listing.hero_image && imageProps(listing.hero_image, listing.title);
    return <article className="discovery-card yacht-market-card" key={listing.id}>
      {image?.src && <img {...image} loading="lazy" sizes="(max-width: 680px) 100vw, (max-width: 950px) 50vw, 33vw" />}
      <div className="journey-content">
        <p className="eyebrow">{listingStatus(listing.status)}</p>
        <h2><Link href={listingHref(listing.slug)}>{listing.title}</Link></h2>
        <p>{[vesselName(listing.vessel_type), listing.build_year, metres(listing.loa_cm), listing.location].filter(Boolean).join(" · ")}</p>
        {listing.status !== "sold" && <strong>{money(listing.asking_price_minor, listing.currency) ?? "Prijs op aanvraag"}</strong>}
      </div>
    </article>;
  })}</div>;
}
