import { translate, type Locale, type Translation } from "./i18n";

/**
 * Phone numbers are stored in E.164 (`+31612345678`). People type them with
 * spaces, dashes, brackets or a `00` prefix, so forms normalise before
 * validating instead of rejecting the familiar formats.
 */
export function normalizePhone(raw: string, nationalPrefix?: string): string {
  let value = raw.trim().replace(/\(0\)/g, "").replace(/[\s().\-/]/g, "");
  if (value.startsWith("00")) value = `+${value.slice(2)}`;
  else if (nationalPrefix && /^0[1-9]/.test(value)) value = `${nationalPrefix}${value.slice(1)}`;
  return value;
}

/** Same rule as the backend: `+`, a non-zero country digit, then `minDigits`–14 more digits. */
export function isPhone(value: string, minDigits = 7): boolean {
  return new RegExp(`^\\+[1-9][0-9]{${minDigits},14}$`).test(value);
}

const invalid: Translation = {
  nl: "Vul een telefoonnummer in met landcode, bijvoorbeeld +31 6 12345678.",
  en: "Enter a phone number with country code, for example +31 6 12345678.",
  de: "Geben Sie eine Telefonnummer mit Ländervorwahl ein, zum Beispiel +49 171 1234567.",
  fr: "Saisissez un numéro de téléphone avec l’indicatif du pays, par exemple +33 6 12 34 56 78.",
};

/** Empty string when valid (or empty and optional), otherwise a message for setCustomValidity. */
export function phoneProblem(raw: string, locale: Locale, { nationalPrefix, minDigits = 7 }: { nationalPrefix?: string; minDigits?: number } = {}): string {
  if (!raw.trim()) return "";
  return isPhone(normalizePhone(raw, nationalPrefix), minDigits) ? "" : translate(locale, invalid);
}
