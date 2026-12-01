import { notFound } from "next/navigation";
import DutchInteriorPage, { generateMetadata } from "./interior-page";
import type { Locale as CmsLocale } from "../i18n";

export async function serviceParams(params: Promise<{slug: string}>, locale: CmsLocale) {
  const {slug} = await params;
  if (!["aankopen", "verkopen", "contact", "faq", "harbors"].includes(slug)) notFound();
  return {slug, locale};
}
export async function InteriorPage({ params }: { params: Promise<{slug: string; locale?: CmsLocale}> }) {
  const resolved = await params;
  const locale = resolved.locale ?? "nl";
  const fallback = locale !== "nl" && !["aankopen", "verkopen"].includes(resolved.slug);
  return <>
    {fallback && <p role="status" lang={locale} className="cms-translation-note">{locale === "de" ? "Einige Inhalte dieser Seite sind derzeit nur auf Niederländisch verfügbar." : locale === "fr" ? "Une partie du contenu de cette page n’est disponible qu’en néerlandais." : "Some content on this page is currently available in Dutch."}</p>}
    <DutchInteriorPage params={Promise.resolve(resolved)} />
  </>;
}
export { generateMetadata as serviceMetadata };
