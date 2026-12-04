import { routeLocale, type LocaleParams } from "../../../locale-route";
import { SkNewsList } from "../../../sk/sk-news";
import { SkContentPage } from "../../../sk/sk-page";
import { skSectionRoute } from "../../../sk/sk-route";

const route = skSectionRoute("nieuws");
export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;

export default async function Page({ params }: LocaleParams<{ sub?: string[] }>) {
  const { sub } = await params;
  if (sub?.length) return route.Page({ params });
  const locale = await routeLocale(params);
  return <SkContentPage pageKey="nieuws" locale={locale}><SkNewsList locale={locale} kind="nieuws" /></SkContentPage>;
}
