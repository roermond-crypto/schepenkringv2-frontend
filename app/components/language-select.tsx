"use client";

import { useRouter } from "next/navigation";
import { localeNames, locales, translate, type Locale } from "../i18n";
import { Flag } from "./flags";
import { Select } from "./ui-select";

/** shadcn-style language switcher with flags. `hrefFor` maps a target language to the page to open. */
export function LanguageSelect({ locale, hrefFor, className = "" }: { locale: Locale; hrefFor: (target: Locale) => string; className?: string }) {
  const router = useRouter();
  return <Select value={locale} className={`ui-select-inline ui-language-select ${className}`.trim()}
    aria-label={translate(locale, { nl: "Taal kiezen", en: "Choose language", de: "Sprache wählen", fr: "Choisir la langue" })}
    renderValue={value => <span className="ui-select-flagged"><Flag code={value} size={18} /><span className="ui-language-code">{value.toUpperCase()}</span></span>}
    onChange={event => { const target = event.target.value as Locale; if (target !== locale) router.push(hrefFor(target)); }}>
    {locales.map(target => <option key={target} value={target} lang={target}>{localeNames[target]}</option>)}
  </Select>;
}
