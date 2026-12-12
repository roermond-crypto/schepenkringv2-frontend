import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { CalendarCheck, FileDown, HandCoins, MessageCircle, ShieldCheck, UserRound } from "lucide-react";
import { SaveMarketplace } from "../components/marketplace-account";
import { YachtVideoPlayer } from "../components/yacht-video-player";
import { YachtPublicTools } from "../components/yacht-public-tools";
import { ListingCards } from "../components/marketplace-cards";
import { ListingPresentation } from "../components/listing-presentation";
import { YachtAnalytics } from "../components/yacht-analytics";
import { PublicBuyerActions } from "../components/public-buyer-actions";
import { BrochureCard } from "../components/brochure-card";
import { BackToCatalogue } from "../components/catalogue-client";
import { publicListing } from "../marketplace-public";
import { dutchListingPath, listingPath, marketplacePath } from "../marketplace";
import { officePath, relatedListings } from "./sk-api";
import { contentLocale, translate, type Locale } from "../i18n";
import { localizedDescription } from "../yacht-specs";
import { JsonLd, breadcrumbLd, yachtLd } from "./sk-seo";
import { SkYachtEnquiry } from "./sk-yacht-enquiry";
import "../yacht-market.css";
import "./sk.css";

const valid = (slug: string) => slug.length <= 191 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
const pathOnly = (url?: string) => { if (!url) return null; try { return new URL(url, "https://local.invalid").pathname; } catch { return null; } };

/**
 * Schepenkring yacht detail. Same API reads, redirects and canonical rules as the platform page, with the Schepenkring
 * question/viewing form (field errors, consent, honest receipt) and Product/Vehicle + BreadcrumbList structured data.
 * Offers keep the platform's offer dialog (#offer).
 */
