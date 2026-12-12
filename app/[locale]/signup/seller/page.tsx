import type { Metadata } from "next";
import { SellerQuickStart } from "../../../components/seller-quick-start";
import { routeLocale, type LocaleParams } from "../../../locale-route";
import { translate } from "../../../i18n";

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await routeLocale(params);
  return { title: translate(locale, { nl: "Je jacht verkopen", en: "Sell your yacht", de: "Ihre Yacht verkaufen", fr: "Vendre votre yacht" }), robots: { index: false, follow: false } };
}

export default async function Page({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  // Every language uses the same Quick Start, so the local draft and pending photos carry over when the visitor switches language.
  return <SellerQuickStart initialLocale={locale} modern />;
}
