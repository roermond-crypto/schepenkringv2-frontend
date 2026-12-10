import { ArrowRight, ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { localeAlternates, publishedMetadata, publishedPage } from "../cms-public";
import { contentLocale, type Locale } from "../i18n";
import { InlineCms } from "../components/inline-cms";
import { SkPageHero, SkSections } from "./sk-blocks";
import { SkLocator, type LocatorItem } from "./sk-locator";
import { SkMap } from "./sk-map";
import { skBranches, skPages, t, toSections, type SkBranch } from "./sk-content";
import { skBrand, telHref } from "./sk-data";
import { officeListings, skOffice, skOffices, type SkOffice } from "./sk-api";
import { SkContactForm } from "./sk-contact-form";
import { JsonLd, breadcrumbLd, localBusinessLd } from "./sk-seo";
import { SkYachtCards } from "./sk-yacht-cards";
import { skCopy } from "./sk-page";
import "./sk.css";

const copy = {
  nl: { photo: "Op de foto", teamOf: "Het team van", title: "Vestigingen", map: "Kaart met alle vestigingen", route: "Route", details: "Bekijk vestiging", address: "Adres", phone: "Telefoon", email: "E-mail", hours: "Openingstijden", team: "Uw makelaars", boats: "Boten in deze haven", forSale: "{n} boten te koop in deze haven", viewAll: "Bekijk alle {n} boten in {place}", noBoats: "Er staan op dit moment geen boten van deze vestiging online. Bekijk het volledige aanbod of neem contact op.", boatsError: "Het aanbod van deze vestiging is tijdelijk niet beschikbaar.", allBoats: "Volledig aanbod", write: "Contact met deze vestiging", gallery: "Impressie", association: "Over de vereniging", call: "Bel de vestiging", plan: "Plan uw route", since: "Sinds", all: "Alle vestigingen" },
  en: { photo: "In the photo", teamOf: "The team of", title: "Locations", map: "Map of all locations", route: "Directions", details: "View location", address: "Address", phone: "Phone", email: "Email", hours: "Opening hours", team: "Your brokers", boats: "Boats in this harbour", forSale: "{n} boats for sale in this harbour", viewAll: "View all {n} boats in {place}", noBoats: "No boats from this location are online right now. See all boats for sale or get in touch.", boatsError: "This location’s boats are temporarily unavailable.", allBoats: "All boats for sale", write: "Contact this location", gallery: "Impressions", association: "About the association", call: "Call this branch", plan: "Plan your route", since: "Since", all: "All locations" },
  de: { photo: "Auf dem Foto", teamOf: "Das Team von", title: "Standorte", map: "Karte aller Standorte", route: "Route", details: "Standort ansehen", address: "Adresse", phone: "Telefon", email: "E-Mail", hours: "Öffnungszeiten", team: "Ihre Makler", boats: "Boote in diesem Hafen", forSale: "{n} Boote zum Verkauf in diesem Hafen", viewAll: "Alle {n} Boote in {place} ansehen", noBoats: "Von diesem Standort sind derzeit keine Boote online. Sehen Sie das gesamte Angebot an oder kontaktieren Sie uns.", boatsError: "Das Angebot dieses Standorts ist vorübergehend nicht verfügbar.", allBoats: "Gesamtes Angebot", write: "Diesen Standort kontaktieren", gallery: "Eindrücke", association: "Über den Verbund", call: "Standort anrufen", plan: "Route planen", since: "Seit", all: "Alle Standorte" },
  fr: { photo: "Sur la photo", teamOf: "L’équipe de", title: "Agences", map: "Carte de toutes les agences", route: "Itinéraire", details: "Voir l’agence", address: "Adresse", phone: "Téléphone", email: "E-mail", hours: "Horaires", team: "Vos courtiers", boats: "Bateaux dans ce port", forSale: "{n} bateaux à vendre dans ce port", viewAll: "Voir les {n} bateaux à {place}", noBoats: "Aucun bateau de cette agence n’est en ligne pour le moment. Consultez toute l’offre ou contactez-nous.", boatsError: "L’offre de cette agence est momentanément indisponible.", allBoats: "Toute l’offre", write: "Contacter cette agence", gallery: "Impressions", association: "À propos de l’association", call: "Appeler l’agence", plan: "Planifier l’itinéraire", since: "Depuis", all: "Toutes les agences" },
} as const;

const routeUrl = (branch: SkBranch) => branch.route ?? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([branch.street, branch.postcode, branch.city].filter(Boolean).join(", "))}`;
/** Team photos that show exactly the listed brokers; other photos are captioned as the branch team, so no face is paired with the wrong name. */
const fullTeamPhoto = new Set(["jachtmakelaardij-lelystad", "jachtmakelaardij-gelderland", "jachtmakelaardij-randmeren", "jachtmakelaardij-heeg"]);
const pictured = (branch: SkBranch) => fullTeamPhoto.has(branch.slug) ? branch.contacts.map(item => item.name) : undefined;
const listNames = (names: string[], locale: Locale) => new Intl.ListFormat(locale, { type: "conjunction" }).format(names);
const address = (branch: SkBranch) => [branch.marina, branch.street, [branch.postcode, branch.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");

export function locatorItems(locale: Locale, offices: SkBranch[] = skBranches): LocatorItem[] {
  return offices.filter(item => item.branch && item.lat && item.lng).map(item => ({
    slug: item.slug, name: item.name, short: item.short, place: item.city ?? item.short, address: address(item), phone: item.phone,
    hours: t(locale, item.hours), image: item.card, lat: item.lat!, lng: item.lng!, href: `/${locale}/vestigingen/${item.slug}`, route: routeUrl(item),
  }));
}

export async function branchesMetadata(locale: Locale): Promise<Metadata> {
  const page = skPages.vestigingen;
  const published = publishedMetadata(await publishedPage(`/${locale}/vestigingen`, locale, true));
  return { title: t(locale, page.seo.title), description: t(locale, page.seo.description), ...published, alternates: { ...localeAlternates(locale, "/vestigingen"), ...Object.fromEntries(Object.entries(published.alternates ?? {}).filter(([, v]) => v)) } };
}

export async function BranchesPage({ locale }: { locale: Locale }) {
  const page = skPages.vestigingen;
  const c = copy[locale];
  const published = await publishedPage(`/${locale}/vestigingen`, locale, true);
  const offices = await skOffices();
  const association = offices.find(item => !item.branch);
  const { sections, images } = toSections(page, locale, { faqTitle: skCopy[locale].faq });
  const binding = { path: "/vestigingen", key: "sk-vestigingen", fields: { "hero.title": t(locale, page.title), "hero.description": t(locale, page.intro), sections } };
  return <InlineCms locale={published?.locale === "fr" ? "fr" : contentLocale(locale)} nativeFallback={locale !== "nl"} binding={binding} published={published}>
    <main id="inhoud" className="sk" lang={locale}>
      <SkPageHero crumbs={[{ href: `/${locale}`, label: skCopy[locale].home }, { label: c.title }]} eyebrow={`${locatorItems(locale, offices).length} ${c.title.toLowerCase()}`} title={t(locale, page.title)} intro={t(locale, page.intro)} image="/sk/svc-havens.webp" imageAlt="" />
      <section className="sk-section-tight" style={{ paddingTop: 8 }}>
        <div className="sk-wrap"><SkLocator items={locatorItems(locale, offices)} labels={{ map: c.map, route: c.route, details: c.details }} /></div>
      </section>
      {association && <section className="sk-section-tight"><div className="sk-wrap">
        <Link href={`/${locale}/vestigingen/${association.slug}`} className="sk-related" style={{ gridTemplateColumns: "1fr" }}>
          <span className="sk-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
            <span><strong className="sk-h3" style={{ display: "block" }}>{association.name}</strong><span className="sk-muted">{t(locale, association.description)}</span></span>
            <ArrowRight size={20} aria-hidden="true" />
          </span>
        </Link>
      </div></section>}
      <div className="sk-section"><SkSections defaults={sections} images={images} phone={{ label: skCopy[locale].call, number: skBrand.phone }} /></div>
      <JsonLd data={breadcrumbLd([{ name: skCopy[locale].home, path: `/${locale}` }, { name: c.title, path: `/${locale}/vestigingen` }])} />
    </main>
  </InlineCms>;
}

export async function branchMetadata(slug: string, locale: Locale): Promise<Metadata> {
  const branch = await skOffice(slug);
  if (!branch) notFound();
  const published = publishedMetadata(await publishedPage(`/${locale}/vestigingen/${slug}`, locale, true));
  return { title: `${branch.name} | ${skBrand.name}`, description: t(locale, branch.description), ...published, alternates: { ...localeAlternates(locale, `/vestigingen/${slug}`), ...Object.fromEntries(Object.entries(published.alternates ?? {}).filter(([, v]) => v)) } };
}

export async function BranchPage({ slug, locale }: { slug: string; locale: Locale }) {
  const branch: SkOffice | undefined = await skOffice(slug);
  if (!branch) notFound();
  const c = copy[locale];
  const published = await publishedPage(`/${locale}/vestigingen/${slug}`, locale, true);
  // Section photos: never repeat the (small) team portrait shown next to the brokers; use the harbour gallery instead.
  const harbour = branch.gallery.map(item => item.image).filter(src => src !== branch.gallery[0]?.image);
  const branchSections = branch.sections.map((section, i) => section.image && section.image === branch.team ? { ...section, image: harbour[i] ?? null } : section);
  const { sections, images } = toSections({ sections: branchSections, faq: [] }, locale);
  const hero = branch.gallery[0]?.image ?? branch.card ?? "/sk/hero-marina.webp";
  const binding = { path: `/vestigingen/${slug}`, key: `sk-branch-${slug}`, fields: { "hero.title": branch.name, "hero.description": t(locale, branch.description), sections } };
  const phone = branch.phone ?? skBrand.phone;
  // Boats in this harbour come from the API's own location values (see sk-api officeListings), never from fixed lists.
  const boats = branch.branch ? await officeListings(branch, 8) : undefined;
  const catalogue = (value?: string) => `/${locale}/yachts` + (value ? `?location=${encodeURIComponent(value)}` : "");
  return <InlineCms locale={published?.locale === "fr" ? "fr" : contentLocale(locale)} nativeFallback={locale !== "nl"} binding={binding} published={published}>
    <main id="inhoud" className="sk" lang={locale}>
      <SkPageHero crumbs={[{ href: `/${locale}`, label: skCopy[locale].home }, { href: `/${locale}/vestigingen`, label: c.title }, { label: branch.short }]}
        eyebrow={branch.marina ?? c.title} title={branch.name} intro={t(locale, branch.description)} image={hero} imageAlt={branch.name}
        action={branch.branch ? { label: c.boats, href: "#boten" } : undefined}
        secondary={{ label: c.plan, href: routeUrl(branch) }} phone={{ label: c.call, number: phone }} />
      <section className="sk-section-tight"><div className="sk-wrap sk-branch-top">
        <div className="sk-info">
          <dl>
            <dt><MapPin size={16} aria-hidden="true" /> {c.address}</dt><dd>{address(branch)}</dd>
            {branch.phone && <><dt><Phone size={16} aria-hidden="true" /> {c.phone}</dt><dd><a href={telHref(branch.phone)}>{branch.phone}</a></dd></>}
            {branch.email && <><dt><Mail size={16} aria-hidden="true" /> {c.email}</dt><dd><a href={`mailto:${branch.email}`}>{branch.email}</a></dd></>}
            {branch.hours && <><dt><Clock size={16} aria-hidden="true" /> {c.hours}</dt><dd>{t(locale, branch.hours)}</dd></>}
          </dl>
          <div className="sk-actions">
            <a className="sk-btn sk-btn-outline" href={routeUrl(branch)} target="_blank" rel="noopener noreferrer">{c.plan}<ArrowUpRight size={16} aria-hidden="true" /></a>
            {branch.branch && <a className="sk-btn sk-btn-navy" href="#boten">{c.boats}<ArrowUpRight size={16} aria-hidden="true" /></a>}
          </div>
        </div>
        {branch.lat && branch.lng && <div className="sk-branch-map"><SkMap label={`${c.address}: ${address(branch)}`} maxZoom={13} points={[{ slug: branch.slug, name: branch.name, place: branch.short, lat: branch.lat, lng: branch.lng, href: routeUrl(branch) }]} /></div>}
      </div></section>
      {branch.contacts.length > 0 && <section className="sk-section-tight" style={{ paddingTop: 0 }}><div className="sk-wrap sk-team">
        <h2 className="sk-h3">{c.team}</h2>
        <div className="sk-team-row">
          {branch.team && <figure className="sk-team-photo">
            <img src={branch.team} alt={pictured(branch) ? pictured(branch)!.join(", ") : `${c.teamOf} ${branch.name}`} loading="lazy" />
            <figcaption>{pictured(branch) ? `${c.photo}: ${listNames(pictured(branch)!, locale)}` : `${c.teamOf} ${branch.name}`}</figcaption>
          </figure>}
          <ul className="sk-team-list">{branch.contacts.map(item => <li key={item.name}><strong>{item.name}</strong>{item.role && <span>{t(locale, item.role)}</span>}</li>)}</ul>
        </div>
      </div></section>}
      {boats && <section id="boten" className="sk-section-tight sk-tint" aria-labelledby="sk-branch-boats"><div className="sk-wrap">
        <header className="sk-head"><div><h2 id="sk-branch-boats" className="sk-h2">{c.boats}</h2>{boats.status === "ok" && <p className="sk-lead" role="status">{c.forSale.replace("{n}", String(boats.total))}</p>}</div></header>
        {boats.status === "ok" && boats.listings.length > 0 ? <SkYachtCards listings={boats.listings} locale={locale} /> : <p className="sk-muted" role={boats.status === "error" ? "alert" : undefined}>{boats.status === "error" ? c.boatsError : c.noBoats}</p>}
        <div className="sk-actions" style={{ marginTop: 24 }}>
          {boats.status === "ok" && boats.href && <Link className="sk-btn sk-btn-navy" href={`/${locale}/yachts?${boats.href}`}>{c.viewAll.replace("{n}", String(boats.total)).replace("{place}", branch.short)}<ArrowUpRight size={16} aria-hidden="true" /></Link>}
          {boats.status === "ok" && !boats.href && boats.values.map(value => <Link key={value.value} className="sk-btn sk-btn-navy" href={catalogue(value.value)}>{c.viewAll.replace("{n}", String(value.count)).replace("{place}", value.value)}<ArrowUpRight size={16} aria-hidden="true" /></Link>)}
          {boats.status !== "ok" && <Link className="sk-btn sk-btn-navy" href={catalogue()}>{c.allBoats}<ArrowUpRight size={16} aria-hidden="true" /></Link>}
        </div>
      </div></section>}
      <div className="sk-section" style={{ paddingTop: 48 }}><SkSections defaults={sections} images={images} phone={{ label: c.call, number: phone }} /></div>
      {branch.branch && <section id="contact" className="sk-section-tight" aria-label={c.write}><div className="sk-wrap" style={{ maxWidth: 860 }}><SkContactForm locale={locale} office={branch.slug} offices={[{ slug: branch.slug, name: branch.name, id: branch.id }]} /></div></section>}
      {branch.gallery.length > 1 && <section className="sk-section-tight sk-sand"><div className="sk-wrap">
        <h2 className="sk-h2" style={{ marginBottom: 24 }}>{c.gallery}</h2>
        <div className="sk-news">{branch.gallery.map(item => <figure key={item.image} style={{ margin: 0 }}><div className="sk-news-media"><img src={item.image} alt={t(locale, item.caption)} loading="lazy" /></div>{item.caption && <figcaption className="sk-muted" style={{ marginTop: 8, fontSize: 15 }}>{t(locale, item.caption)}</figcaption>}</figure>)}</div>
      </div></section>}
      <section className="sk-section-tight"><div className="sk-wrap"><Link className="sk-link" href={`/${locale}/vestigingen`}>{c.all}<ArrowRight size={16} aria-hidden="true" /></Link></div></section>
      <JsonLd data={[...(branch.branch ? [localBusinessLd(branch, locale)] : []), breadcrumbLd([{ name: skCopy[locale].home, path: `/${locale}` }, { name: c.title, path: `/${locale}/vestigingen` }, { name: branch.name, path: `/${locale}/vestigingen/${slug}` }])]} />
    </main>
  </InlineCms>;
}
