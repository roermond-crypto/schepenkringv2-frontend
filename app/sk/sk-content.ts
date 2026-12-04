import "server-only";
import type { Section } from "../cms";
import type { Locale } from "../i18n";
import pagesJson from "./content/pages.json";
import extraPagesJson from "./content/extra-pages.json";
import locationsJson from "./content/locations.json";
import homeJson from "./content/home.json";
import faqJson from "./content/faq.json";
import type { L } from "./sk-nav";

export type SkSection = { id: string; title: L | null; body: L[]; bullets?: L[]; ordered?: boolean; image?: string | null; cta?: { label: L; href: string | null }; cards?: { title: L | null; body: L; url?: string | null; href?: string | null }[]; links?: { label: L | null; href: string | null }[] };
export type SkPageData = { seo: { title: L; description: L }; title: L; intro: L; image: string | null; sections: SkSection[]; faq: { q: L; a: L }[]; forms: string[]; date?: string };
export type SkBranch = { slug: string; branch: boolean; name: string; short: string; marina: string | null; street: string | null; postcode: string | null; city: string | null; province: string | null; phone: string | null; email: string | null; since: string | number | null; lat: number | null; lng: number | null; route: string | null; hours: L | null; hoursTable: Record<string, string | null> | null; description: L | null; contacts: { name: string; role: L | null }[]; card: string | null; team: string | null; sections: SkSection[]; gallery: { image: string; caption: L | null }[] };

/** Content pages of the old site, plus the pages and news/blog articles added from its sitemap (Dutch source text; editable per language in the inline CMS). */
export const skPages = { ...(pagesJson as unknown as Record<string, SkPageData>), ...(extraPagesJson as unknown as Record<string, SkPageData>) };

