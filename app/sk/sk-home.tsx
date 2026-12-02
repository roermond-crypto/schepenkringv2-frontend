import { Anchor, ArrowRight, Award, Check, Handshake, MapPin, Sparkles } from "lucide-react";
import Link from "next/link";
import { publishedPage } from "../cms-public";
import { contentLocale, intlLocale, type Locale } from "../i18n";
import { EditField, InlineCms, InlineSections, InlineText } from "../components/inline-cms";
import { publicYachtData } from "../marketplace-public";
import { imageProps, listingPath, metres, money, vesselName, type Facets, type ListingCard } from "../marketplace";
import { RichText, SkImage } from "./sk-blocks";
import { locatorItems } from "./sk-branches";
import { SkLocator } from "./sk-locator";
import { skHome, skNews, skPages, t } from "./sk-content";
import { skBrand, skLocations } from "./sk-data";
import { skNav, tr } from "./sk-nav";
import { SkHomeSearch } from "./sk-search";
import "./sk.css";

const copy = {
  nl: { browse: "Bekijk het aanbod", sell: "Verkoop uw boot", latest: "Nieuw in ons aanbod", latestLead: "Gebruikte motor- en zeilboten die nu in onze verkoophavens liggen.", all: "Alle boten", onRequest: "Prijs op aanvraag", underOffer: "Onder bod", sold: "Verkocht", fresh: "Nieuw", cats: "Waar bent u naar op zoek?", motor: "Motorjachten", sail: "Zeiljachten", sloep: "Sloepen & tenders", classic: "Platbodems & klassiekers", boats: "boten", view: "Bekijk", sellKicker: "Boot verkopen", sellTitle: "Wij verkopen uw boot", valuation: "Gratis waardebepaling", locKicker: "Vestigingen", locTitle: "Zeven verkoophavens, één netwerk", locLead: "Bezichtig boten in het water bij een makelaar in de buurt. Kies een vestiging op de kaart.", route: "Route", details: "Bekijk vestiging", map: "Kaart met alle vestigingen", svcKicker: "Services", svcTitle: "Alles rond de aan- en verkoop", svcAll: "Alle services", news: "Nieuws", newsAll: "Alle berichten", closingTitle: "Daar vaart u wel bij", closingText: "Een Schepenkring-makelaar bij u in de buurt helpt u verder: van eerste bezichtiging tot veilige overdracht.", contact: "Neem contact op", empty: "Het actuele aanbod wordt geladen zodra de verbinding met het aanbod beschikbaar is." },
  en: { browse: "View boats for sale", sell: "Sell your boat", latest: "New in our listings", latestLead: "Pre-owned motor and sailing boats lying in our sales harbours right now.", all: "All boats", onRequest: "Price on request", underOffer: "Under offer", sold: "Sold", fresh: "New", cats: "What are you looking for?", motor: "Motor yachts", sail: "Sailing yachts", sloep: "Launches & tenders", classic: "Flat-bottoms & classics", boats: "boats", view: "View", sellKicker: "Sell a boat", sellTitle: "We sell your boat", valuation: "Free valuation", locKicker: "Locations", locTitle: "Seven sales harbours, one network", locLead: "View boats on the water with a broker near you. Choose a location on the map.", route: "Directions", details: "View location", map: "Map of all locations", svcKicker: "Services", svcTitle: "Everything around buying and selling", svcAll: "All services", news: "News", newsAll: "All posts", closingTitle: "Plain sailing with Schepenkring", closingText: "A Schepenkring broker near you will help: from the first viewing to a safe handover.", contact: "Get in touch", empty: "Current listings appear as soon as the listings service is available." },
  de: { browse: "Angebot ansehen", sell: "Boot verkaufen", latest: "Neu im Angebot", latestLead: "Gebrauchte Motor- und Segelboote, die jetzt in unseren Verkaufshäfen liegen.", all: "Alle Boote", onRequest: "Preis auf Anfrage", underOffer: "Unter Angebot", sold: "Verkauft", fresh: "Neu", cats: "Wonach suchen Sie?", motor: "Motoryachten", sail: "Segelyachten", sloep: "Schaluppen & Tender", classic: "Plattbodenschiffe & Klassiker", boats: "Boote", view: "Ansehen", sellKicker: "Boot verkaufen", sellTitle: "Wir verkaufen Ihr Boot", valuation: "Kostenlose Wertermittlung", locKicker: "Standorte", locTitle: "Sieben Verkaufshäfen, ein Netzwerk", locLead: "Besichtigen Sie Boote im Wasser bei einem Makler in Ihrer Nähe. Wählen Sie einen Standort auf der Karte.", route: "Route", details: "Standort ansehen", map: "Karte aller Standorte", svcKicker: "Services", svcTitle: "Alles rund um Kauf und Verkauf", svcAll: "Alle Services", news: "News", newsAll: "Alle Beiträge", closingTitle: "Damit fahren Sie gut", closingText: "Ein Schepenkring-Makler in Ihrer Nähe hilft Ihnen weiter: von der ersten Besichtigung bis zur sicheren Übergabe.", contact: "Kontakt aufnehmen", empty: "Das aktuelle Angebot erscheint, sobald der Angebotsdienst verfügbar ist." },
  fr: { browse: "Voir les bateaux", sell: "Vendre mon bateau", latest: "Nouveautés", latestLead: "Bateaux à moteur et voiliers d’occasion actuellement dans nos ports de vente.", all: "Tous les bateaux", onRequest: "Prix sur demande", underOffer: "Sous offre", sold: "Vendu", fresh: "Nouveau", cats: "Que recherchez-vous ?", motor: "Yachts à moteur", sail: "Voiliers", sloep: "Chaloupes & annexes", classic: "Fonds plats & classiques", boats: "bateaux", view: "Voir", sellKicker: "Vendre", sellTitle: "Nous vendons votre bateau", valuation: "Estimation gratuite", locKicker: "Agences", locTitle: "Sept ports de vente, un seul réseau", locLead: "Visitez des bateaux à flot chez un courtier près de chez vous. Choisissez une agence sur la carte.", route: "Itinéraire", details: "Voir l’agence", map: "Carte de toutes les agences", svcKicker: "Services", svcTitle: "Tout pour acheter et vendre", svcAll: "Tous les services", news: "Actualités", newsAll: "Toutes les actualités", closingTitle: "Avec nous, vous naviguez en toute sérénité", closingText: "Un courtier Schepenkring près de chez vous vous accompagne : de la première visite à une remise en toute sécurité.", contact: "Nous contacter", empty: "Les annonces s’affichent dès que le service est disponible." },
} as const;

