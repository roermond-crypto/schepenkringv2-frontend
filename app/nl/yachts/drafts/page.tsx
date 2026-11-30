import { notFound } from "next/navigation";
import { MarketplaceDraftWorkspace } from "../../../components/marketplace-draft-workspace";
import "../../yacht-market.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Synthetische jachtconcepten", robots: { index: false, follow: false } };
export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <MarketplaceDraftWorkspace />;
}
