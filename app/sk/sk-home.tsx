import { Anchor, ArrowUpRight, MapPin } from "lucide-react";
import Link from "next/link";
import { publishedPage } from "../cms-public";
import type { Section, Snapshot } from "../cms";
import { home as platformHome, tx } from "../public-content";
import { intlLocale, type Locale } from "../i18n";
import { EditField, InlineCms, InlineText } from "../components/inline-cms";
import { publicYachtData } from "../marketplace-public";
import { imageProps, listingPath, metres, money, vesselName, type Facets, type ListingCard } from "../marketplace";
import { SkImage, SkPart, SkPartButton, SkSections } from "./sk-blocks";
import { locatorItems } from "./sk-locator-items";
import { SkLocator } from "./sk-locator";
import { SkAccordion } from "./sk-accordion";
import { skHome, skHtml, skPages, t } from "./sk-content";
import { avatarSrc, photoSrcSet, skLocations } from "./sk-data";
import { skNav, tr } from "./sk-nav";
import { SkHomeSearch } from "./sk-search";
import "./sk.css";

const copy = {
  nl: { browse: "Bekijk het aanbod", sell: "Verkoop uw boot", weDo: "Wij doen", sold: "boten verkocht via Schepenkring", about: "Over Schepenkring", aboutLead: "Schepenkring is een landelijke vereniging van zelfstandige jachtmakelaars", aboutRest: "met eigen verkoophavens door heel Nederland — zodat u uw boot altijd in het water kunt bezichtigen, bij een makelaar in de buurt.", aboutText: "Van eerste bezichtiging tot overdracht: een Schepenkring-makelaar begeleidt kopers en verkopers volgens de HISWA-voorwaarden.", latest: "Nieuw in ons aanbod", latestLead: "Gebruikte motor- en zeilboten die nu in onze verkoophavens liggen.", all: "Alle boten", onRequest: "Prijs op aanvraag", underOffer: "Onder bod", soldBadge: "Verkocht", fresh: "Nieuw", cats: "Waar bent u naar op zoek?", motor: "Motorjachten", sail: "Zeiljachten", sloep: "Sloepen & tenders", classic: "Platbodems & klassiekers", boats: "boten", view: "Bekijk", svcTitle: "Alles rond de aan- en verkoop", svcLead: "Een makelaar regelt meer dan de verkoop alleen. Dit zijn de services van Schepenkring.", sellKicker: "Boot verkopen", sellTitle: "Wij verkopen uw boot", sellCta: "Meld uw boot aan", valuation: "Gratis waardebepaling", action: "Actie", actionCta: "Bekijk de actie", locKicker: "Vestigingen", locTitle: "Zeven verkoophavens,", locTitle2: "één netwerk.", locLead: "Bezichtig boten in het water bij een makelaar in de buurt. Kies een vestiging op de kaart.", route: "Route", details: "Bekijk vestiging", map: "Kaart met alle vestigingen", news: "Nieuws", newsAll: "Alle berichten", empty: "Het actuele aanbod verschijnt zodra het aanbod beschikbaar is." },
  en: { browse: "View boats for sale", sell: "Sell your boat", weDo: "We do", sold: "boats sold through Schepenkring", about: "About Schepenkring", aboutLead: "Schepenkring is a nationwide association of independent yacht brokers", aboutRest: "with their own sales harbours throughout the Netherlands — so you can always view a boat on the water, with a broker near you.", aboutText: "From the first viewing to the handover: a Schepenkring broker guides buyers and sellers under the HISWA terms.", latest: "New in our listings", latestLead: "Pre-owned motor and sailing boats lying in our sales harbours right now.", all: "All boats", onRequest: "Price on request", underOffer: "Under offer", soldBadge: "Sold", fresh: "New", cats: "What are you looking for?", motor: "Motor yachts", sail: "Sailing yachts", sloep: "Launches & tenders", classic: "Flat-bottoms & classics", boats: "boats", view: "View", svcTitle: "Everything around buying and selling", svcLead: "A broker arranges more than the sale alone. These are Schepenkring's services.", sellKicker: "Sell a boat", sellTitle: "We sell your boat", sellCta: "Register your boat", valuation: "Free valuation", action: "Offer", actionCta: "See the offer", locKicker: "Locations", locTitle: "Seven sales harbours,", locTitle2: "one network.", locLead: "View boats on the water with a broker near you. Choose a location on the map.", route: "Directions", details: "View location", map: "Map of all locations", news: "News", newsAll: "All posts", empty: "Current listings appear as soon as they are available." },
  de: { browse: "Angebot ansehen", sell: "Boot verkaufen", weDo: "Wir bieten", sold: "über Schepenkring verkaufte Boote", about: "Über Schepenkring", aboutLead: "Schepenkring ist ein landesweiter Verbund unabhängiger Yachtmakler", aboutRest: "mit eigenen Verkaufshäfen in den ganzen Niederlanden — so besichtigen Sie Boote immer im Wasser, bei einem Makler in Ihrer Nähe.", aboutText: "Von der ersten Besichtigung bis zur Übergabe: Ein Schepenkring-Makler begleitet Käufer und Verkäufer nach den HISWA-Bedingungen.", latest: "Neu im Angebot", latestLead: "Gebrauchte Motor- und Segelboote, die jetzt in unseren Verkaufshäfen liegen.", all: "Alle Boote", onRequest: "Preis auf Anfrage", underOffer: "Unter Angebot", soldBadge: "Verkauft", fresh: "Neu", cats: "Wonach suchen Sie?", motor: "Motoryachten", sail: "Segelyachten", sloep: "Schaluppen & Tender", classic: "Plattbodenschiffe & Klassiker", boats: "Boote", view: "Ansehen", svcTitle: "Alles rund um Kauf und Verkauf", svcLead: "Ein Makler übernimmt mehr als nur den Verkauf. Das sind die Services von Schepenkring.", sellKicker: "Boot verkaufen", sellTitle: "Wir verkaufen Ihr Boot", sellCta: "Boot anmelden", valuation: "Kostenlose Wertermittlung", action: "Aktion", actionCta: "Zur Aktion", locKicker: "Standorte", locTitle: "Sieben Verkaufshäfen,", locTitle2: "ein Netzwerk.", locLead: "Besichtigen Sie Boote im Wasser bei einem Makler in Ihrer Nähe. Wählen Sie einen Standort auf der Karte.", route: "Route", details: "Standort ansehen", map: "Karte aller Standorte", news: "News", newsAll: "Alle Beiträge", empty: "Das aktuelle Angebot erscheint, sobald es verfügbar ist." },
  fr: { browse: "Voir les bateaux", sell: "Vendre mon bateau", weDo: "Nous faisons", sold: "bateaux vendus via Schepenkring", about: "À propos de Schepenkring", aboutLead: "Schepenkring est une association nationale de courtiers en yachts indépendants", aboutRest: "disposant de leurs propres ports de vente aux Pays-Bas — pour visiter un bateau à flot, chez un courtier près de chez vous.", aboutText: "De la première visite à la remise : un courtier Schepenkring accompagne acheteurs et vendeurs selon les conditions HISWA.", latest: "Nouveautés", latestLead: "Bateaux à moteur et voiliers d’occasion actuellement dans nos ports de vente.", all: "Tous les bateaux", onRequest: "Prix sur demande", underOffer: "Sous offre", soldBadge: "Vendu", fresh: "Nouveau", cats: "Que recherchez-vous ?", motor: "Yachts à moteur", sail: "Voiliers", sloep: "Chaloupes & annexes", classic: "Fonds plats & classiques", boats: "bateaux", view: "Voir", svcTitle: "Tout pour acheter et vendre", svcLead: "Un courtier fait bien plus que vendre. Voici les services de Schepenkring.", sellKicker: "Vendre", sellTitle: "Nous vendons votre bateau", sellCta: "Inscrire mon bateau", valuation: "Estimation gratuite", action: "Offre", actionCta: "Voir l’offre", locKicker: "Agences", locTitle: "Sept ports de vente,", locTitle2: "un seul réseau.", locLead: "Visitez des bateaux à flot chez un courtier près de chez vous. Choisissez une agence sur la carte.", route: "Itinéraire", details: "Voir l’agence", map: "Carte de toutes les agences", news: "Actualités", newsAll: "Toutes les actualités", empty: "Les annonces s’affichent dès qu’elles sont disponibles." },
} as const;

