import { localeAlternates, publishedMetadata, publishedPage } from "../cms-public";
import { routeLocale, type LocaleParams } from "../locale-route";
import { SkHome } from "../sk/sk-home";
import { skHome, t } from "../sk/sk-content";
import { JsonLd, organizationLd, skSiteUrl } from "../sk/sk-seo";

/**
 * The published home page's SEO may carry the origin of whichever backend answered (the shared platform page path); only
 * values on this site's own origin may override the canonical and hreflang defaults, so a foreign origin never leaks in.
 */
function ownAlternates(locale: Parameters<typeof localeAlternates>[0], published: Awaited<ReturnType<typeof publishedMetadata>>["alternates"]) {
  const own = (value: unknown): value is string => typeof value === "string" && value.startsWith(skSiteUrl + "/");
  const defaults = localeAlternates(locale);
  const languages = Object.fromEntries(Object.entries((published?.languages ?? {}) as Record<string, unknown>).filter(([, value]) => own(value)));
  return { canonical: own(published?.canonical) ? published.canonical : defaults.canonical, languages: { ...defaults.languages, ...languages } };
}

export async function generateMetadata({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  const published = publishedMetadata(await publishedPage("/" + locale, locale));
  return { title: { absolute: t(locale, skHome.seo.title) }, description: t(locale, skHome.seo.description), ...published, alternates: ownAlternates(locale, published.alternates) };
}

export default async function Page({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  return <>
    <SkHome locale={locale} />
    <JsonLd data={[organizationLd(locale), { "@context": "https://schema.org", "@type": "WebSite", "@id": skSiteUrl + "/#website", url: `${skSiteUrl}/${locale}`, name: "Schepenkring", inLanguage: locale, publisher: { "@id": skSiteUrl + "/#organization" },
      potentialAction: { "@type": "SearchAction", target: `${skSiteUrl}/${locale}/yachts?q={search_term_string}`, "query-input": "required name=search_term_string" } }]} />
  </>;
}
