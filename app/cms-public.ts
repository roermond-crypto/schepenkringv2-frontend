import { contentLocale, type Locale } from "./i18n";
import { cache } from "react";
import type { Metadata } from "next";
import { mediaPath, query, type CmsLocale, type Snapshot } from "./cms";
import type { PublicBootstrap } from "./api-client";

async function readPublic<T>(path: string): Promise<T | undefined> {
  const origin = process.env.NAUTICSECURE_API_ORIGIN ??
    (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : undefined);
  if (!origin) return;
  try {
    const response = await fetch(new URL("/api/v1" + path, origin), {
      headers: { Accept: "application/json" }, cache: "no-store",
      signal: AbortSignal.timeout(2500), redirect: "error",
    });
    if (response.ok) return (await response.json()).data as T;
  } catch { /* Keep the checked-in public content available during API outages. */ }
}

/**
 * Published CMS page. French uses its own revision when one is published, otherwise the English page (the API's own fallback is Dutch).
 * `native`: the site carries its own text in every language (Schepenkring pages), so only that language's publication is used;
 * another language's publication contributes its photo only.
 */
export const publishedPage = cache(async (path: string, locale: Locale = "nl", native = false): Promise<Snapshot | undefined> => {
  if (native) {
    const page = await readPublic<Snapshot>("/public/content" + query({ path, locale, fallback: 1 }));
    if (!page || page.locale === locale) return page;
    return { ...page, fields: Object.fromEntries(Object.entries(page.fields).filter(([key]) => key.startsWith("hero.image"))), media: page.media?.filter(item => item.field_key === "hero.image"), seo: {} };
  }
  if (locale === "fr") {
    const french = await readPublic<Snapshot>("/public/content" + query({ path, locale: "fr" }));
    if (french) return french;
  }
  const page = await readPublic<Snapshot>("/public/content" + query({ path, locale: contentLocale(locale), fallback: 1 }));
  // The API falls back to the Dutch publication. Its photo applies to every language, but its Dutch text and SEO must not
  // replace this language's own wording; until this language has its own publication the site's translations stay.
  if (page && page.locale !== contentLocale(locale)) {
    return { ...page, fields: Object.fromEntries(Object.entries(page.fields).filter(([key]) => key.startsWith("hero.image"))), seo: {} };
  }
  return page;
});
export const publicBootstrap = cache((locale: Locale = "nl") => readPublic<PublicBootstrap>("/bootstrap?locale=" + locale));
export const primaryLogo = cache(async () => mediaPath((await publicBootstrap())?.brand.logo_url));

/** Default canonical + hreflang for a public path such as "/aankopen" ("" is the home page); CMS SEO overrides it. */
export function localeAlternates(locale: string, path = ""): NonNullable<Metadata["alternates"]> {
  return { canonical: `/${locale}${path}`, languages: { nl: `/nl${path}`, en: `/en${path}`, de: `/de${path}`, fr: `/fr${path}`, "x-default": `/nl${path}` } };
}

export function publishedMetadata(snapshot?: Snapshot): Metadata {
  const seo = snapshot?.seo;
  if (!seo) return {};
  return {
    ...(seo.title ? { title: seo.title } : {}),
    ...(seo.description !== undefined ? { description: seo.description } : {}),
    ...(snapshot?.translation?.is_fallback ? { robots: { index: false, follow: true } } : {}),
    alternates: { canonical: seo.canonical_url, languages: seo.hreflang },
  };
}
