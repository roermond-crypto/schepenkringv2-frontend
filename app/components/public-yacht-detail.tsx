import Link from "next/link";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { SaveMarketplace } from "./marketplace-account";
import { YachtVideoPlayer } from "./yacht-video-player";
import { publicListing, publicYachtData } from "../marketplace-public";
import type { ListingCard } from "../marketplace";
import { ListingCards } from "./marketplace-cards";
import { approvedListingPath, listingHref, marketplace } from "../marketplace";
import { ListingPresentation } from "./listing-presentation";
import { YachtAnalytics } from "./yacht-analytics";
import { PublicBuyerActions } from "./public-buyer-actions";
import "../nl/yacht-market.css";

type Props = { params: Promise<{slug: string}> };
const valid = (slug: string) => slug.length <= 191 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const {slug} = await params;
  const data = valid(slug) ? (await publicListing(slug)).payload?.data : undefined;
  if (!data || "redirect_to" in data) return { title: "Jacht", robots: {index: false, follow: false} };
  const {seo} = data;
  let metadataBase: URL | undefined;
  try { const url = new URL(seo.canonical_url); if (["https:", "http:"].includes(url.protocol)) metadataBase = new URL(url.origin); } catch { /* Retain the deployment's default metadata base for relative legacy URLs. */ }
  return {
    metadataBase,
    title: data.title, description: data.description ?? undefined, robots: seo.robots,
    alternates: { canonical: seo.canonical_url, languages: { ...seo.hreflang, nl: seo.hreflang.nl ?? seo.canonical_url, "x-default": seo.hreflang["x-default"] ?? seo.canonical_url } },
    openGraph: { title: data.title, description: data.description ?? undefined, url: seo.canonical_url, images: seo.open_graph.image ? [seo.open_graph.image] : undefined },
  };
}

export default async function YachtDetail({params}: Props) {
  const {slug} = await params;
  return renderYachtDetail(slug, listingHref(slug));
}

export async function renderYachtDetail(slug: string, requestedPath: string) {
  if (!valid(slug)) notFound();
  const {status, payload} = await publicListing(slug);
  if (status === 404) notFound();
  const data = payload?.data;
  if (status === 301 && data && "redirect_to" in data && valid(data.redirect_to) && data.redirect_to !== slug) {
    const current = (await publicListing(data.redirect_to)).payload?.data;
    const path = current && !("redirect_to" in current) ? approvedListingPath(current.seo.canonical_url) : null;
    permanentRedirect(path ?? listingHref(data.redirect_to));
  }
  if (!data || "redirect_to" in data) return <main id="inhoud" className="reference-width yacht-market"><h1>Jacht tijdelijk niet beschikbaar</h1><Link href={marketplace}>Terug naar het aanbod</Link></main>;
  const approvedPath = approvedListingPath(data.seo.canonical_url);
  if (approvedPath && approvedPath !== requestedPath) permanentRedirect(approvedPath);
  if (!approvedPath && requestedPath !== listingHref(slug)) permanentRedirect(listingHref(slug));
  const related = await publicYachtData<ListingCard[]>("?" + new URLSearchParams({make: data.yacht.make}));
  const relatedCards = related.payload?.data.filter(item => item.id !== data.id).slice(0, 3) ?? [];
  return <main id="inhoud" className="reference-home reference-interior">
    <article className="reference-width yacht-market" data-analytics-listing={data.id}>
      <YachtAnalytics listingId={data.id} />
      <Link className="text-link" href={marketplace}>Terug naar het aanbod</Link>
      <ListingPresentation data={data}>
      <YachtVideoPlayer slug={slug} locale="nl" />
      {data.status === "sold" ? <p>Dit jacht is verkocht.</p> : <PublicBuyerActions slug={slug} currency={data.currency} />}
      <SaveMarketplace listingId={data.id} />
      </ListingPresentation>
      {relatedCards.length > 0 && <section className="market-related"><p className="eyebrow">Verder ontdekken</p><h2>Ook interessant</h2><ListingCards listings={relatedCards} /></section>}
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(data.seo.schema_org).replaceAll("<", "\\u003c")}} />
    </article>
  </main>;
}
