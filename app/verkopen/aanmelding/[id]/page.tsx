import { notFound } from "next/navigation";
import { SellerQuickStart } from "../../../components/seller-quick-start";
import { isUiLocale } from "../../../i18n";
export const metadata = { title: "Mijn aanmelding", robots: { index: false, follow: false } };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string | string[] }> }) {
  const { id } = await params;
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id)) notFound();
  const { lang } = await searchParams;
  // The secure link is language-neutral; the language the seller started in is carried as ?lang=.
  return <SellerQuickStart intakeId={id} initialLocale={isUiLocale(lang) ? lang : "nl"} />;
}
