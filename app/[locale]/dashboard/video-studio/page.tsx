import { Suspense } from "react";
import { VideoStudio } from "../../../components/video-studio";
import { workspaceLocale, type LocaleParams } from "../../../locale-route";

const loading = { nl: "Videostudio laden…", en: "Loading video studio…", de: "Videostudio wird geladen…", fr: "Chargement du studio vidéo…" } as const;

export default async function Page({ params }: LocaleParams) {
  const locale = await workspaceLocale(params);
  return <><Suspense fallback={<p role="status">{loading[locale]}</p>}><VideoStudio locale={locale} /></Suspense></>;
}