/** News and blog articles, newest first. */
export const skArticles = (kind?: "nieuws" | "blog") => Object.entries(skPages)
  .filter(([key, page]) => page.date && (kind ? key.startsWith(kind + "/") : /^(nieuws|blog)\//.test(key)))
  .sort((a, b) => (b[1].date ?? "").localeCompare(a[1].date ?? ""))
  .map(([key, page]) => ({ key, ...page }));
export const skBranches = locationsJson as unknown as SkBranch[];
export const skHome = homeJson as unknown as { seo: { title: L; description: L }; intro: { title: L; body: L[] }; usps: L[]; numbers: { value: string; value_en: string; label: L }[]; full_service: SkSection | null; news: SkSection | null };
export const skFaq = faqJson as unknown as { q: L; a: L; topic: string }[];

export const t = (locale: Locale, text?: L | null) => text ? (text[locale] || text.nl) : "";

/** Built-in photos per page: AI photos (Google Flow) where the old site only had thumbnails or text-baked banners. */
export const pageHero: Record<string, string> = {
  "boot-kopen": "/sk/buy-viewing.webp",
  "boot-kopen/aanbod-boten-linssen": "/sk/site/page-linssen-1.webp",
  "boot-verkopen": "/sk/sell-handover.webp",
  "boot-verkopen/schip-verkopen": "/sk/cat-platbodem.webp",
  "boot-verkopen/verkoop-uw-boot": "/sk/sell-photoshoot.webp",
  "boot-verkopen/verkoop-uw-boot/motorjacht-verkopen": "/sk/cat-motorjacht.webp",
  "motorboot-verkopen": "/sk/sell-motor.webp",
  "zeiljacht-verkopen": "/sk/hero-sailing.webp",
  taxatie: "/sk/svc-taxatie.webp",
  actie: "/sk/actie-ligplaats.webp",
  services: "/sk/svc-havens.webp",
  "services/jachtexperts": "/sk/svc-expert.webp",
  "services/jachthavens": "/sk/svc-havens.webp",
  "services/jachttransport": "/sk/svc-transport.webp",
  "services/vaarberichten": "/sk/svc-vaarberichten.webp",
  "services/hiswa-vereniging": "/sk/svc-hiswa.webp",
  contact: "/sk/contact-office.webp",
  "contact/openingstijden": "/sk/site/loc-gelderland-haven.webp",
  "verkochte-boten": "/sk/hero-marina.webp",
  vestigingen: "/sk/svc-havens.webp",
  "gratis-ligplaats": "/sk/actie-ligplaats.webp",
  "gebruikte-boot-verkopen": "/sk/sell-handover.webp",
  "privacy-cookies": "/sk/contact-office.webp",
  "cookie-policy-eu": "/sk/contact-office.webp",
  thankyou_contact: "/sk/hero-marina.webp",
  thankyou_verkoop: "/sk/hero-marina.webp",
  thank_you_boatform: "/sk/hero-marina.webp",
  nieuws: "/sk/hero-marina.webp",
  blog: "/sk/hero-sailing.webp",
};

/** Old-site section images that are too small, outdated or carry baked-in Dutch text: replaced or dropped. */
const sectionImage: Record<string, string | null> = {
  "/sk/site/page-boot-kopen.webp": "/sk/buy-interior.webp",
  "/sk/site/page-boot-verkopen-full-service.webp": "/sk/sell-photoshoot.webp",
  "/sk/site/page-schip-verkopen-adverteren.webp": "/sk/actie-ligplaats.webp",
  "/sk/site/page-verkoop-uw-boot.webp": "/sk/sell-handover.webp",
  "/sk/site/page-motorboot-verkopen.webp": "/sk/cat-motorjacht.webp",
  "/sk/site/page-zeiljacht-verkopen.webp": "/sk/hero-sailing.webp",
  "/sk/site/page-taxatie.webp": "/sk/svc-expert.webp",
  "/sk/site/svc-vaarberichten.webp": null,
  "/sk/site/svc-hiswa.webp": null,
  "/sk/site/actie-marina-stock.webp": "/sk/hero-marina.webp",
};
const fixImage = (src?: string | null) => src ? (src in sectionImage ? sectionImage[src] : src) : null;

/** Old-site links -> new routes, localised. */
export function localHref(href: string | null | undefined, locale: Locale) {
  if (!href) return "";
  if (/^(https?:|mailto:|tel:)/.test(href)) return href;
  if (href === "/verkopen/start") return `/${locale}/verkopen/start`;
  return `/${locale}${href === "/" ? "" : href}`;
}

const paragraphs = (section: SkSection, locale: Locale) => [
  ...section.body.map(item => t(locale, item)),
  ...(section.bullets?.length ? [section.bullets.map(item => "- " + t(locale, item)).join("\n")] : []),
].filter(Boolean).join("\n\n");

/**
 * Page content as CMS sections (the shape the inline editor stores per language). Built-in images are returned
 * separately by section id; once an editor picks a CMS image for a section it replaces the built-in one.
 */
export function toSections(page: Pick<SkPageData, "sections" | "faq">, locale: Locale, extra: { faqTitle?: string; cta?: { title: string; body: string; label: string; href: string } } = {}) {
  const sections: Section[] = [];
  const images: Record<string, string> = {};
  for (const item of page.sections) {
    const title = t(locale, item.title);
    const body = paragraphs(item, locale);
    if (item.cards?.length) {
      sections.push({ id: `cards-${item.id}`, type: "steps", title, body, items: item.cards.slice(0, 10).map(card => ({ title: t(locale, card.title), body: [t(locale, card.body), card.url ? card.url : ""].filter(Boolean).join("\n\n") })) });
      continue;
    }
    if (item.ordered && item.bullets?.length) {
      sections.push({ id: `steps-${item.id}`, type: "steps", title, body: item.body.map(b => t(locale, b)).join("\n\n"), items: item.bullets.slice(0, 10).map(b => { const [head, ...rest] = t(locale, b).split(/ [–-] |: /); return { title: head, body: rest.join(" – ") }; }) });
      continue;
    }
    // Membership sections show the HISWA/NBMS badges instead of a blown-up logo as photo.
    if (item.image && /logo-nbms|svc-hiswa/.test(item.image)) {
      const cta = item.cta?.href ? { label: t(locale, item.cta.label), href: localHref(item.cta.href, locale) } : undefined;
      sections.push({ id: `members-${item.id}`, type: "text", title, body, ...(cta && cta.href.startsWith("/") ? { cta } : {}) });
      continue;
    }
    const image = fixImage(item.image);
    const cta = item.cta?.href ? { label: t(locale, item.cta.label), href: localHref(item.cta.href, locale) } : undefined;
    if (image) images[item.id] = image;
    if (!title && !body) continue;
    sections.push({ id: item.id, type: image ? "image_text" : "text", title, body, ...(cta && cta.href.startsWith("/") ? { cta } : {}) });
  }
  if (page.faq.length) sections.push({ id: "faq", type: "steps", title: extra.faqTitle ?? "FAQ", items: page.faq.slice(0, 10).map(item => ({ title: t(locale, item.q), body: t(locale, item.a) })) });
  if (extra.cta) sections.push({ id: "cta", type: "cta", title: extra.cta.title, body: extra.cta.body, cta: { label: extra.cta.label, href: extra.cta.href } });
  return { sections, images };
}
