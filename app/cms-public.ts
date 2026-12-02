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

/** Published CMS page. French uses its own revision when one is published, otherwise the English page (the API's own fallback is Dutch). */
export const publishedPage = cache(async (path: string, locale: Locale = "nl"): Promise<Snapshot | undefined> => {
  if (locale === "fr") {
    const french = await readPublic<Snapshot>("/public/content" + query({ path, locale: "fr" }));
    if (french) return french;
  }
  return readPublic<Snapshot>("/public/content" + query({ path, locale: contentLocale(locale), fallback: 1 }));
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
