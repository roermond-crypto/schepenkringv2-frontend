import { localeAlternates, publishedMetadata, publishedPage } from "../cms-public";
import { routeLocale, type LocaleParams } from "../locale-route";
import { SkHome } from "../sk/sk-home";
import { skHome, t } from "../sk/sk-content";
import { JsonLd, organizationLd, skSiteUrl } from "../sk/sk-seo";

export async function generateMetadata({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  const published = publishedMetadata(await publishedPage("/" + locale, locale));
  return { title: { absolute: t(locale, skHome.seo.title) }, description: t(locale, skHome.seo.description), ...published, alternates: { ...localeAlternates(locale), ...Object.fromEntries(Object.entries(published.alternates ?? {}).filter(([, value]) => value)) } };
}

export default async function Page({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  return <>
    <SkHome locale={locale} />
    <JsonLd data={[organizationLd(locale), { "@context": "https://schema.org", "@type": "WebSite", "@id": skSiteUrl + "/#website", url: `${skSiteUrl}/${locale}`, name: "Schepenkring", inLanguage: locale, publisher: { "@id": skSiteUrl + "/#organization" },
      potentialAction: { "@type": "SearchAction", target: `${skSiteUrl}/${locale}/yachts?q={search_term_string}`, "query-input": "required name=search_term_string" } }]} />
  </>;
}
