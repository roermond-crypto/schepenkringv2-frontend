import { cmsLocales, type CmsLocale } from "./cms";

/**
 * Interface languages. Every user-facing string is written as a `Translation`
 * so the build fails when one of the three languages is missing.
 */
export type Locale = CmsLocale;
export type Translation = Readonly<Record<Locale, string>>;

export const locales = cmsLocales;

export const localeNames: Readonly<Record<Locale, string>> = { nl: "Nederlands", en: "English", de: "Deutsch" };

/** BCP 47 tags for Intl date, number and currency formatting. */
export const intlLocale: Readonly<Record<Locale, string>> = { nl: "nl-NL", en: "en-GB", de: "de-DE" };

export function translate(locale: Locale, text: Translation): string {
  return text[locale];
}

/** Returns a translator bound to one language: `t({nl: "…", en: "…", de: "…"})`. */
export function translator(locale: Locale) {
  return (text: Translation) => text[locale];
}

/** Monday-first weekday names, e.g. ["Ma", "Di", …]; `length` trims abbreviations. */
export function weekdayLabels(locale: Locale, length?: number): string[] {
  const format = new Intl.DateTimeFormat(intlLocale[locale], { weekday: "short", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, index) => {
    // 5 January 2026 is a Monday.
    const name = format.format(new Date(Date.UTC(2026, 0, 5 + index))).replace(".", "");
    const label = name.charAt(0).toUpperCase() + name.slice(1);
    return length ? label.slice(0, length) : label;
  });
}
