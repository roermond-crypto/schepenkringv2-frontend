import { HomePage } from "../home-page";
import { localeAlternates, publishedMetadata, publishedPage } from "../cms-public";
import { routeLocale, type LocaleParams } from "../locale-route";

export async function generateMetadata({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  const published = publishedMetadata(await publishedPage("/" + locale, locale));
  return { ...published, alternates: { ...localeAlternates(locale), ...Object.fromEntries(Object.entries(published.alternates ?? {}).filter(([, value]) => value)) } };
}

export default async function Page({ params }: LocaleParams) {
  return <HomePage locale={await routeLocale(params)} />;
}
