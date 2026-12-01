import type { Locale } from "../i18n";
import type { Metadata } from "next";
import type { ComponentProps } from "react";
import { TemplateAuth } from "./template-auth";
import { routeLocale, type LocaleParams } from "../locale-route";
import type { CmsLocale } from "../cms";

type Mode = ComponentProps<typeof TemplateAuth>["mode"];

/** Builds a localized private auth-form route (login, recovery, verification, …). */
export function authFormRoute(mode: Mode, titles: Partial<Record<Locale, string>>) {
  return {
    async generateMetadata({ params }: LocaleParams): Promise<Metadata> {
      const title = titles[await routeLocale(params)];
      return { ...(title ? { title } : {}), robots: { index: false, follow: false } };
    },
    async Page({ params }: LocaleParams) {
      return <TemplateAuth locale={await routeLocale(params)} mode={mode} />;
    },
  };
}
