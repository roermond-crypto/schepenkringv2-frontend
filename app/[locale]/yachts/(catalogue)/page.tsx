import type { Metadata } from "next";
import YachtCollection, { generateMetadata as collectionMetadata } from "../../../components/yacht-collection";
import type { SearchParams } from "../../../marketplace";
import { routeLocale, type LocaleParams } from "../../../locale-route";

type Props = LocaleParams & { searchParams: Promise<SearchParams> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  return collectionMetadata({ searchParams, locale: await routeLocale(params) });
}

export default async function Page({ params, searchParams }: Props) {
  const locale = await routeLocale(params);
  return <YachtCollection searchParams={searchParams} locale={locale} />;
}
