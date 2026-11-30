import DutchInteriorPage, { generateMetadata as interiorMetadata, interiorSlugs } from "../../components/interior-page";
import { InteriorPage } from "../../components/localized-service-page";
import { allLocales, routeLocale, type LocaleParams } from "../../locale-route";

type Props = LocaleParams<{ slug: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return allLocales.flatMap(locale => interiorSlugs.map(slug => ({ locale, slug })));
}

async function resolve(params: Props["params"]) {
  const { slug } = await params;
  return { slug, locale: await routeLocale(params) };
}

export async function generateMetadata({ params }: Props) {
  return interiorMetadata({ params: resolve(params) });
}

export default async function Page({ params }: Props) {
  const resolved = await resolve(params);
  // English and German add a notice for sections that are still Dutch-only.
  return resolved.locale === "nl" ? <DutchInteriorPage params={Promise.resolve(resolved)} /> : <InteriorPage params={Promise.resolve(resolved)} />;
}
