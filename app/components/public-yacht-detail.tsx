import Link from "next/link";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CalendarCheck, FileDown, HandCoins, MessageCircle, ShieldCheck, UserRound } from "lucide-react";
import { SaveMarketplace } from "./marketplace-account";
import { YachtVideoPlayer } from "./yacht-video-player";
import { YachtPublicTools } from "./yacht-public-tools";
import { publicListing, publicYachtData } from "../marketplace-public";
import type { ListingCard, PublicListing } from "../marketplace";
import { ListingCards } from "./marketplace-cards";
import { dutchListingPath, listingPath, marketplacePath, money } from "../marketplace";
import { contentLocale, locales, translate, type Locale } from "../i18n";
import { ListingPresentation } from "./listing-presentation";
import { localizedDescription } from "../yacht-specs";
import { YachtAnalytics } from "./yacht-analytics";
import { PublicBuyerActions } from "./public-buyer-actions";
import { BrochureCard } from "./brochure-card";
import { BackToCatalogue } from "./catalogue-client";
import { pwaBrandName } from "../navigation-brand";
import "../yacht-market.css";

type Props = { params: Promise<{slug: string}> };
const valid = (slug: string) => slug.length <= 191 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);

/** Path part of an approved server URL; the host always comes from this deployment (metadataBase), never from the API. */
function pathOnly(url: string | undefined): string | null {
  if (!url) return null;
  try { return new URL(url, "https://local.invalid").pathname; } catch { return null; }
}

function canonicalPath(data: PublicListing, locale: Locale, slug: string) {
  const approved = dutchListingPath(data.seo);
  return locale === "nl" && approved ? approved : listingPath(locale, data.canonical_slug && valid(data.canonical_slug) ? data.canonical_slug : slug);
}

/** x-default follows the server (the advert's own language), falling back to Dutch. */
function xDefaultLocale(data: PublicListing): Locale {
  try {
    const code = new URL(data.seo.hreflang?.["x-default"] ?? "", "https://local.invalid").pathname.split("/")[1];
    return (locales as readonly string[]).includes(code) ? code as Locale : "nl";
  } catch { return "nl"; }
}

export async function generateMetadata({ params, locale = "nl" }: Props & { locale?: Locale }): Promise<Metadata> {
  const {slug} = await params;
  const read = valid(slug) ? await publicListing(slug, contentLocale(locale)) : undefined;
  if (read?.status === 410) return { title: translate(locale, { nl: "Advertentie ingetrokken", en: "Advert withdrawn", de: "Anzeige zurückgezogen", fr: "Annonce retirée" }), robots: { index: false, follow: true } };
  const data = read?.payload?.data;
  if (!data || "redirect_to" in data) return { title: translate(locale, { nl: "Jacht", en: "Yacht", de: "Yacht", fr: "Yacht" }), robots: {index: false, follow: false} };
  const canonical = canonicalPath(data, locale, slug);
  const languages = Object.fromEntries(locales.map(code => [code, canonicalPath(data, code, slug)]));
  const price = data.status !== "sold" ? money(data.asking_price_minor, data.currency, locale) : undefined;
  const summary = [data.yacht.make, data.yacht.model, data.yacht.build_year, price].filter(Boolean).join(" · ");
  const text = localizedDescription(data.specifications ?? [], locale, data.description);
  const description = text ? text.slice(0, 300) : summary;
  const image = pathOnly(data.seo.open_graph.image) ?? pathOnly(data.images[0]?.url);
  return {
    title: data.title, description, robots: data.seo.robots,
    alternates: { canonical, languages: { ...languages, "x-default": canonicalPath(data, xDefaultLocale(data), slug) } },
    openGraph: { type: "website", title: data.title, description, url: canonical, siteName: pwaBrandName, locale, images: image ? [{ url: image, alt: data.title }] : undefined },
    twitter: { card: "summary_large_image", title: data.title, description, images: image ? [image] : undefined },
  };
}

export default async function YachtDetail({params, locale = "nl"}: Props & { locale?: Locale }) {
  const {slug} = await params;
  return renderYachtDetail(slug, listingPath(locale, slug), locale);
}

