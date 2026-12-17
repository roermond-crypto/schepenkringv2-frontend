import { generateMetadata as yachtMetadata } from "../../../components/public-yacht-detail";
import { listingPath } from "../../../marketplace";
import { routeLocale, type LocaleParams } from "../../../locale-route";
import { renderSkYachtDetail } from "../../../sk/sk-yacht-detail";

type Props = LocaleParams<{ slug: string }>;

export async function generateMetadata({ params }: Props) {
  const locale = await routeLocale(params);
  return yachtMetadata({ params, locale });
}

export default async function Page({ params }: Props) {
  const locale = await routeLocale(params);
  const { slug } = await params;
  return renderSkYachtDetail(slug, listingPath(locale, slug), locale);
}
