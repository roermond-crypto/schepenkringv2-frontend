import type { Metadata } from "next";
import { SellerQuickStart } from "../../../components/seller-quick-start";
import { SellerIntake } from "../../../components/seller-intake";
import { routeLocale, type LocaleParams } from "../../../locale-route";

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await routeLocale(params);
  return { ...(locale === "nl" ? { title: "Je jacht verkopen" } : {}), robots: { index: false, follow: false } };
}

export default async function Page({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  // Dutch uses the one-screen Quick Start; other languages still use the full intake.
  return locale === "nl" ? <SellerQuickStart modern /> : <SellerIntake initialLocale={locale} modern />;
}