const serviceImages: Record<string, string> = {
  "/services/jachtexperts": "/sk/svc-expert-960.webp", "/services/jachthavens": "/sk/svc-havens-960.webp", "/services/jachttransport": "/sk/svc-transport-960.webp",
  "/taxatie": "/sk/svc-taxatie-960.webp", "/services/vaarberichten": "/sk/svc-vaarberichten-960.webp", "/services/hiswa-vereniging": "/sk/svc-hiswa-960.webp",
};

type FacetsWithStats = Facets & { total?: number };

/** Search types when the live facets are unavailable (the catalogue's own vessel types, without counts). */
const vesselTypes = ["motor_yacht", "sailing_yacht", "sloop", "tender", "rib", "catamaran", "barge"];

/**
 * The home page path is shared with the NauticSecure platform. Its default hero copy ("Koop en verkoop je boot met" +
 * a separately styled accent word) reads as a cut-off heading here, so those default texts fall back to Schepenkring's own.
 */
const platformDefaults = new Set([...Object.values(platformHome.title), ...Object.values(platformHome.description)].map(text => tx("nl", { nl: text, en: text, de: text, fr: text })));
function skPublished(snapshot?: Snapshot): Snapshot | undefined {
  if (!snapshot) return snapshot;
  const fields = Object.fromEntries(Object.entries(snapshot.fields).filter(([key, value]) => !(key.startsWith("hero.") && typeof value === "string" && platformDefaults.has(value.trim()))));
  return { ...snapshot, fields };
}