const serviceImages: Record<string, string> = {
  "/services/jachtexperts": "/sk/svc-expert-960.webp", "/services/jachthavens": "/sk/svc-havens-960.webp", "/services/jachttransport": "/sk/svc-transport-960.webp",
  "/taxatie": "/sk/svc-taxatie-960.webp", "/services/vaarberichten": "/sk/svc-vaarberichten-960.webp", "/services/hiswa-vereniging": "/sk/svc-hiswa-960.webp",
};

type FacetsWithStats = Facets & { total?: number };

export async function SkHome({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [published, list, facetRead] = await Promise.all([
    publishedPage("/" + locale, locale),
    publicYachtData<ListingCard[]>("?sort=newest"),
    publicYachtData<FacetsWithStats>("/filters"),
  ]);
  const listings = (list.payload?.data ?? []).slice(0, 8);
  const facets = facetRead.payload?.data;
  const total = facets?.total ?? listings.length;
  const count = (type: string) => facets?.vessel_type?.find(item => item.value === type)?.count;
  const number = new Intl.NumberFormat(intlLocale[locale]);
  const local = (href: string) => `/${locale}${href}`;
  const intro = skHome.intro;
  const actie = skPages.actie;
  const binding = { path: "/", key: "home", fields: {
    "hero.title": t(locale, intro.title), "hero.description": t(locale, intro.body[0]),
    "cta.label": c.browse, "cta.href": local("/yachts"),
    "body.title": t(locale, skHome.full_service?.title), "body.description": (skHome.full_service?.body ?? []).map(item => t(locale, item)).join("\n\n"),
  } };
  const facts = skHome.numbers.filter(item => ["35+", "12.000+", "7"].includes(item.value));
  const categories = [
    { label: c.motor, image: "/sk/cat-motorjacht-960.webp", href: "/yachts?vessel_type%5B%5D=motor_yacht", n: count("motor_yacht") },
    { label: c.sail, image: "/sk/hero-sailing-960.webp", href: "/yachts?vessel_type%5B%5D=sailing_yacht", n: count("sailing_yacht") },
    { label: c.sloep, image: "/sk/cat-sloep-960.webp", href: "/yachts?vessel_type%5B%5D=tender", n: count("tender") },
    { label: c.classic, image: "/sk/cat-platbodem-960.webp", href: "/yachts", n: undefined },
  ];
  return <InlineCms locale={published?.locale === "fr" ? "fr" : contentLocale(locale)} nativeFallback={locale !== "nl"} binding={binding} published={published}>
    <main id="inhoud" className="sk" lang={locale}>
      <section className="sk-hero" aria-labelledby="sk-home-title">
        <div className="sk-hero-media"><SkImage field="hero.image" src="/sk/hero-marina.webp" alt="" priority sizes="100vw" /><EditField name="hero.image" label="Hoofdfoto" /></div>
        <div className="sk-wrap sk-hero-inner">
          <p className="sk-eyebrow">{tr(locale, skBrand.taglines[0])}</p>
          <h1 id="sk-home-title" className="sk-display"><InlineText name="hero.title" label="Paginakop" fallback={binding.fields["hero.title"]} /></h1>
          <p className="sk-lead"><InlineText name="hero.description" label="Introductie" fallback={binding.fields["hero.description"]} /></p>
          <div className="sk-actions">
            <Link className="sk-btn sk-btn-light" href={local("/yachts")}>{c.browse}<ArrowRight size={17} aria-hidden="true" /></Link>
            <Link className="sk-btn sk-btn-ghost" href={local("/boot-verkopen/verkoop-uw-boot")}>{c.sell}</Link>
          </div>
        </div>
      </section>

      <div className="sk-wrap sk-search">
        <SkHomeSearch locale={locale} total={total} types={(facets?.vessel_type ?? []).map(item => ({ value: item.value, label: vesselName(item.value, locale), count: item.count }))}
          makes={(facets?.make ?? []).map(item => item.value)} places={(facets?.location ?? []).map(item => item.value)} />
      </div>

      <section className="sk-trust" aria-label="Schepenkring">
        <ul className="sk-wrap">
          {facts.map((item, i) => <li key={item.value}><span className="sk-trust-icon">{[<Award key="a" size={22} />, <Handshake key="h" size={22} />, <MapPin key="m" size={22} />][i]}</span><div><strong className="sk-num">{locale === "en" ? item.value_en : item.value}</strong><span>{t(locale, item.label)}</span></div></li>)}
          <li><span className="sk-trust-icon"><Check size={22} /></span><div><strong>HISWA</strong><span>{tr(locale, { nl: "Aangesloten bij HISWA en NBMS", en: "Members of HISWA and NBMS", de: "Mitglied bei HISWA und NBMS", fr: "Membres de HISWA et NBMS" })}</span></div></li>
        </ul>
      </section>

      <section className="sk-section" aria-labelledby="sk-latest">
        <div className="sk-wrap">
          <header className="sk-head"><div><p className="sk-eyebrow">{c.browse}</p><h2 id="sk-latest" className="sk-h2">{c.latest}</h2><p className="sk-lead">{c.latestLead}</p></div>
            <Link className="sk-btn sk-btn-outline" href={local("/yachts")}>{c.all} {total ? `(${number.format(total)})` : ""}<ArrowRight size={16} aria-hidden="true" /></Link></header>
          {listings.length ? <div className="sk-yachts">{listings.map((listing, index) => {
            const image = listing.hero_image ? imageProps(listing.hero_image, listing.title, locale) : undefined;
            const price = listing.status === "sold" ? c.sold : money(listing.asking_price_minor, listing.currency, locale) ?? c.onRequest;
            const badge = listing.status === "sold" ? [c.sold, "sk-badge-grey"] : listing.status === "reserved" ? [c.underOffer, "sk-badge-amber"] : index < 3 ? [c.fresh, ""] : undefined;
            return <article className="sk-yacht" key={listing.id}>
              <div className="sk-yacht-media">{badge && <span className={`sk-badge ${badge[1]}`}>{badge[0]}</span>}
                {image?.src ? <img src={image.src} srcSet={image.srcSet} sizes="(max-width: 720px) 84vw, (max-width: 1180px) 33vw, 300px" alt={image.alt} loading="lazy" /> : <span className="sk-yacht-placeholder"><Anchor size={30} aria-hidden="true" /></span>}</div>
              <div className="sk-yacht-body">
                <h3><Link href={listingPath(locale, listing.slug)}>{listing.title}</Link></h3>
                <p className="sk-yacht-facts">{[listing.build_year, metres(listing.loa_cm, locale), vesselName(listing.vessel_type, locale)].filter(Boolean).join(" · ")}</p>
                <div className="sk-yacht-foot"><span className="sk-yacht-price">{price}</span>{listing.location && <span className="sk-yacht-place"><MapPin size={13} aria-hidden="true" />{listing.location}</span>}</div>
              </div>
            </article>;
          })}</div> : <p className="sk-muted">{c.empty}</p>}
        </div>
      </section>

      <section className="sk-section sk-white" aria-labelledby="sk-cats">
        <div className="sk-wrap">
          <header className="sk-head"><div><h2 id="sk-cats" className="sk-h2">{c.cats}</h2></div></header>
          <div className="sk-cats">{categories.map(item => <Link key={item.label} className="sk-cat" href={local(item.href)}>
            <img src={item.image} alt="" loading="lazy" /><strong>{item.label}</strong><span>{item.n ? `${number.format(item.n)} ${c.boats}` : c.view}<ArrowRight size={15} aria-hidden="true" /></span>
          </Link>)}</div>
        </div>
      </section>

      <section className="sk-section" aria-labelledby="sk-sell">
        <div className="sk-wrap sk-split">
          <div className="sk-split-media"><img src="/sk/sell-handover.webp" srcSet="/sk/sell-handover-960.webp 960w, /sk/sell-handover.webp 2000w" sizes="(max-width: 1024px) 100vw, 50vw" alt="" loading="lazy" />
            <div className="sk-split-badge"><strong>12.000+</strong><span>{t(locale, skHome.numbers.find(item => item.value === "12.000+")?.label)}</span></div></div>
          <div>
            <p className="sk-eyebrow">{c.sellKicker}</p>
            <h2 id="sk-sell" className="sk-h2">{c.sellTitle}</h2>
            <div className="sk-lead" style={{ marginTop: 16 }}><RichText text={t(locale, skPages["boot-verkopen"]?.intro)} /></div>
            <ul className="sk-checks">{skHome.usps.map((item, i) => <li key={i}><Check aria-hidden="true" /><div><strong>{t(locale, item)}</strong></div></li>)}</ul>
            <div className="sk-actions">
              <Link className="sk-btn sk-btn-red" href={local("/verkopen/start")}>{c.sell}<ArrowRight size={17} aria-hidden="true" /></Link>
              <Link className="sk-btn sk-btn-outline" href={local("/taxatie")}>{c.valuation}</Link>
            </div>
          </div>
        </div>
      </section>

      {actie && <section aria-labelledby="sk-action">
        <div className="sk-action">
          <div className="sk-action-media"><img src="/sk/actie-ligplaats.webp" alt="" loading="lazy" /></div>
          <div className="sk-wrap"><div className="sk-action-copy" style={{ paddingInline: 0 }}>
            <span className="sk-pill"><Sparkles size={14} aria-hidden="true" />{tr(locale, { nl: "Actie", en: "Offer", de: "Aktion", fr: "Offre" })}</span>
            <h2 id="sk-action" className="sk-h2">{t(locale, actie.title)}</h2>
            <p>{t(locale, actie.intro)}</p>
            <div className="sk-actions"><Link className="sk-btn sk-btn-light" href={local("/actie")}>{tr(locale, { nl: "Bekijk de actie", en: "See the offer", de: "Zur Aktion", fr: "Voir l’offre" })}<ArrowRight size={17} aria-hidden="true" /></Link></div>
          </div></div>
        </div>
      </section>}

      <section className="sk-section" aria-labelledby="sk-locs">
        <div className="sk-wrap">
          <header className="sk-head"><div><p className="sk-eyebrow">{c.locKicker}</p><h2 id="sk-locs" className="sk-h2">{c.locTitle}</h2><p className="sk-lead">{c.locLead}</p></div>
            <Link className="sk-btn sk-btn-outline" href={local("/vestigingen")}>{skLocations.length} {c.locKicker.toLowerCase()}<ArrowRight size={16} aria-hidden="true" /></Link></header>
          <SkLocator items={locatorItems(locale)} labels={{ map: c.map, route: c.route, details: c.details }} />
        </div>
      </section>

      <section className="sk-section sk-mist" aria-labelledby="sk-svc">
        <div className="sk-wrap">
          <header className="sk-head"><div><p className="sk-eyebrow">{c.svcKicker}</p><h2 id="sk-svc" className="sk-h2">{c.svcTitle}</h2></div>
            <Link className="sk-btn sk-btn-outline" href={local("/services")}>{c.svcAll}<ArrowRight size={16} aria-hidden="true" /></Link></header>
          <div className="sk-services">{skNav.services.links.map(link => <Link key={link.href} className="sk-service" href={local(link.href)}>
            <div className="sk-service-media"><img src={serviceImages[link.href]} alt="" loading="lazy" /></div>
            <div className="sk-service-body"><h3 className="sk-h3">{tr(locale, link.label)}</h3>{link.text && <p>{tr(locale, link.text)}</p>}<span className="sk-link">{c.view}<ArrowRight size={15} aria-hidden="true" /></span></div>
          </Link>)}</div>
        </div>
      </section>

      <section className="sk-section" aria-labelledby="sk-about">
        <div className="sk-wrap sk-split is-reversed">
          <div className="sk-split-media"><img src="/sk/buy-viewing-960.webp" alt="" loading="lazy" /></div>
          <div className="sk-prose">
            <p className="sk-eyebrow">Schepenkring</p>
            <h2 id="sk-about" className="sk-h2"><InlineText name="body.title" label="Sectiekop" fallback={binding.fields["body.title"]} /></h2>
            <InlineText name="body.description" label="Sectietekst" fallback={binding.fields["body.description"]} />
            <p><Link className="sk-link" href={local("/vestigingen/vereniging-schepenkring")}>{tr(locale, { nl: "Over de vereniging", en: "About the association", de: "Über den Verbund", fr: "À propos de l’association" })}<ArrowRight size={16} aria-hidden="true" /></Link></p>
          </div>
        </div>
      </section>

      <div className="sk-wrap"><InlineSections /></div>

      {skNews.length > 0 && <section className="sk-section sk-white" aria-labelledby="sk-news">
        <div className="sk-wrap">
          <header className="sk-head"><div><p className="sk-eyebrow">{c.news}</p><h2 id="sk-news" className="sk-h2">{t(locale, skHome.news?.title) || c.news}</h2></div>
            <Link className="sk-btn sk-btn-outline" href={local("/nieuws")}>{c.newsAll}<ArrowRight size={16} aria-hidden="true" /></Link></header>
          <div className="sk-news">{skNews.slice(0, 3).map(item => <article key={item.slug} lang="nl">
            <div className="sk-news-media"><img src={item.image ?? "/sk/hero-marina-960.webp"} alt="" loading="lazy" /></div>
            <time dateTime={item.date}>{new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "long", year: "numeric" }).format(new Date(item.date))}</time>
            <h3 className="sk-h3"><Link href={local("/nieuws")}>{item.title}</Link></h3>
          </article>)}</div>
        </div>
      </section>}

      <section><div className="sk-cta" style={{ paddingInline: "max(var(--sk-gutter), calc((100vw - var(--sk-max)) / 2))" }}>
        <img src="/sk/closing-bluehour.webp" alt="" loading="lazy" />
        <div><p className="sk-eyebrow sk-eyebrow-light">Schepenkring</p><h2 className="sk-h2">{c.closingTitle}</h2><p>{c.closingText}</p></div>
        <div className="sk-cta-side">
          <Link className="sk-btn sk-btn-light" href={local("/yachts")}>{c.browse}<ArrowRight size={17} aria-hidden="true" /></Link>
          <Link className="sk-btn sk-btn-ghost" href={local("/contact")}>{c.contact}</Link>
        </div>
      </div></section>
    </main>
  </InlineCms>;
}
