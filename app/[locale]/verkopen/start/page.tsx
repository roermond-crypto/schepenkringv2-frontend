import type { Metadata } from "next";
import { SellerQuickStart } from "../../../components/seller-quick-start";
import { pwaBrandName } from "../../../navigation-brand";
import { routeLocale, type LocaleParams } from "../../../locale-route";
import { translate } from "../../../i18n";

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await routeLocale(params);
  const title = translate(locale, { nl: "Je boot verkopen", en: "Sell your boat", de: "Ihr Boot verkaufen", fr: "Vendre votre bateau" });
  return { title: `${title} | ${pwaBrandName}`, robots: { index: false, follow: false } };
}

export default async function SellerStartPage({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  // Every language uses the same Quick Start, so the local draft and pending photos carry over when the visitor switches language.
  return <SellerQuickStart initialLocale={locale} />;
}
