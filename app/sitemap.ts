import type { MetadataRoute } from "next";
import { locales, type Locale } from "./i18n";
import { listingPath } from "./marketplace";
import { publicYachtData } from "./marketplace-public";
import { skPages } from "./sk/sk-content";
import { skOffices } from "./sk/sk-api";
import { absolute } from "./sk/sk-seo";

export const dynamic = "force-dynamic";

/** Form receipts are not landing pages. */
const excluded = new Set(["thankyou_contact", "thankyou_verkoop", "thank_you_boatform"]);
const pathOnly = (url?: string) => { if (!url) return null; try { return new URL(url, "https://local.invalid").pathname; } catch { return null; } };

/** One entry per language with hreflang alternates for nl/en/de/fr and x-default (Dutch). */
function localized(path: string, lastModified?: string): MetadataRoute.Sitemap {
  const languages = { ...Object.fromEntries(locales.map(locale => [locale, absolute(`/${locale}${path}`)])), "x-default": absolute(`/nl${path}`) };
  return locales.map(locale => ({ url: absolute(`/${locale}${path}`), lastModified, alternates: { languages } }));
}

/**
 * Sitemap: home, catalogue, every Schepenkring content page (incl. news/blog articles), every office page and every public
 * yacht from GET /public/listings/sitemap. Listing URLs keep the API's path on this site's host; the Dutch URL is the
 * approved nested one, other languages use /{locale}/jachten/{slug} like the detail page's canonical.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = Object.entries(skPages).filter(([key]) => !excluded.has(key));
  const entries: MetadataRoute.Sitemap = [
    ...localized(""),
    ...localized("/yachts"),
    ...pages.flatMap(([key, page]) => localized("/" + key, page.date)),
    ...(await skOffices()).flatMap(office => localized(`/vestigingen/${office.slug}`)),
  ];
  const { payload } = await publicYachtData<{ loc: string; lastmod: string; alternates?: Record<string, string> }[]>("/sitemap");
  for (const item of payload?.data ?? []) {
    const dutch = pathOnly(item.alternates?.nl) ?? pathOnly(item.loc);
    const slug = dutch?.split("/").filter(Boolean).pop();
    if (!dutch || !slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) continue;
    const pathFor = (locale: Locale) => locale === "nl" ? dutch : listingPath(locale, slug);
    const xDefault = pathOnly(item.alternates?.["x-default"]) ?? dutch;
    const languages = { ...Object.fromEntries(locales.map(locale => [locale, absolute(pathFor(locale))])), "x-default": absolute(xDefault.startsWith("/nl/") ? dutch : xDefault) };
    for (const locale of locales) entries.push({ url: absolute(pathFor(locale)), lastModified: item.lastmod, alternates: { languages } });
  }
  return entries;
}
