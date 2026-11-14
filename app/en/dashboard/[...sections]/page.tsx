import { notFound } from "next/navigation";
import { adminViews, type AdminViewKey } from "../../../admin-preview-data";
import { AdminOverview } from "../../../components/admin-overview";
import { AdminModulePreview } from "../../../components/admin-module-preview";

type Props = { params: Promise<{ sections: string[] }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(adminViews).map((key) => ({ sections: key.split("/") }));
}

async function viewKey(params: Props["params"]) {
  const key = (await params).sections.join("/");
  if (!Object.hasOwn(adminViews, key)) notFound();
  return key as AdminViewKey;
}

export async function generateMetadata({ params }: Props) {
  const key = await viewKey(params);
  return { title: `${adminViews[key].title} | NauticSecure` };
}

export default async function AdminPreviewPage({ params }: Props) {
  const key = await viewKey(params);
  return key === "admin" ? <AdminOverview /> : <AdminModulePreview key={key} viewKey={key} view={adminViews[key]} />;
}
