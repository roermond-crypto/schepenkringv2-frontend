import type { Metadata } from "next";
import YachtCollection, { generateMetadata as collectionMetadata } from "../../../components/yacht-collection";
import type { SearchParams } from "../../../marketplace";
import { routeLocale, type LocaleParams } from "../../../locale-route";

type Props = LocaleParams & { searchParams: Promise<SearchParams> };

// The catalogue itself is Dutch-only for now; other languages show it with a notice.
const translated: Record<string, { title: string; note: string } | undefined> = {
  en: { title: "Yachts for sale", note: "The yacht catalogue is currently available in Dutch." },
  de: { title: "Yachten zum Verkauf", note: "Der Yachtkatalog ist derzeit auf Niederländisch verfügbar." },
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const copy = translated[await routeLocale(params)];
  return copy ? { title: copy.title } : collectionMetadata({ searchParams });
}

export default async function Page({ params, searchParams }: Props) {
  const locale = await routeLocale(params);
  const copy = translated[locale];
  if (!copy) return <YachtCollection searchParams={searchParams} />;
  return <><p role="status" lang={locale} className="cms-translation-note">{copy.note}</p><div lang="nl"><YachtCollection searchParams={searchParams} /></div></>;
}
