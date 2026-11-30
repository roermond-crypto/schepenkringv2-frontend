import { SellerReview } from "../../../../../components/seller-review";

export const metadata = { title: "Controleer je bootpresentatie | NauticSecure", robots: { index: false, follow: false } };
export default async function ReviewPage({ params }: { params: Promise<{ id: string; workflow: string }> }) {
  const { id, workflow } = await params;
  return <SellerReview id={id} workflow={workflow} />;
}
