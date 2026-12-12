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

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const anchor = (href: string, label: string) => `<a href="${esc(href).replace(/"/g, "&quot;")}">${esc(label || href)}</a>`;
const plainBlock = (text: string) => {
  const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
  if (!lines.length) return "";
  if (lines.every(line => line.startsWith("- "))) return `<ul>${lines.map(line => `<li>${esc(line.slice(2))}</li>`).join("")}</ul>`;
  return `<p>${esc(lines.join(" "))}</p>`;
};

/**
 * Old-site text as the CMS rich-text format (the backend's allow-list: p, ul, ol, li, a[href], strong, em, h2, h3), so the
 * inline editor opens paragraphs and lists as they are shown, and external, phone and e-mail links stay editable in the text.
 */
export function skHtml(parts: (string | undefined)[], list?: { items: string[]; ordered?: boolean }, links: { label: string; href: string }[] = []) {
  const blocks = parts.flatMap(part => (part ?? "").split(/\n{2,}/)).map(plainBlock).filter(Boolean);
  const items = list?.items.map(item => item.trim()).filter(Boolean) ?? [];
  if (items.length) { const tag = list?.ordered ? "ol" : "ul"; blocks.push(`<${tag}>${items.map(item => `<li>${esc(item)}</li>`).join("")}</${tag}>`); }
  const linked = links.filter(link => link.href);
  if (linked.length) blocks.push(`<ul>${linked.map(link => `<li>${anchor(link.href, link.label)}</li>`).join("")}</ul>`);
  return blocks.join("");
}

/** Sections whose heading the old site did not show: the CMS needs a title, the page hides it (id suffix). */
export const headless = (id: string) => id.endsWith("-nohead");
/** OpenAPI CmsSection.image_path pattern. */
const staticImage = /^\/(?!\/)(?:[A-Za-z0-9_~-][A-Za-z0-9._~-]*\/)*[A-Za-z0-9_~-][A-Za-z0-9._~-]*\.(?:jpe?g|png|webp|avif|svg)$/;
const snippet = (html: string) => { const text = html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&[lg]t;/g, "").replace(/\s+/g, " ").trim(); return text.length > 60 ? text.slice(0, 60).trim() + "…" : text || "Tekst"; };

/**
 * Page content as CMS sections (the shape the inline editor stores per language, valid for the content API: a title per
 * section, internal links for section buttons, a text for every step). Built-in images are returned separately by section
 * id; once an editor picks a CMS image for a section it replaces the built-in one.
 */
export function toSections(page: Pick<SkPageData, "sections" | "faq">, locale: Locale, extra: { faqTitle?: string; cta?: { title: string; body: string; label: string; href: string } } = {}) {
  const sections: Section[] = [];
  const images: Record<string, string> = {};
  // A section without its own heading keeps a stored title for the editor and hides it (hide_title).
  const push = (section: Section) => {
    const named = section.title.trim() ? section : { ...section, hide_title: true, title: snippet(section.body || section.items?.[0]?.title || "") };
    sections.push(named);
    return named.id;
  };
  for (const item of page.sections) {
    const title = t(locale, item.title).replace(/[<>]/g, "");
    const links = (item.links ?? []).map(link => ({ label: t(locale, link.label), href: localHref(link.href, locale) }));
    const link = item.cta?.href ? { label: t(locale, item.cta.label), href: localHref(item.cta.href, locale) } : undefined;
    // Section buttons: internal paths and (since CmsSection allows them) phone, e-mail and external links.
    const cta = link && link.label && (/^\/(?!\/)/.test(link.href) || /^(https?:|tel:|mailto:)/.test(link.href)) ? { cta: link } : {};
    const paragraphs = item.body.map(part => t(locale, part));
    if (item.cards?.length) {
      push({ id: `cards-${item.id}`, type: "steps", title, body: skHtml(paragraphs, undefined, links) || undefined, items: item.cards.slice(0, 10).map(card => ({ title: t(locale, card.title).replace(/[<>]/g, "") || "–", body: skHtml([t(locale, card.body)], undefined, card.url || card.href ? [{ label: t(locale, card.title) || (card.url ?? card.href ?? ""), href: localHref(card.url ?? card.href, locale) }] : []) || undefined })), ...cta });
      continue;
    }
    const bullets = (item.bullets ?? []).map(bullet => t(locale, bullet));
    // Numbered lists of the old site are steps: with an explanation when the line has one, otherwise just the step title.
    if (item.ordered && bullets.length) {
      const steps = bullets.map(bullet => { const [head, ...rest] = bullet.trim().split(/\s*\n\s*| [–—-] |: /); return { title: head.replace(/[<>]/g, "").slice(0, 500), body: rest.join(" – ").trim() }; });
      push({ id: `steps-${item.id}`, type: "steps", title, body: skHtml(paragraphs, undefined, links) || undefined, items: steps.slice(0, 10).map(step => step.body ? { title: step.title, body: skHtml([step.body]) } : { title: step.title }), ...cta });
      continue;
    }
    const body = skHtml(paragraphs, bullets.length ? { items: bullets, ordered: item.ordered } : undefined, links);
    // Membership sections show the HISWA/NBMS badges instead of a blown-up logo as photo.
    if (item.image && /logo-nbms|svc-hiswa/.test(item.image)) {
      push({ id: `members-${item.id}`, type: "text", title, body, ...cta });
      continue;
    }
    const image = fixImage(item.image);
    if (!title && !body) { if (image) images[item.id] = image; continue; }
    // Built-in photos are static site images: image_text with image_path; an editor can still pick a CMS image instead.
    const path = image && staticImage.test(image) ? image : undefined;
    const id = push({ id: item.id, type: path ? "image_text" : "text", title, body, ...(path ? { image_path: path } : {}), ...cta });
    if (image) images[id] = image;
  }
  if (page.faq.length) sections.push({ id: "faq", type: "steps", title: extra.faqTitle ?? "FAQ", items: page.faq.slice(0, 10).map(item => ({ title: t(locale, item.q).replace(/[<>]/g, ""), body: skHtml([t(locale, item.a)]) || "<p>–</p>" })) });
  if (extra.cta) sections.push({ id: "cta", type: "cta", title: extra.cta.title, body: skHtml([extra.cta.body]), cta: { label: extra.cta.label, href: extra.cta.href } });
  return { sections: sections.slice(0, 30), images };
}
