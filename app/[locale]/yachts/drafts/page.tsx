import { notFound } from "next/navigation";
import { MarketplaceDraftWorkspace } from "../../../components/marketplace-draft-workspace";
import "../../../yacht-market.css";
import { routeLocale, type LocaleParams } from "../../../locale-route";
export const dynamic = "force-dynamic";
export const metadata = { title: "Synthetische jachtconcepten", robots: { index: false, follow: false } };
export default async function Page({ params }: LocaleParams) {
  await routeLocale(params, ["nl"]);
  if (process.env.NODE_ENV !== "development") notFound();
  return <MarketplaceDraftWorkspace />;
}
