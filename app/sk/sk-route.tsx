import type { Locale } from "../i18n";
import { routeLocale, type LocaleParams } from "../locale-route";
import { skPages, t } from "./sk-content";
import { skNav, tr } from "./sk-nav";
import { SkContentPage, skCopy, skMetadata } from "./sk-page";
import { JsonLd, articleLd, breadcrumbLd, type Crumb } from "./sk-seo";

/** Menu group of a content page (same rule as the visible crumbs in sk-page). */
function groupOf(key: string) {
  if (/^(nieuws|blog)\//.test(key)) return undefined;
  if (key.startsWith("services")) return skNav.services;
  if (key.startsWith("boot-kopen")) return skNav.buy;
  if (key.includes("verkopen") || key === "taxatie") return skNav.sell;
  return undefined;
}

/** BreadcrumbList for every content page, plus Article for dated news/blog posts. */
export function skRouteLd(key: string, locale: Locale) {
  const page = skPages[key];
  if (!page) return null;
  const c = skCopy[locale];
  const crumbs: Crumb[] = [{ name: c.home, path: `/${locale}` }];
  if (page.date) crumbs.push({ name: key.startsWith("blog/") ? "Blog" : c.news, path: `/${locale}/${key.split("/")[0]}` });
  const group = groupOf(key);
  if (group && group.href.slice(1) !== key) crumbs.push({ name: tr(locale, group.label), path: `/${locale}${group.href}` });
  crumbs.push({ name: t(locale, page.title), path: `/${locale}/${key}` });
  const data: object[] = [breadcrumbLd(crumbs)];
  if (page.date) data.push(articleLd({ title: t(locale, page.title), description: t(locale, page.intro) || t(locale, page.seo?.description), date: page.date, image: page.image, path: `/${locale}/${key}` }));
  return <JsonLd data={data} />;
}

/** Route module for a content page at a fixed path (e.g. "taxatie"). */
export function skRoute(key: string) {
  return {
    generateMetadata: async ({ params }: LocaleParams) => skMetadata(key, await routeLocale(params)),
    Page: async ({ params }: LocaleParams) => { const locale = await routeLocale(params); return <><SkContentPage pageKey={key} locale={locale} />{skRouteLd(key, locale)}</>; },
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
    Page: async ({ params }: LocaleParams<{ sub?: string[] }>) => { const key = await keyOf(params); const locale = await routeLocale(params); return <><SkContentPage pageKey={key} locale={locale} />{skRouteLd(key, locale)}</>; },
  };
}
