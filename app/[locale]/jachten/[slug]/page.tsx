import { default as YachtDetail, generateMetadata as yachtMetadata } from "../../../components/public-yacht-detail";
import { routeLocale, type LocaleParams } from "../../../locale-route";

type Props = LocaleParams<{ slug: string }>;

export async function generateMetadata({ params }: Props) {
  await routeLocale(params, ["nl"]);
  return yachtMetadata({ params });
}

export default async function Page({ params }: Props) {
  await routeLocale(params, ["nl"]);
  return YachtDetail({ params });
}
