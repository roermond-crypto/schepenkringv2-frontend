"use client";

import { usePathname } from "next/navigation";
import { languageHref } from "../public-navigation";
import { isUiLocale } from "../i18n";
import { LanguageSelect } from "./language-select";

/** Public-site language switcher (shadcn-style select with flags); keeps the same page in the new language. */
export function LanguagePicker() {
  const pathname = usePathname() ?? "/nl";
  const segment = pathname.split("/")[1];
  const locale = isUiLocale(segment) ? segment : "nl";
  return <div className="language-picker"><LanguageSelect locale={locale} hrefFor={target => languageHref(pathname, target)} /></div>;
}
