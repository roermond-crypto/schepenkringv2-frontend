import { Suspense } from "react";
import { VideoStudio } from "../../../components/video-studio";
import { workspaceLocale, type LocaleParams } from "../../../locale-route";
import { PendingTranslationNotice } from "../../../components/translation-notice";

const loading = { nl: "Videostudio laden…", en: "Loading video studio…", de: "Videostudio wird geladen…" } as const;

export default async function Page({ params }: LocaleParams) {
  const locale = await workspaceLocale(params);
  return <><PendingTranslationNotice locale={locale} /><Suspense fallback={<p role="status">{loading[locale]}</p>}><VideoStudio locale={locale} /></Suspense></>;
}