export async function SkHome({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [platformPage, list, facetRead] = await Promise.all([
    publishedPage("/" + locale, locale, true),
    publicYachtData<ListingCard[]>("?sort=newest"),
    publicYachtData<FacetsWithStats>("/filters"),
  ]);
  const published = skPublished(platformPage);
  const listings = (list.payload?.data ?? []).slice(0, 8);
  const facets = facetRead.payload?.data;
  const total = facets?.total ?? listings.length;
  const count = (type: string) => facets?.vessel_type?.find(item => item.value === type)?.count;
  const number = new Intl.NumberFormat(intlLocale[locale]);
  const local = (href: string) => `/${locale}${href}`;
  const binding = { path: "/", key: "home", fields: {
    "hero.title": t(locale, skHome.intro.title), "hero.description": t(locale, skHome.intro.body[0]),
    "cta.label": c.browse, "cta.href": local("/yachts"),
    "body.title": c.aboutLead, "body.description": c.aboutRest,
    sections: [] as Section[],
  } };
  // The home page's fixed blocks are CMS sections (same field set as every page): heading, text, button and photo per block.
  const block = {
    about: { id: "home-about", type: "text", title: c.about, body: skHtml([c.aboutText]) },
    latest: { id: "home-latest", type: "text", title: c.latest, body: skHtml([c.latestLead]) },
    cats: { id: "home-cats", type: "text", title: c.cats },
    services: { id: "home-services", type: "text", title: c.svcTitle, body: skHtml([c.svcLead]) },
    sell: { id: "home-sell", type: "text", title: c.sellTitle, body: skHtml([t(locale, skPages["boot-verkopen"]?.intro)], { items: skHome.usps.map(item => t(locale, item)), ordered: true }), cta: { label: c.sellCta, href: local("/verkopen/start") } },
    ...(skPages.actie ? { action: { id: "home-action", type: "text", title: t(locale, skPages.actie.title), body: skHtml([t(locale, skPages.actie.intro)]), cta: { label: c.actionCta, href: local("/actie") } } } : {}),
    locations: { id: "home-locations", type: "text", title: c.locTitle, body: skHtml([c.locLead]) },
  } satisfies Record<string, Section>;
  binding.fields.sections = Object.values(block);
  const fixed = Object.values(block).map(item => item.id);
  const fact = (value: string) => skHome.numbers.find(item => item.value === value);
  const categories = [
    { label: c.motor, image: "/sk/cat-motorjacht-960.webp", href: "/yachts?vessel_type%5B%5D=motor_yacht", n: count("motor_yacht") },
    { label: c.sail, image: "/sk/hero-sailing-960.webp", href: "/yachts?vessel_type%5B%5D=sailing_yacht", n: count("sailing_yacht") },
    { label: c.sloep, image: "/sk/cat-sloep-960.webp", href: "/yachts?vessel_type%5B%5D=tender", n: count("tender") },
    { label: c.classic, image: "/sk/cat-platbodem-960.webp", href: "/yachts", n: undefined },
  ];
  const services = skNav.services.links.map(link => ({ title: tr(locale, link.label), text: tr(locale, link.text ?? link.label), href: local(link.href), image: serviceImages[link.href] }));
  return <InlineCms locale={locale} nativeFallback={locale !== "nl"} binding={binding} published={published}>
    <main id="inhoud" className="sk" lang={locale}>
      <div className="sk-hero-frame">
        <section className="sk-hero" data-sk-hero aria-labelledby="sk-home-title">
          <div className="sk-hero-media"><SkImage field="hero.image" src="/sk/hero-blue.webp" alt="" priority sizes="100vw" /><EditField name="hero.image" label="Hoofdfoto" /></div>
          <div className="sk-hero-grid">
            <div className="sk-hero-copy">
              <h1 id="sk-home-title" className="sk-display"><InlineText name="hero.title" label="Paginakop" fallback={binding.fields["hero.title"]} /></h1>
              <p className="sk-hero-lead"><InlineText name="hero.description" label="Introductie" fallback={binding.fields["hero.description"]} /></p>
              <div className="sk-actions">
                <Link prefetch={false} className="sk-btn sk-btn-light" href={local("/yachts")}>{c.browse}<ArrowUpRight size={16} aria-hidden="true" /></Link>
                <Link prefetch={false} className="sk-btn sk-btn-glass" href={local("/boot-verkopen/verkoop-uw-boot")}>{c.sell}<ArrowUpRight size={16} aria-hidden="true" /></Link>
              </div>
            </div>
            <nav className="sk-hero-wedo" aria-label={c.weDo}>
              <span>{c.weDo} /</span>
              {[skNav.buy, skNav.sell].map(group => <Link prefetch={false} key={group.key} href={local(group.href)}>{tr(locale, group.label)}<i aria-hidden="true" /></Link>)}
              <Link prefetch={false} href={local("/taxatie")}>{tr(locale, { nl: "Taxatie", en: "Valuation", de: "Wertgutachten", fr: "Estimation" })}<i aria-hidden="true" /></Link>
              <Link prefetch={false} href={local("/vestigingen")}>{tr(locale, { nl: "Verkoophavens", en: "Sales harbours", de: "Verkaufshäfen", fr: "Ports de vente" })}<i aria-hidden="true" /></Link>
            </nav>
          </div>
          <div className="sk-search">
            <SkHomeSearch locale={locale} total={total} types={facets?.vessel_type?.length ? facets.vessel_type.map(item => ({ value: item.value, label: vesselName(item.value, locale), count: item.count })) : vesselTypes.map(value => ({ value, label: vesselName(value, locale) }))}
              makes={(facets?.make ?? []).map(item => item.value)} places={(facets?.location ?? []).map(item => item.value)} offices={(facets?.office ?? []).map(item => ({ value: item.value, label: item.name, count: item.count }))} />
          </div>
          <div className="sk-hero-proof">
            <div className="sk-avatars" aria-hidden="true">{skLocations.slice(0, 3).map(item => item.card && <img key={item.slug} src={avatarSrc(item.card)} alt="" width={52} height={52} />)}</div>
            <strong>{locale === "en" ? fact("12.000+")?.value_en : fact("12.000+")?.value}</strong>
            <span>{c.sold}</span>
          </div>
        </section>
      </div>

      <section className="sk-section sk-about" aria-labelledby="sk-about">
        <div className="sk-wrap sk-about-grid">
          <p className="sk-label"><SkPart section={block.about} part="title" /></p>
          <h2 id="sk-about" className="sk-statement"><InlineText name="body.title" label="Sectiekop" fallback={binding.fields["body.title"]} /> <em><InlineText name="body.description" label="Sectietekst" fallback={binding.fields["body.description"]} /></em></h2>
        </div>
        <div className="sk-about-bottom">
          <div className="sk-about-boat"><img src="/sk/boat-cutout-800.webp" srcSet="/sk/boat-cutout-800.webp 800w, /sk/boat-cutout.webp 1655w" sizes="(max-width: 720px) 100vw, 900px" alt="" loading="lazy" fetchPriority="low" decoding="async" /></div>
          <div className="sk-about-side">
            <SkPart section={block.about} part="body" className="sk-about-text" />
            <ul className="sk-slash-stats">
              {["35+", "12.000+", "7"].map(value => { const item = fact(value); return item && <li key={value}><strong>{locale === "en" ? item.value_en : item.value}</strong><span>{t(locale, item.label)}</span></li>; })}
              <li className="sk-slash-go"><Link prefetch={false} className="sk-round" href={local("/vestigingen/vereniging-schepenkring")} aria-label={tr(locale, { nl: "Over de vereniging", en: "About the association", de: "Über den Verbund", fr: "À propos de l’association" })}><ArrowUpRight size={18} aria-hidden="true" /></Link></li>
            </ul>
          </div>
        </div>
      </section>

      <section className="sk-section sk-tint" aria-labelledby="sk-latest">
        <div className="sk-wrap">
          <header className="sk-head"><div><p className="sk-label">{c.browse}</p><h2 id="sk-latest" className="sk-h2"><SkPart section={block.latest} part="title" /></h2><SkPart section={block.latest} part="body" className="sk-lead" /></div>
            <Link prefetch={false} className="sk-btn sk-btn-navy" href={local("/yachts")}>{c.all} {total ? `(${number.format(total)})` : ""}<ArrowUpRight size={16} aria-hidden="true" /></Link></header>
          {listings.length ? <div className="sk-yachts">{listings.map((listing, index) => {
            const image = listing.hero_image ? imageProps(listing.hero_image, listing.title, locale) : undefined;
            const price = listing.status === "sold" ? c.soldBadge : money(listing.asking_price_minor, listing.currency, locale) ?? c.onRequest;
            const badge = listing.status === "sold" ? [c.soldBadge, "sk-badge-grey"] : listing.status === "reserved" ? [c.underOffer, "sk-badge-amber"] : index < 3 ? [c.fresh, ""] : undefined;
            return <article className="sk-yacht" key={listing.id}>
              <div className="sk-yacht-media">{badge && <span className={`sk-badge ${badge[1]}`}>{badge[0]}</span>}
                {image?.src ? <img src={image.src} srcSet={image.srcSet} sizes="(max-width: 720px) 84vw, (max-width: 1180px) 33vw, 320px" alt={image.alt} loading="lazy" fetchPriority="low" decoding="async" /> : <span className="sk-yacht-placeholder"><Anchor size={30} aria-hidden="true" /></span>}</div>
              <div className="sk-yacht-body">
                <h3><Link prefetch={false} href={listingPath(locale, listing.slug)}>{listing.title}</Link></h3>
                <p className="sk-yacht-facts">{[listing.build_year, metres(listing.loa_cm, locale), vesselName(listing.vessel_type, locale)].filter(Boolean).join(" · ")}</p>
                <div className="sk-yacht-foot"><span className="sk-yacht-price">{price}</span>{listing.location && <span className="sk-yacht-place"><MapPin size={13} aria-hidden="true" />{listing.location}</span>}</div>
              </div>
            </article>;
          })}</div> : <p className="sk-muted">{c.empty}</p>}
        </div>
      </section>

      <section className="sk-section" aria-labelledby="sk-cats">
        <div className="sk-wrap">
          <header className="sk-head"><div><h2 id="sk-cats" className="sk-h2"><SkPart section={block.cats} part="title" /></h2></div></header>
          <div className="sk-cats">{categories.map(item => <Link prefetch={false} key={item.label} className="sk-cat" href={local(item.href)}>
            <img src={item.image} srcSet={photoSrcSet(item.image)} sizes="(max-width: 720px) 50vw, 25vw" alt="" loading="lazy" fetchPriority="low" decoding="async" /><span className="sk-cat-go sk-round" aria-hidden="true"><ArrowUpRight size={18} /></span>
            <strong>{item.label}</strong><span>{item.n ? `${number.format(item.n)} ${c.boats}` : c.view}</span>
          </Link>)}</div>
        </div>
      </section>

      <section className="sk-section sk-white" aria-labelledby="sk-svc">
        <div className="sk-wrap sk-svc-grid">
          <div>
            <p className="sk-label">{tr(locale, skNav.services.label)}</p>
            <h2 id="sk-svc" className="sk-h2"><SkPart section={block.services} part="title" /></h2>
            <SkPart section={block.services} part="body" className="sk-lead" />
            <SkAccordion items={services} more={c.view} />
          </div>
          <div className="sk-svc-photos" aria-hidden="true">
            <img src="/sk/svc-expert-960.webp" srcSet={photoSrcSet("/sk/svc-expert-960.webp")} sizes="(max-width: 720px) 50vw, 25vw" alt="" loading="lazy" fetchPriority="low" decoding="async" />
            <img src="/sk/svc-havens-960.webp" srcSet={photoSrcSet("/sk/svc-havens-960.webp")} sizes="(max-width: 720px) 50vw, 25vw" alt="" loading="lazy" fetchPriority="low" decoding="async" />
          </div>
        </div>
      </section>

      <section className="sk-section" aria-labelledby="sk-sell">
        <div className="sk-wrap sk-split">
          <div className="sk-split-media"><SkImage field="sections.home-sell.image" src="/sk/sell-handover.webp" alt="" />
            <div className="sk-split-badge"><strong>{fact("12.000+")?.value}</strong><span>{t(locale, fact("12.000+")?.label)}</span></div></div>
          <div>
            <p className="sk-label">{c.sellKicker}</p>
            <h2 id="sk-sell" className="sk-h2"><SkPart section={block.sell} part="title" /></h2>
            <SkPart section={block.sell} part="body" className="sk-lead sk-sell-text" />
            <div className="sk-actions">
              <SkPartButton section={block.sell} className="sk-btn sk-btn-navy" />
              <Link prefetch={false} className="sk-btn sk-btn-outline" href={local("/taxatie")}>{c.valuation}<ArrowUpRight size={16} aria-hidden="true" /></Link>
            </div>
          </div>
        </div>
      </section>

      {skPages.actie && <section className="sk-section-tight" aria-labelledby="sk-action"><div className="sk-wrap">
        <div className="sk-action">
          <div className="sk-action-media">{block.action && <SkImage field="sections.home-action.image" src="/sk/actie-ligplaats.webp" alt="" />}</div>
          <div className="sk-action-copy">
            <span className="sk-pill">{c.action}</span>
            {block.action && <><h2 id="sk-action" className="sk-h2"><SkPart section={block.action} part="title" /></h2>
            <SkPart section={block.action} part="body" className="sk-action-text" />
            <div className="sk-actions"><SkPartButton section={block.action} className="sk-btn sk-btn-light" /></div></>}
          </div>
        </div>
      </div></section>}

      <section className="sk-section" aria-labelledby="sk-locs">
        <div className="sk-wrap">
          <header className="sk-head"><div><p className="sk-label">{c.locKicker}</p><h2 id="sk-locs" className="sk-h2"><SkPart section={block.locations} part="title" suffix={<> <em>{c.locTitle2}</em></>} /></h2><SkPart section={block.locations} part="body" className="sk-lead" /></div>
            <Link prefetch={false} className="sk-btn sk-btn-outline" href={local("/vestigingen")}>{skLocations.length} {c.locKicker.toLowerCase()}<ArrowUpRight size={16} aria-hidden="true" /></Link></header>
          <SkLocator items={locatorItems(locale)} labels={{ map: c.map, route: c.route, details: c.details }} />
        </div>
      </section>

      {/* Sections an editor adds beyond the fixed home blocks. */}
      <SkSections defaults={[]} exclude={fixed} />

    </main>
  </InlineCms>;
}
