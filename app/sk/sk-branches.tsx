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
import { skCopy } from "./sk-page";
import "./sk.css";

const copy = {
  nl: { photo: "Op de foto", teamOf: "Het team van", title: "Vestigingen", map: "Kaart met alle vestigingen", route: "Route", details: "Bekijk vestiging", address: "Adres", phone: "Telefoon", email: "E-mail", hours: "Openingstijden", team: "Uw makelaars", boats: "Boten in deze haven", gallery: "Impressie", association: "Over de vereniging", call: "Bel de vestiging", plan: "Plan uw route", since: "Sinds", all: "Alle vestigingen" },
  en: { photo: "In the photo", teamOf: "The team of", title: "Locations", map: "Map of all locations", route: "Directions", details: "View location", address: "Address", phone: "Phone", email: "Email", hours: "Opening hours", team: "Your brokers", boats: "Boats in this harbour", gallery: "Impressions", association: "About the association", call: "Call this branch", plan: "Plan your route", since: "Since", all: "All locations" },
  de: { photo: "Auf dem Foto", teamOf: "Das Team von", title: "Standorte", map: "Karte aller Standorte", route: "Route", details: "Standort ansehen", address: "Adresse", phone: "Telefon", email: "E-Mail", hours: "Öffnungszeiten", team: "Ihre Makler", boats: "Boote in diesem Hafen", gallery: "Eindrücke", association: "Über den Verbund", call: "Standort anrufen", plan: "Route planen", since: "Seit", all: "Alle Standorte" },
  fr: { photo: "Sur la photo", teamOf: "L’équipe de", title: "Agences", map: "Carte de toutes les agences", route: "Itinéraire", details: "Voir l’agence", address: "Adresse", phone: "Téléphone", email: "E-mail", hours: "Horaires", team: "Vos courtiers", boats: "Bateaux dans ce port", gallery: "Impressions", association: "À propos de l’association", call: "Appeler l’agence", plan: "Planifier l’itinéraire", since: "Depuis", all: "Toutes les agences" },
} as const;

