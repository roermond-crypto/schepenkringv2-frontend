"use client";
import { useEffect } from "react";
import type { Locale } from "../i18n";

/** The root layout renders lang="nl"; localized routes correct it for screen readers, translation tools and spellcheck. */
export function HtmlLang({ locale }: { locale: Locale }) {
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  return null;
}
