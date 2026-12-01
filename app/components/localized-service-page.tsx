import { notFound } from "next/navigation";
import DutchInteriorPage, { generateMetadata, interiorSlugs } from "./interior-page";
import type { Locale as CmsLocale } from "../i18n";

export async function serviceParams(params: Promise<{slug: string}>, locale: CmsLocale) {
  const {slug} = await params;
  if (!interiorSlugs.includes(slug)) notFound();
  return {slug, locale};
}

/** Interior pages carry their own NL/EN/DE/FR copy; CMS fallbacks show their own translation note. */
export async function InteriorPage({ params }: { params: Promise<{slug: string; locale?: CmsLocale}> }) {
  return <DutchInteriorPage params={params} />;
}
export { generateMetadata as serviceMetadata };
