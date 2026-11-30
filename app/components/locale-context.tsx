"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "../i18n";

const LocaleContext = createContext<Locale>("en");

/** Shares the workspace language with deeply nested shared components (loading and error states). */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}
