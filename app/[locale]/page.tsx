import { localeAlternates, publishedMetadata, publishedPage } from "../cms-public";
import { routeLocale, type LocaleParams } from "../locale-route";
import { SkHome } from "../sk/sk-home";
import { skHome, t } from "../sk/sk-content";

export async function generateMetadata({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  const published = publishedMetadata(await publishedPage("/" + locale, locale));
  return { title: { absolute: t(locale, skHome.seo.title) }, description: t(locale, skHome.seo.description), ...published, alternates: { ...localeAlternates(locale), ...Object.fromEntries(Object.entries(published.alternates ?? {}).filter(([, value]) => value)) } };
}

export default async function Page({ params }: LocaleParams) {
  return <SkHome locale={await routeLocale(params)} />;
}
