import type { Metadata } from "next";
import { SellerQuickStart } from "../../../components/seller-quick-start";
import { SellerIntake } from "../../../components/seller-intake";
import { pwaBrandName } from "../../../navigation-brand";
import { routeLocale, type LocaleParams } from "../../../locale-route";

const titles: Record<string, string | undefined> = { nl: `Je boot verkopen | ${pwaBrandName}`, en: `Sell your boat | ${pwaBrandName}` };

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const title = titles[await routeLocale(params)];
  return { ...(title ? { title } : {}), robots: { index: false, follow: false } };
}

export default async function SellerStartPage({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  // Dutch uses the one-screen Quick Start; other languages still use the full intake.
  return locale === "nl" ? <SellerQuickStart /> : <SellerIntake initialLocale={locale} />;
}
