import { frenchFallback } from "./i18n-fr";
import type { CmsLocale } from "./cms";

/**
 * Interface languages. Every user-facing string is written as a `Translation`.
 * French is being rolled out: until a string has `fr`, French pages show the English text.
 */
export const locales = ["nl", "en", "de", "fr"] as const;
export type Locale = typeof locales[number];
export type Translation = Readonly<{ nl: string; en: string; de: string; fr?: string }>;

export const localeNames: Readonly<Record<Locale, string>> = { nl: "Nederlands", en: "English", de: "Deutsch", fr: "Français" };

/** BCP 47 tags for Intl date, number and currency formatting. */
export const intlLocale: Readonly<Record<Locale, string>> = { nl: "nl-NL", en: "en-GB", de: "de-DE", fr: "fr-FR" };

export function isUiLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/** Language used for backend content (CMS, listings) — French content falls back to English until the API offers it. */
export function contentLocale(locale: Locale): CmsLocale {
  return locale === "fr" ? "en" : locale;
}

/** Per-language dictionary lookup; French falls back to English until translated. */
export function pick<T>(dict: { nl: T; en: T; de: T; fr?: T }, locale: Locale): T {
  return dict[locale] ?? dict.en;
}

export function translate(locale: Locale, text: Translation): string {
  return text[locale] ?? (locale === "fr" ? frenchFallback[text.en] : undefined) ?? text.en;
}

/** Returns a translator bound to one language: `t({nl: "…", en: "…", de: "…", fr: "…"})`. */
export function translator(locale: Locale) {
  return (text: Translation) => translate(locale, text);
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
