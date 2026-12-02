import { SellerReview } from "../../../../components/seller-review";
import { routeLocale, type LocaleParams } from "../../../../locale-route";

export const metadata = { title: "Controleer je bootpresentatie | Schepenkring", robots: { index: false, follow: false } };

export default async function ReviewPage({ params }: LocaleParams<{ id: string }>) {
  await routeLocale(params, ["nl"]);
  const { id } = await params;
  return <SellerReview id={id} />;
}