/** Dutch pages follow the server's approved URL; other languages keep their own /{locale}/jachten/{slug} path. */
export async function renderYachtDetail(slug: string, requestedPath: string, locale: Locale = "nl") {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const marketplace = marketplacePath(locale);
  if (!valid(slug)) notFound();
  const {status, payload} = await publicListing(slug, contentLocale(locale));
  if (status === 404) notFound();
  if (status === 410) {
    // Withdrawn advert: say so plainly, never show an outdated price, and offer available alternatives.
    const alternatives = (await publicYachtData<ListingCard[]>("/" + encodeURIComponent(slug) + "/related")).payload?.data ?? [];
    return <main id="inhoud" className="ym-page"><div className="ym-shell yacht-market ym-unavailable">
      <h1 className="ym-display">{t("Deze advertentie is ingetrokken", "This advert has been withdrawn", "Diese Anzeige wurde zurückgezogen", "Cette annonce a été retirée")}</h1>
      <p>{t("Dit jacht staat niet meer te koop via ons. Bekijk vergelijkbare jachten die nog beschikbaar zijn.", "This yacht is no longer for sale through us. See similar yachts that are still available.", "Diese Yacht wird nicht mehr über uns angeboten. Sehen Sie sich ähnliche, noch verfügbare Yachten an.", "Ce yacht n’est plus en vente chez nous. Découvrez des yachts similaires encore disponibles.")}</p>
      <Link className="ym-btn ym-btn-primary" href={marketplace}>{t("Naar het aanbod", "Browse the listings", "Zum Angebot", "Voir les annonces")}</Link>
    </div>
    {alternatives.length > 0 && <section className="ym-shell ym-related market-related"><h2 className="ym-section-title">{t("Vergelijkbare jachten", "Similar yachts", "Ähnliche Yachten", "Yachts similaires")}</h2><ListingCards listings={alternatives.slice(0, 3)} locale={locale} compact /></section>}
    </main>;
  }
  const data = payload?.data;
  if (status === 301 && data && "redirect_to" in data && valid(data.redirect_to) && data.redirect_to !== slug) {
    const current = (await publicListing(data.redirect_to, contentLocale(locale))).payload?.data;
    const path = current && !("redirect_to" in current) ? dutchListingPath(current.seo) : null;
    permanentRedirect(locale === "nl" && path ? path : listingPath(locale, data.redirect_to));
  }
  if (!data || "redirect_to" in data) return <main id="inhoud" className="ym-page"><div className="ym-shell yacht-market ym-unavailable"><h1 className="ym-display">{t("Jacht tijdelijk niet beschikbaar", "Yacht temporarily unavailable", "Yacht vorübergehend nicht verfügbar", "Yacht temporairement indisponible")}</h1><Link className="ym-btn ym-btn-primary" href={marketplace}>{t("Terug naar het aanbod", "Back to the listings", "Zurück zum Angebot", "Retour aux annonces")}</Link></div></main>;
  // A stable public slug from the API (brand-model-year-reference) always wins over older slugs.
  if (data.canonical_slug && valid(data.canonical_slug) && data.canonical_slug !== slug) permanentRedirect(listingPath(locale, data.canonical_slug));
  const approvedPath = dutchListingPath(data.seo);
  if (locale === "nl" && approvedPath && approvedPath !== requestedPath) permanentRedirect(approvedPath);
  if ((locale !== "nl" || !approvedPath) && requestedPath !== listingPath(locale, slug)) permanentRedirect(listingPath(locale, slug));

  const related = await publicYachtData<ListingCard[]>("/" + encodeURIComponent(data.slug) + "/related");
  let relatedCards = related.status === 200 ? related.payload?.data ?? [] : [];
  if (related.status !== 200) {
    const sameType = await publicYachtData<ListingCard[]>("?" + new URLSearchParams({"vessel_type[]": data.yacht.vessel_type}));
    relatedCards = sameType.payload?.data.filter(item => item.id !== data.id && item.status !== "sold") ?? [];
  }
  if (related.status !== 200 && relatedCards.length < 3) {
    const newest = await publicYachtData<ListingCard[]>("");
    relatedCards = [...relatedCards, ...(newest.payload?.data.filter(item => item.id !== data.id && item.status !== "sold" && !relatedCards.some(card => card.id === item.id)) ?? [])];
  }
  relatedCards = relatedCards.slice(0, 3);
  const sold = data.status === "sold";
  const brochure = `/api/v1/public/listings/${encodeURIComponent(data.slug)}/brochure?locale=${locale}&source=mobile_bar`;
  const broker = data.sales_contact?.broker?.name;
  const office = data.sales_contact?.office;
  const canOffer = !sold && data.inquiry?.enabled !== false;
  const brochureAvailable = data.inquiry?.brochure_available !== false;

  const aside = <>
    <div className="ym-contact-card">
      <h2 className="ym-contact-title">{t("Informeer naar", "Enquire about", "Anfrage zu", "Se renseigner sur")} {data.yacht.name || [data.yacht.make, data.yacht.model].filter(Boolean).join(" ") || data.title}</h2>
      <div className="ym-contact-who"><span className="ym-contact-avatar" aria-hidden="true"><UserRound size={20} /></span><div><strong>{broker ?? t(`${pwaBrandName}-makelaar`, `${pwaBrandName} broker`, `${pwaBrandName}-Makler`, `Courtier ${pwaBrandName}`)}</strong><span>{office ? [office.name, office.town].filter(Boolean).join(", ") : t("Begeleidt bezichtiging, bod en overdracht", "Guides viewing, offer and handover", "Begleitet Besichtigung, Angebot und Übergabe", "Accompagne visite, offre et remise")}</span></div></div>
      {(office?.phone || office?.email) && <p className="ym-contact-lines">{office.phone && <a href={`tel:${office.phone.replace(/[^+\d]/g, "")}`}>{office.phone}</a>}{office.email && <a href={`mailto:${office.email}`}>{office.email}</a>}</p>}
      {sold ? <p className="ym-sold-note">{t("Dit jacht is verkocht. Bekijk hieronder vergelijkbare jachten die nog te koop zijn.", "This yacht has been sold. See similar yachts that are still for sale below.", "Diese Yacht ist verkauft. Ähnliche Yachten, die noch zum Verkauf stehen, finden Sie unten.", "Ce yacht a été vendu. Découvrez ci-dessous des yachts similaires encore à vendre.")}</p> : <div className="ym-quick-actions">
        <a className="ym-action" href="#ask"><MessageCircle size={18} aria-hidden="true" /><span>{t("Vraag stellen", "Ask a question", "Frage stellen", "Poser une question")}</span></a>
        <a className="ym-action" href="#viewing"><CalendarCheck size={18} aria-hidden="true" /><span>{t("Bezichtiging aanvragen", "Request a viewing", "Besichtigung anfragen", "Demander une visite")}</span></a>
        {canOffer && <a className="ym-action" href="#offer"><HandCoins size={18} aria-hidden="true" /><span>{t("Bod doen", "Make an offer", "Angebot abgeben", "Faire une offre")}</span></a>}
      </div>}
      <p className="ym-contact-safe"><ShieldCheck size={15} aria-hidden="true" />{t("Geen account nodig. De makelaar neemt persoonlijk contact op.", "No account needed. The broker contacts you personally.", "Kein Konto nötig. Der Makler meldet sich persönlich.", "Aucun compte requis. Le courtier vous contacte personnellement.")}</p>
    </div>
    <YachtPublicTools locale={locale} related={relatedCards} listing={{ id: data.id, slug: data.slug, title: data.yacht.name || [data.yacht.make, data.yacht.model].filter(Boolean).join(" ") || data.title, vessel_type: data.yacht.vessel_type, build_year: data.yacht.build_year, loa_cm: data.yacht.loa_cm, asking_price_minor: data.asking_price_minor, currency: data.currency, location: data.location }} />
    {brochureAvailable && !sold && <BrochureCard slug={data.slug} title={data.yacht.name || [data.yacht.make, data.yacht.model].filter(Boolean).join(" ") || data.title} locale={locale} />}
    {!sold && <PublicBuyerActions slug={slug} currency={data.currency} locale={locale} offersEnabled={canOffer} asDialog />}
    <SaveMarketplace listingId={data.id} locale={locale} />
  </>;

  return <main id="inhoud" className="ym-page ym-detail-page">
    <article className="yacht-market ym-article" data-analytics-listing={data.id}>
      <YachtAnalytics listingId={data.id} />
      <ListingPresentation data={data} locale={locale} back={<nav className="ym-crumbs" aria-label={t("Kruimelpad", "Breadcrumb", "Brotkrümel", "Fil d’Ariane")}><BackToCatalogue locale={locale} /></nav>} media={<YachtVideoPlayer slug={slug} locale={locale} />}>{aside}</ListingPresentation>
      {relatedCards.length > 0 && <section className="ym-shell ym-related market-related"><p className="ym-section-kicker">{t("Verder ontdekken", "Keep exploring", "Weiter entdecken", "Continuer à explorer")}</p><h2 className="ym-section-title">{t("Vergelijkbare jachten", "Similar yachts", "Ähnliche Yachten", "Yachts similaires")}</h2><ListingCards listings={relatedCards} locale={locale} compact /></section>}
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(data.seo.schema_org).replaceAll("<", "\\u003c")}} />
    </article>
    {!sold && <nav className="ym-mobile-bar" aria-label={t("Snelle acties", "Quick actions", "Schnellaktionen", "Actions rapides")}>
      <a href="#ask"><MessageCircle size={18} aria-hidden="true" />{t("Vraag", "Ask", "Frage", "Question")}</a>
      <a href="#viewing"><CalendarCheck size={18} aria-hidden="true" />{t("Bezichtiging", "Viewing", "Besichtigung", "Visite")}</a>
      {brochureAvailable && <a href={brochure}><FileDown size={18} aria-hidden="true" />{t("Brochure", "Brochure", "Broschüre", "Brochure")}</a>}
    </nav>}
  </main>;
}
