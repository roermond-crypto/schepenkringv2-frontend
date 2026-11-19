import { cache } from "react";
import type { Metadata } from "next";
import { mediaPath, query, type Snapshot } from "./cms";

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

export const publishedPage = cache((path: string) => readPublic<Snapshot>("/public/content" + query({ path, locale: "nl" })));
export const primaryLogo = cache(async () => mediaPath((await readPublic<{brand: {logo_url?: string}}>("/bootstrap"))?.brand.logo_url));

export function publishedMetadata(snapshot?: Snapshot): Metadata {
  const seo = snapshot?.seo;
  if (!seo) return {};
  return {
    ...(seo.title ? { title: seo.title } : {}),
    ...(seo.description !== undefined ? { description: seo.description } : {}),
    // The local site currently serves Dutch public pages only.
    alternates: { canonical: seo.canonical_url, languages: seo.hreflang?.nl ? { nl: seo.hreflang.nl } : undefined },
  };
}
