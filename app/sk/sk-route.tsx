import { routeLocale, type LocaleParams } from "../locale-route";
import { skPages } from "./sk-content";
import { SkContentPage, skMetadata } from "./sk-page";

/** Route module for a content page at a fixed path (e.g. "taxatie"). */
export function skRoute(key: string) {
  return {
    generateMetadata: async ({ params }: LocaleParams) => skMetadata(key, await routeLocale(params)),
    Page: async ({ params }: LocaleParams) => <SkContentPage pageKey={key} locale={await routeLocale(params)} />,
  };
}

/** Route module for a section with sub pages (e.g. "services" + "services/jachtexperts"). */
export function skSectionRoute(base: string) {
  const keys = Object.keys(skPages).filter(key => key === base || key.startsWith(base + "/"));
  const keyOf = async (params: Promise<{ locale: string; sub?: string[] }>) => {
    const { sub } = await params;
    return [base, ...(sub ?? [])].join("/");
  };
  return {
    generateStaticParams: () => keys.map(key => ({ sub: key === base ? [] : key.slice(base.length + 1).split("/") })),
    generateMetadata: async ({ params }: LocaleParams<{ sub?: string[] }>) => skMetadata(await keyOf(params), await routeLocale(params)),
    Page: async ({ params }: LocaleParams<{ sub?: string[] }>) => <SkContentPage pageKey={await keyOf(params)} locale={await routeLocale(params)} />,
  };
}
