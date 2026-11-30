import { HomePage } from "../home-page";
import { publishedMetadata, publishedPage } from "../cms-public";
import { routeLocale, type LocaleParams } from "../locale-route";

export async function generateMetadata({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  return publishedMetadata(await publishedPage("/" + locale, locale));
}

export default async function Page({ params }: LocaleParams) {
  return <HomePage locale={await routeLocale(params)} />;
}
