import { notFound } from "next/navigation";
import { adminViews, type AdminViewKey } from "../../../admin-preview-data";
import { DashboardPageContent } from "../../../components/dashboard-pages";
import { ModulePage } from "../../../components/module-pages";
import { isModuleRoute } from "../../../navigation";
import { workspaceLocale, type LocaleParams } from "../../../locale-route";
import { PendingTranslationNotice } from "../../../components/translation-notice";

export default async function DashboardSection({ params }: LocaleParams<{ sections: string[] }>) {
  const locale = await workspaceLocale(params);
  const sections = (await params).sections;
  const key = sections.join("/");
  if (isModuleRoute(sections)||(sections[0]==="admin"&&Object.hasOwn(adminViews,key))||key==="office") return <><PendingTranslationNotice locale={locale} /><ModulePage key={sections[0]} sections={sections} locale={locale} /></>;
  if (!Object.hasOwn(adminViews, key)) notFound();
  return <><PendingTranslationNotice locale={locale} /><DashboardPageContent key={key} page={key as AdminViewKey} locale={locale} /></>;
}
