import { SellerReview } from "../../../../components/seller-review";
import { routeLocale, type LocaleParams } from "../../../../locale-route";
import { translate } from "../../../../i18n";
import { pwaBrandName } from "../../../../navigation-brand";

export async function generateMetadata({ params }: LocaleParams<{ id: string }>) {
  const locale = await routeLocale(params);
  return { title: translate(locale, { nl: "Controleer je bootpresentatie", en: "Review your boat presentation", de: "Prüfen Sie Ihre Bootspräsentation", fr: "Vérifiez la présentation de votre bateau" }) + ` | ${pwaBrandName}`, robots: { index: false, follow: false } };
}

/** The seller review works in every interface language; the seller can also switch language on the page. */
export default async function ReviewPage({ params }: LocaleParams<{ id: string }>) {
  const locale = await routeLocale(params);
  const { id } = await params;
  return <SellerReview id={id} locale={locale} />;
}
