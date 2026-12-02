import type { ReactNode } from "react";
import { PublicSiteChrome } from "../components/public-site-chrome";
import { HtmlLang } from "../components/html-lang";
import { publicBootstrap } from "../cms-public";
import { allLocales, routeLocale } from "../locale-route";
import { SkFooter, SkHeader } from "../sk/sk-chrome";

// Pre-render every language; unknown values still reach routeLocale and return 404.
export function generateStaticParams() {
  return allLocales.map(locale => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = await routeLocale(params);
  const bootstrap = await publicBootstrap(locale);
  return <PublicSiteChrome bootstrap={bootstrap} header={<SkHeader />} footer={<SkFooter />}><HtmlLang locale={locale} />{children}</PublicSiteChrome>;
}