const routeUrl = (branch: SkBranch) => branch.route ?? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([branch.street, branch.postcode, branch.city].filter(Boolean).join(", "))}`;
/** Boats of one branch: the overview filtered on the branch's harbour (as the old site's ?kantoor= filter). */
const boatsHref = (branch: SkBranch, locale: Locale) => `/${locale}/yachts?location=${encodeURIComponent(branch.short)}`;
/** Team photos that show exactly the listed brokers; other photos are captioned as the branch team, so no face is paired with the wrong name. */
const fullTeamPhoto = new Set(["jachtmakelaardij-lelystad", "jachtmakelaardij-gelderland", "jachtmakelaardij-randmeren", "jachtmakelaardij-heeg"]);
const pictured = (branch: SkBranch) => fullTeamPhoto.has(branch.slug) ? branch.contacts.map(item => item.name) : undefined;
const listNames = (names: string[], locale: Locale) => new Intl.ListFormat(locale, { type: "conjunction" }).format(names);
const address = (branch: SkBranch) => [branch.marina, branch.street, [branch.postcode, branch.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");

export function locatorItems(locale: Locale): LocatorItem[] {
  return skBranches.filter(item => item.branch && item.lat && item.lng).map(item => ({
    slug: item.slug, name: item.name, short: item.short, place: item.city ?? item.short, address: address(item), phone: item.phone,
    hours: t(locale, item.hours), image: item.card, lat: item.lat!, lng: item.lng!, href: `/${locale}/vestigingen/${item.slug}`, route: routeUrl(item),
  }));
}

export async function branchesMetadata(locale: Locale): Promise<Metadata> {
  const page = skPages.vestigingen;
  const published = publishedMetadata(await publishedPage(`/${locale}/vestigingen`, locale));
  return { title: t(locale, page.seo.title), description: t(locale, page.seo.description), ...published, alternates: { ...localeAlternates(locale, "/vestigingen"), ...Object.fromEntries(Object.entries(published.alternates ?? {}).filter(([, v]) => v)) } };
}

export async function BranchesPage({ locale }: { locale: Locale }) {
  const page = skPages.vestigingen;
  const c = copy[locale];
  const published = await publishedPage(`/${locale}/vestigingen`, locale);
  const association = skBranches.find(item => !item.branch);
  const { sections, images } = toSections(page, locale, { faqTitle: skCopy[locale].faq });
  const binding = { path: "/vestigingen", key: "sk-vestigingen", fields: { "hero.title": t(locale, page.title), "hero.description": t(locale, page.intro), sections } };
  return <InlineCms locale={published?.locale === "fr" ? "fr" : contentLocale(locale)} nativeFallback={locale !== "nl"} binding={binding} published={published}>
    <main id="inhoud" className="sk" lang={locale}>
      <SkPageHero crumbs={[{ href: `/${locale}`, label: skCopy[locale].home }, { label: c.title }]} eyebrow={`${locatorItems(locale).length} ${c.title.toLowerCase()}`} title={t(locale, page.title)} intro={t(locale, page.intro)} image="/sk/svc-havens.webp" imageAlt="" />
      <section className="sk-section-tight" style={{ paddingTop: 8 }}>
        <div className="sk-wrap"><SkLocator items={locatorItems(locale)} labels={{ map: c.map, route: c.route, details: c.details }} /></div>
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
    </main>
  </InlineCms>;
}

export async function branchMetadata(slug: string, locale: Locale): Promise<Metadata> {
  const branch = skBranches.find(item => item.slug === slug);
  if (!branch) notFound();
  const published = publishedMetadata(await publishedPage(`/${locale}/vestigingen/${slug}`, locale));
  return { title: `${branch.name} | ${skBrand.name}`, description: t(locale, branch.description), ...published, alternates: { ...localeAlternates(locale, `/vestigingen/${slug}`), ...Object.fromEntries(Object.entries(published.alternates ?? {}).filter(([, v]) => v)) } };
}

export async function BranchPage({ slug, locale }: { slug: string; locale: Locale }) {
  const branch = skBranches.find(item => item.slug === slug);
  if (!branch) notFound();
  const c = copy[locale];
  const published = await publishedPage(`/${locale}/vestigingen/${slug}`, locale);
  // Section photos: never repeat the (small) team portrait shown next to the brokers; use the harbour gallery instead.
  const harbour = branch.gallery.map(item => item.image).filter(src => src !== branch.gallery[0]?.image);
  const branchSections = branch.sections.map((section, i) => section.image && section.image === branch.team ? { ...section, image: harbour[i] ?? null } : section);
  const { sections, images } = toSections({ sections: branchSections, faq: [] }, locale);
  const hero = branch.gallery[0]?.image ?? branch.card ?? "/sk/hero-marina.webp";
  const binding = { path: `/vestigingen/${slug}`, key: `sk-branch-${slug}`, fields: { "hero.title": branch.name, "hero.description": t(locale, branch.description), sections } };
  const phone = branch.phone ?? skBrand.phone;
  return <InlineCms locale={published?.locale === "fr" ? "fr" : contentLocale(locale)} nativeFallback={locale !== "nl"} binding={binding} published={published}>
    <main id="inhoud" className="sk" lang={locale}>
      <SkPageHero crumbs={[{ href: `/${locale}`, label: skCopy[locale].home }, { href: `/${locale}/vestigingen`, label: c.title }, { label: branch.short }]}
        eyebrow={branch.marina ?? c.title} title={branch.name} intro={t(locale, branch.description)} image={hero} imageAlt={branch.name}
        action={branch.branch ? { label: c.boats, href: boatsHref(branch, locale) } : undefined}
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
            {branch.branch && <Link className="sk-btn sk-btn-navy" href={boatsHref(branch, locale)}>{c.boats}<ArrowUpRight size={16} aria-hidden="true" /></Link>}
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
      <div className="sk-section" style={{ paddingTop: 48 }}><SkSections defaults={sections} images={images} phone={{ label: c.call, number: phone }} /></div>
      {branch.gallery.length > 1 && <section className="sk-section-tight sk-sand"><div className="sk-wrap">
        <h2 className="sk-h2" style={{ marginBottom: 24 }}>{c.gallery}</h2>
        <div className="sk-news">{branch.gallery.map(item => <figure key={item.image} style={{ margin: 0 }}><div className="sk-news-media"><img src={item.image} alt={t(locale, item.caption)} loading="lazy" /></div>{item.caption && <figcaption className="sk-muted" style={{ marginTop: 8, fontSize: 15 }}>{t(locale, item.caption)}</figcaption>}</figure>)}</div>
      </div></section>}
      <section className="sk-section-tight"><div className="sk-wrap"><Link className="sk-link" href={`/${locale}/vestigingen`}>{c.all}<ArrowRight size={16} aria-hidden="true" /></Link></div></section>
    </main>
  </InlineCms>;
}
