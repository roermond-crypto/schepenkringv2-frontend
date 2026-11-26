import { notFound } from "next/navigation";
import { generateMetadata as listingMetadata, renderYachtDetail } from "../../../components/public-yacht-detail";
import { approvedListingPath } from "../../../marketplace";

type Props = { params: Promise<{ segments: string[] }> };
async function route(params: Props["params"]) {
  const { segments } = await params;
  const path = "/nl/yachts/" + segments.join("/");
  if (segments.length !== 4 || !approvedListingPath(path)) notFound();
  // The final segment must be the backend-issued listing slug, including its reference.
  return { slug: segments[3], path };
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await route(params);
  return listingMetadata({ params: Promise.resolve({ slug }) });
}
export default async function Page({ params }: Props) {
  const { slug, path } = await route(params);
  return renderYachtDetail(slug, path);
}
