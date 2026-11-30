import Link from "next/link";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { SaveMarketplace } from "./marketplace-account";
import { YachtVideoPlayer } from "./yacht-video-player";
import { publicListing, publicYachtData } from "../marketplace-public";
import type { ListingCard } from "../marketplace";
import { ListingCards } from "./marketplace-cards";
import { approvedListingPath, listingPath, marketplacePath } from "../marketplace";
import { translate, type Locale } from "../i18n";
import { ListingPresentation } from "./listing-presentation";
import { YachtAnalytics } from "./yacht-analytics";
import { PublicBuyerActions } from "./public-buyer-actions";
import "../yacht-market.css";

type Props = { params: Promise<{slug: string}> };
const valid = (slug: string) => slug.length <= 191 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);

export async function generateMetadata({ params, locale = "nl" }: Props & { locale?: Locale }): Promise<Metadata> {
  const {slug} = await params;
  const data = valid(slug) ? (await publicListing(slug)).payload?.data : undefined;
  if (!data || "redirect_to" in data) return { title: translate(locale, { nl: "Jacht", en: "Yacht", de: "Yacht" }), robots: {index: false, follow: false} };
  const {seo} = data;
  let metadataBase: URL | undefined;
  try { const url = new URL(seo.canonical_url); if (["https:", "http:"].includes(url.protocol)) metadataBase = new URL(url.origin); } catch { /* Retain the deployment's default metadata base for relative legacy URLs. */ }
  return {
    metadataBase,
    title: data.title, description: data.description ?? undefined, robots: seo.robots,
    alternates: { canonical: seo.canonical_url, languages: { ...seo.hreflang, nl: seo.hreflang.nl ?? seo.canonical_url, en: seo.hreflang.en ?? listingPath("en", slug), de: seo.hreflang.de ?? listingPath("de", slug), "x-default": seo.hreflang["x-default"] ?? seo.canonical_url } },
    openGraph: { title: data.title, description: data.description ?? undefined, url: seo.canonical_url, images: seo.open_graph.image ? [seo.open_graph.image] : undefined },
  };
}

export default async function YachtDetail({params, locale = "nl"}: Props & { locale?: Locale }) {
  const {slug} = await params;
  return renderYachtDetail(slug, listingPath(locale, slug), locale);
}

/** Dutch pages follow the server's approved URL; English and German keep their own /{locale}/jachten/{slug} path. */
export async function renderYachtDetail(slug: string, requestedPath: string, locale: Locale = "nl") {
  const t = (nl: string, en: string, de: string) => translate(locale, { nl, en, de });
  const marketplace = marketplacePath(locale);
  if (!valid(slug)) notFound();
  const {status, payload} = await publicListing(slug);
  if (status === 404) notFound();
  const data = payload?.data;
  if (status === 301 && data && "redirect_to" in data && valid(data.redirect_to) && data.redirect_to !== slug) {
    const current = (await publicListing(data.redirect_to)).payload?.data;
    const path = current && !("redirect_to" in current) ? approvedListingPath(current.seo.canonical_url) : null;
    permanentRedirect(locale === "nl" && path ? path : listingPath(locale, data.redirect_to));
  }
  if (!data || "redirect_to" in data) return <main id="inhoud" className="reference-width yacht-market"><h1>{t("Jacht tijdelijk niet beschikbaar", "Yacht temporarily unavailable", "Yacht vorübergehend nicht verfügbar")}</h1><Link href={marketplace}>{t("Terug naar het aanbod", "Back to the listings", "Zurück zum Angebot")}</Link></main>;
  const approvedPath = approvedListingPath(data.seo.canonical_url);
  if (locale === "nl" && approvedPath && approvedPath !== requestedPath) permanentRedirect(approvedPath);
  if ((locale !== "nl" || !approvedPath) && requestedPath !== listingPath(locale, slug)) permanentRedirect(listingPath(locale, slug));
  const related = await publicYachtData<ListingCard[]>("?" + new URLSearchParams({make: data.yacht.make}));
  const relatedCards = related.payload?.data.filter(item => item.id !== data.id).slice(0, 3) ?? [];
  return <main id="inhoud" className="reference-home reference-interior">
    <article className="reference-width yacht-market" data-analytics-listing={data.id}>
      <YachtAnalytics listingId={data.id} />
      <Link className="text-link" href={marketplace}>{t("Terug naar het aanbod", "Back to the listings", "Zurück zum Angebot")}</Link>
      <ListingPresentation data={data} locale={locale}>
      <YachtVideoPlayer slug={slug} locale={locale} />
      {data.status === "sold" ? <p>{t("Dit jacht is verkocht.", "This yacht has been sold.", "Diese Yacht ist verkauft.")}</p> : <PublicBuyerActions slug={slug} currency={data.currency} locale={locale} />}
      <SaveMarketplace listingId={data.id} locale={locale} />
      </ListingPresentation>
      {relatedCards.length > 0 && <section className="market-related"><p className="eyebrow">{t("Verder ontdekken", "Keep exploring", "Weiter entdecken")}</p><h2>{t("Ook interessant", "You may also like", "Ebenfalls interessant")}</h2><ListingCards listings={relatedCards} locale={locale} /></section>}
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(data.seo.schema_org).replaceAll("<", "\\u003c")}} />
    </article>
  </main>;
}
