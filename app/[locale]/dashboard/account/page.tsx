import { DashboardPageContent } from "../../../components/dashboard-pages";
import { workspaceLocale, type LocaleParams } from "../../../locale-route";
import { PendingTranslationNotice } from "../../../components/translation-notice";

export default async function AccountPage({ params }: LocaleParams) {
  const locale = await workspaceLocale(params);
  return <><PendingTranslationNotice locale={locale} /><DashboardPageContent page="account" locale={locale} /></>;
}
