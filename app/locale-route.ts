import { notFound } from "next/navigation";
import { cmsLocales, type CmsLocale } from "./cms";

/** Route params of every page below `app/[locale]`. */
export type LocaleParams<Extra = object> = { params: Promise<{ locale: string } & Extra> };

export const allLocales = cmsLocales;

export function isLocale(value: string): value is CmsLocale {
  return (cmsLocales as readonly string[]).includes(value);
}

/**
 * Resolves the `[locale]` segment and returns 404 for unknown languages or
 * for pages that are not yet offered in this language. Widening `available`
 * is the only change needed once a page is translated.
 */
export async function routeLocale(params: Promise<{ locale: string }>, available: readonly CmsLocale[] = cmsLocales): Promise<CmsLocale> {
  const { locale } = await params;
  if (!isLocale(locale) || !available.includes(locale)) notFound();
  return locale;
}

/** Languages the signed-in workspace is currently translated into. */
export const workspaceLocales = ["nl", "en"] as const;
export type WorkspaceLocale = typeof workspaceLocales[number];

export async function workspaceLocale(params: Promise<{ locale: string }>): Promise<WorkspaceLocale> {
  return await routeLocale(params, workspaceLocales) as WorkspaceLocale;
}
