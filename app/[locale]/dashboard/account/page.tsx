import { DashboardPageContent } from "../../../components/dashboard-pages";
import { workspaceLocale, type LocaleParams } from "../../../locale-route";

export default async function AccountPage({ params }: LocaleParams) {
  return <DashboardPageContent page="account" locale={await workspaceLocale(params)} />;
}
