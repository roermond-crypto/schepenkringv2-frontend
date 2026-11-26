import { notFound } from "next/navigation";
import { SellerQuickStart } from "../../../components/seller-quick-start";
export const metadata = { title: "Mijn aanmelding", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id)) notFound();
  return <SellerQuickStart intakeId={id} />;
}