export async function renderSkYachtDetail(slug: string, requestedPath: string, locale: Locale = "nl") {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const marketplace = marketplacePath(locale);
  if (!valid(slug)) notFound();
  const { status, payload } = await publicListing(slug, contentLocale(locale));
  if (status === 404) notFound();
  if (status === 410) {
    const alternatives = await relatedListings(slug);
    return <main id="inhoud" className="ym-page"><div className="ym-shell yacht-market ym-unavailable">
      <h1 className="ym-display">{t("Deze advertentie is ingetrokken", "This advert has been withdrawn", "Diese Anzeige wurde zurückgezogen", "Cette annonce a été retirée")}</h1>
      <p>{t("Deze boot staat niet meer te koop via ons. Bekijk vergelijkbare boten die nog beschikbaar zijn.", "This boat is no longer for sale through us. See similar boats that are still available.", "Dieses Boot wird nicht mehr über uns angeboten. Sehen Sie sich ähnliche, noch verfügbare Boote an.", "Ce bateau n’est plus en vente chez nous. Découvrez des bateaux similaires encore disponibles.")}</p>
      <Link className="ym-btn ym-btn-primary" href={marketplace}>{t("Naar het aanbod", "Browse the listings", "Zum Angebot", "Voir les annonces")}</Link>
    </div>
    {alternatives.length > 0 && <section className="ym-shell ym-related market-related"><h2 className="ym-section-title">{t("Vergelijkbare boten", "Similar boats", "Ähnliche Boote", "Bateaux similaires")}</h2><ListingCards listings={alternatives.slice(0, 3)} locale={locale} compact /></section>}
    </main>;
  }
  const data = payload?.data;
  if (status === 301 && data && "redirect_to" in data && valid(data.redirect_to) && data.redirect_to !== slug) {
    const current = (await publicListing(data.redirect_to, contentLocale(locale))).payload?.data;
    const path = current && !("redirect_to" in current) ? dutchListingPath(current.seo) : null;
    permanentRedirect(locale === "nl" && path ? path : listingPath(locale, data.redirect_to));
  }
  if (!data || "redirect_to" in data) return <main id="inhoud" className="ym-page"><div className="ym-shell yacht-market ym-unavailable"><h1 className="ym-display">{t("Boot tijdelijk niet beschikbaar", "Boat temporarily unavailable", "Boot vorübergehend nicht verfügbar", "Bateau temporairement indisponible")}</h1><Link className="ym-btn ym-btn-primary" href={marketplace}>{t("Terug naar het aanbod", "Back to the listings", "Zurück zum Angebot", "Retour aux annonces")}</Link></div></main>;
  if (data.canonical_slug && valid(data.canonical_slug) && data.canonical_slug !== slug) permanentRedirect(listingPath(locale, data.canonical_slug));
  const approvedPath = dutchListingPath(data.seo);
  if (locale === "nl" && approvedPath && approvedPath !== requestedPath) permanentRedirect(approvedPath);
  if ((locale !== "nl" || !approvedPath) && requestedPath !== listingPath(locale, slug)) permanentRedirect(listingPath(locale, slug));

  // Related yachts: the API's own operation only; no client-side guessing when it is unavailable.
  const relatedCards = (await relatedListings(data.slug, 4)).slice(0, 4);
  const officeHref = data.sales_contact?.office ? await officePath(locale, data.sales_contact.office.slug, data.sales_contact.office.name) : undefined;
  const sold = data.status === "sold";
  const boat = data.yacht.name || [data.yacht.make, data.yacht.model].filter(Boolean).join(" ") || data.title;
  const brochure = `/api/v1/public/listings/${encodeURIComponent(data.slug)}/brochure?locale=${locale}&source=mobile_bar`;
  const broker = data.sales_contact?.broker?.name;
  const office = data.sales_contact?.office;
  const canOffer = !sold && data.inquiry?.enabled !== false;
  const canAsk = !sold;
  const brochureAvailable = data.inquiry?.brochure_available !== false;
  const canonical = locale === "nl" && approvedPath ? approvedPath : listingPath(locale, slug);
  const crumbs = [
    { name: t("Home", "Home", "Startseite", "Accueil"), path: `/${locale}` },
    { name: t("Botenaanbod", "Boats for sale", "Bootsangebot", "Bateaux à vendre"), path: marketplace },
    { name: boat, path: canonical },
  ];
  const description = localizedDescription(data.specifications ?? [], locale, data.description);
  const images = data.images.map(image => pathOnly(image.url)).filter((path): path is string => !!path).slice(0, 10);

  const aside = <>
    <div className="ym-contact-card">
      <h2 className="ym-contact-title">{t("Informeer naar", "Enquire about", "Anfrage zu", "Se renseigner sur")} {boat}</h2>
      <div className="ym-contact-who"><span className="ym-contact-avatar" aria-hidden="true"><UserRound size={20} /></span><div><strong>{broker ?? t("Schepenkring-makelaar", "Schepenkring broker", "Schepenkring-Makler", "Courtier Schepenkring")}</strong><span>{office ? officeHref ? <Link href={officeHref}>{[office.name, office.town].filter(Boolean).join(", ")}</Link> : [office.name, office.town].filter(Boolean).join(", ") : t("Begeleidt bezichtiging, bod en overdracht", "Guides viewing, offer and handover", "Begleitet Besichtigung, Angebot und Übergabe", "Accompagne visite, offre et remise")}</span></div></div>
      {(office?.phone || office?.email) && <p className="ym-contact-lines">{office.phone && <a href={`tel:${office.phone.replace(/[^+\d]/g, "")}`}>{office.phone}</a>}{office.email && <a href={`mailto:${office.email}`}>{office.email}</a>}</p>}
      {sold ? <p className="ym-sold-note">{t("Deze boot is verkocht. Bekijk hieronder vergelijkbare boten die nog te koop zijn.", "This boat has been sold. See similar boats that are still for sale below.", "Dieses Boot ist verkauft. Ähnliche Boote, die noch zum Verkauf stehen, finden Sie unten.", "Ce bateau a été vendu. Découvrez ci-dessous des bateaux similaires encore à vendre.")}</p> : canAsk ? <div className="ym-quick-actions">
        <a className="ym-action" href="#vraag"><MessageCircle size={18} aria-hidden="true" /><span>{t("Vraag stellen", "Ask a question", "Frage stellen", "Poser une question")}</span></a>
        <a className="ym-action" href="#bezichtiging"><CalendarCheck size={18} aria-hidden="true" /><span>{t("Bezichtiging aanvragen", "Request a viewing", "Besichtigung anfragen", "Demander une visite")}</span></a>
        {canOffer && <a className="ym-action" href="#offer"><HandCoins size={18} aria-hidden="true" /><span>{t("Bod doen", "Make an offer", "Angebot abgeben", "Faire une offre")}</span></a>}
      </div> : null}
      <p className="ym-contact-safe"><ShieldCheck size={15} aria-hidden="true" />{t("Geen account nodig. De makelaar neemt persoonlijk contact op.", "No account needed. The broker contacts you personally.", "Kein Konto nötig. Der Makler meldet sich persönlich.", "Aucun compte requis. Le courtier vous contacte personnellement.")}</p>
    </div>
    <YachtPublicTools locale={locale} related={relatedCards} listing={{ id: data.id, slug: data.slug, title: boat, vessel_type: data.yacht.vessel_type, build_year: data.yacht.build_year, loa_cm: data.yacht.loa_cm, asking_price_minor: data.asking_price_minor, currency: data.currency, location: data.location }} />
    {brochureAvailable && !sold && <BrochureCard slug={data.slug} title={boat} locale={locale} />}
    {canOffer && <PublicBuyerActions slug={slug} currency={data.currency} locale={locale} offersEnabled asDialog />}
    <SaveMarketplace listingId={data.id} locale={locale} />
  </>;

  return <main id="inhoud" className="ym-page ym-detail-page">
    <article className="yacht-market ym-article" data-analytics-listing={data.id}>
      <YachtAnalytics listingId={data.id} />
      <ListingPresentation data={data} locale={locale} back={<nav className="ym-crumbs" aria-label={t("Kruimelpad", "Breadcrumb", "Brotkrümel", "Fil d’Ariane")}><BackToCatalogue locale={locale} /></nav>} media={<YachtVideoPlayer slug={slug} locale={locale} />}>{aside}</ListingPresentation>
      {canAsk && <section className="ym-shell" aria-label={t("Reageren op deze boot", "Respond to this boat", "Auf dieses Boot reagieren", "Répondre à cette annonce")} style={{ marginBlock: 40 }}>
        <span id="vraag" /><span id="bezichtiging" />
        <div className="sk" style={{ background: "transparent", maxWidth: 760 }}><SkYachtEnquiry slug={data.slug} listingId={data.id} boat={boat} locale={locale} /></div>
      </section>}
      {relatedCards.length > 0 && <section className="ym-shell ym-related market-related"><p className="ym-section-kicker">{t("Verder ontdekken", "Keep exploring", "Weiter entdecken", "Continuer à explorer")}</p><h2 className="ym-section-title">{t("Vergelijkbare boten", "Similar boats", "Ähnliche Boote", "Bateaux similaires")}</h2><ListingCards listings={relatedCards} locale={locale} compact /></section>}
      <JsonLd data={[
        yachtLd({ title: data.title, description, status: data.status, asking_price_minor: data.asking_price_minor, currency: data.currency, images, make: data.yacht.make, model: data.yacht.model, build_year: data.yacht.build_year, loa_cm: data.yacht.loa_cm, path: canonical, reference: data.reference }),
        breadcrumbLd(crumbs),
      ]} />
    </article>
    {!sold && <nav className="ym-mobile-bar" aria-label={t("Snelle acties", "Quick actions", "Schnellaktionen", "Actions rapides")}>
      {canAsk && <a href="#vraag"><MessageCircle size={18} aria-hidden="true" />{t("Vraag", "Ask", "Frage", "Question")}</a>}
      {canAsk && <a href="#bezichtiging"><CalendarCheck size={18} aria-hidden="true" />{t("Bezichtiging", "Viewing", "Besichtigung", "Visite")}</a>}
      {brochureAvailable && <a href={brochure}><FileDown size={18} aria-hidden="true" />{t("Brochure", "Brochure", "Broschüre", "Brochure")}</a>}
    </nav>}
  </main>;
}
