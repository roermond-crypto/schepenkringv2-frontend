import { default as YachtDetail, generateMetadata as yachtMetadata } from "../../../components/public-yacht-detail";
import { routeLocale, type LocaleParams } from "../../../locale-route";

type Props = LocaleParams<{ slug: string }>;

export async function generateMetadata({ params }: Props) {
  const locale = await routeLocale(params);
  return yachtMetadata({ params, locale });
}

export default async function Page({ params }: Props) {
  const locale = await routeLocale(params);
  return YachtDetail({ params, locale });
}
