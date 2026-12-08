import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { localeAlternates, publishedMetadata, publishedPage } from "../cms-public";
import { contentLocale, type Locale } from "../i18n";
import { InlineCms } from "../components/inline-cms";
import { SkPageHero, SkSections, type Crumb } from "./sk-blocks";
import { localHref, pageHero, skPages, t, toSections } from "./sk-content";
import { skBrand } from "./sk-data";
import { skNav, tr } from "./sk-nav";
import { RelatedLinks } from "./sk-related";
import { articleDate } from "./sk-news";
import "./sk.css";

export const skCopy = {
  nl: { faq: "Veelgestelde vragen", call: "Bel ons direct", ctaTitle: "Klaar voor de volgende stap?", ctaBody: "Een makelaar bij u in de buurt helpt u graag verder, met kopen én verkopen.", sellCta: "Meld uw boot aan", offer: "Bekijk het aanbod", contact: "Neem contact op", related: "Ook interessant", news: "Nieuws", home: "Home", services: "Services", locations: "Vestigingen" },
  en: { faq: "Frequently asked questions", call: "Call us directly", ctaTitle: "Ready for the next step?", ctaBody: "A broker near you is happy to help, whether you are buying or selling.", sellCta: "Register your boat", offer: "View boats for sale", contact: "Get in touch", related: "You may also like", news: "News", home: "Home", services: "Services", locations: "Locations" },
  de: { faq: "Häufige Fragen", call: "Rufen Sie uns an", ctaTitle: "Bereit für den nächsten Schritt?", ctaBody: "Ein Makler in Ihrer Nähe hilft Ihnen gern weiter – beim Kauf und beim Verkauf.", sellCta: "Boot anmelden", offer: "Angebot ansehen", contact: "Kontakt aufnehmen", related: "Auch interessant", news: "News", home: "Startseite", services: "Services", locations: "Standorte" },
  fr: { faq: "Questions fréquentes", call: "Appelez-nous", ctaTitle: "Prêt pour la prochaine étape ?", ctaBody: "Un courtier près de chez vous vous aide volontiers, pour acheter comme pour vendre.", sellCta: "Inscrire mon bateau", offer: "Voir les bateaux", contact: "Nous contacter", related: "À voir aussi", news: "Actualités", home: "Accueil", services: "Services", locations: "Agences" },
} as const;

/** Which menu a page belongs to (eyebrow, crumbs and related links). */
function groupOf(key: string) {
  if (/^(nieuws|blog)\//.test(key)) return undefined;
  if (key.startsWith("services")) return skNav.services;
  if (key.startsWith("boot-kopen")) return skNav.buy;
  if (key.includes("verkopen") || key === "taxatie") return skNav.sell;
  return undefined;
}

export async function skMetadata(key: string, locale: Locale): Promise<Metadata> {
  const page = skPages[key];
  if (!page) notFound();
  const published = publishedMetadata(await publishedPage(`/${locale}/${key}`, locale));
  const defaults = localeAlternates(locale, "/" + key);
  return {
    title: t(locale, page.seo.title), description: t(locale, page.seo.description), ...published,
    alternates: { ...defaults, ...Object.fromEntries(Object.entries(published.alternates ?? {}).filter(([, value]) => value)) },
  };
}

/** Any content page from the Schepenkring site: split hero, CMS sections (editable per language), CTA band. */
export async function SkContentPage({ pageKey, locale, children, action, afterHero, hideCta = true }: { pageKey: string; locale: Locale; children?: ReactNode; afterHero?: ReactNode; action?: { label: string; href: string }; hideCta?: boolean }) {
  const page = skPages[pageKey];
  if (!page) notFound();
  const c = skCopy[locale];
  const group = groupOf(pageKey);
  const selling = group === skNav.sell;
  const published = await publishedPage(`/${locale}/${pageKey}`, locale);
  const primary = action ?? (selling ? { label: c.sellCta, href: `/${locale}/verkopen/start` } : { label: c.offer, href: `/${locale}/yachts` });
  const { sections, images } = toSections(page, locale, {
    faqTitle: c.faq,
    cta: hideCta ? undefined : { title: c.ctaTitle, body: c.ctaBody, label: primary.label, href: primary.href },
  });
  const crumbs: Crumb[] = [{ href: `/${locale}`, label: c.home }];
  if (page.date) crumbs.push({ href: `/${locale}/${pageKey.split("/")[0]}`, label: pageKey.startsWith("blog/") ? "Blog" : c.news });
  if (group && group.href.slice(1) !== pageKey) crumbs.push({ href: localHref(group.href, locale), label: tr(locale, group.label) });
  crumbs.push({ label: t(locale, page.title) });
  const binding = { path: "/" + pageKey, key: "sk-" + pageKey.replaceAll("/", "-"), fields: {
    "hero.title": t(locale, page.title), "hero.description": t(locale, page.intro),
    "cta.label": primary.label, "cta.href": primary.href, sections,
  } };
  const phone = { label: c.call, number: skBrand.phone };
  return <InlineCms locale={published?.locale === "fr" ? "fr" : contentLocale(locale)} nativeFallback={locale !== "nl"} binding={binding} published={published}>
    <main id="inhoud" className="sk" lang={locale}>
      <SkPageHero crumbs={crumbs} eyebrow={page.date ? `${pageKey.startsWith("blog/") ? "Blog" : c.news} · ${articleDate(locale, page.date)}` : group ? tr(locale, group.label) : "Schepenkring"}
        title={t(locale, page.title)} intro={t(locale, page.intro)} image={pageHero[pageKey] ?? page.image ?? "/sk/hero-marina.webp"} imageAlt={t(locale, page.title)}
        action={primary} secondary={{ label: c.contact, href: `/${locale}/contact` }} phone={phone} />
      {afterHero}
      <div className="sk-section"><SkSections defaults={sections} images={images} phone={phone} /></div>
      {children}
      {group && <section className="sk-section-tight sk-sand"><div className="sk-wrap">
        <h2 className="sk-h3" style={{ marginBottom: 18 }}>{c.related}</h2>
        <RelatedLinks locale={locale} links={group.links.filter(link => link.href.slice(1) !== pageKey).slice(0, 6).map(link => ({ href: localHref(link.href, locale), label: tr(locale, link.label) }))} />
      </div></section>}
    </main>
  </InlineCms>;
}
