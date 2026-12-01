import { notFound } from "next/navigation";
import { locales, type Locale } from "./i18n";

/** Route params of every page below `app/[locale]`. */
export type LocaleParams<Extra = object> = { params: Promise<{ locale: string } & Extra> };

export const allLocales = locales;

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/**
 * Resolves the `[locale]` segment and returns 404 for unknown languages or
 * for pages that are not yet offered in this language. Widening `available`
 * is the only change needed once a page is translated.
 */
export async function routeLocale(params: Promise<{ locale: string }>, available: readonly Locale[] = locales): Promise<Locale> {
  const { locale } = await params;
  if (!isLocale(locale) || !available.includes(locale)) notFound();
  return locale;
}

/** Languages the signed-in workspace is offered in. */
export const workspaceLocales = locales;

export async function workspaceLocale(params: Promise<{ locale: string }>): Promise<Locale> {
  return routeLocale(params, workspaceLocales);
}
