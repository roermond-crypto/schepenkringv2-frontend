import { ModuleOverview } from "../../components/module-overview";
import { workspaceLocale, type LocaleParams } from "../../locale-route";

export default async function DashboardPage({ params }: LocaleParams) {
  return <ModuleOverview locale={await workspaceLocale(params)} />;
}
