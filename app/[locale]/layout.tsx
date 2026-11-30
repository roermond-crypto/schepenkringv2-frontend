import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import { PublicSiteChrome } from "../components/public-site-chrome";
import { HtmlLang } from "../components/html-lang";
import { publicBootstrap } from "../cms-public";
import { mediaPath } from "../cms";
import { allLocales, routeLocale } from "../locale-route";

// Pre-render every language; unknown values still reach routeLocale and return 404.
export function generateStaticParams() {
  return allLocales.map(locale => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = await routeLocale(params);
  const bootstrap = await publicBootstrap(locale);
  const logo = mediaPath(bootstrap?.brand.logo_url);
  return <PublicSiteChrome bootstrap={bootstrap} header={<SiteHeader locale={locale} logo={logo} bootstrap={bootstrap} />} footer={<SiteFooter locale={locale} logo={logo} bootstrap={bootstrap} />}><HtmlLang locale={locale} />{children}</PublicSiteChrome>;
}
