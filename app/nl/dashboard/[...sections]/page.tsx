import { notFound } from "next/navigation";
import { adminViews, type AdminViewKey } from "../../../admin-preview-data";
import { DashboardPageContent } from "../../../components/dashboard-pages";

type Props = { params: Promise<{ sections: string[] }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(adminViews).filter((key) => key !== "account").map((key) => ({ sections: key.split("/") }));
}

export default async function DashboardSection({ params }: Props) {
  const key = (await params).sections.join("/");
  if (!Object.hasOwn(adminViews, key)) notFound();
  return <DashboardPageContent key={key} page={key as AdminViewKey} locale="nl" />;
}
