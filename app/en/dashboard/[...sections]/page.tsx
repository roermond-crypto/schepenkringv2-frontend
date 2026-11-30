import { notFound } from "next/navigation";
import { adminViews, type AdminViewKey } from "../../../admin-preview-data";
import { DashboardPageContent } from "../../../components/dashboard-pages";
import { ModulePage } from "../../../components/module-pages";
import { isModuleRoute } from "../../../navigation";
type Props = { params: Promise<{ sections: string[] }> };
export default async function DashboardSection({ params }: Props) {
  const sections = (await params).sections;
  const key = sections.join("/");
  if (isModuleRoute(sections)||(sections[0]==="admin"&&Object.hasOwn(adminViews,key))||key==="office") return <ModulePage key={sections[0]} sections={sections} locale="en" />;
  if (!Object.hasOwn(adminViews, key)) notFound();
  return <DashboardPageContent key={key} page={key as AdminViewKey} locale="en" />;
}
