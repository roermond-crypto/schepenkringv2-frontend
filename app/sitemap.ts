import type { MetadataRoute } from "next";
import { publicYachtData } from "./marketplace-public";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const {payload} = await publicYachtData<{ loc: string; lastmod: string; alternates?: Record<string, string> }[]>("/sitemap");
  return (payload?.data ?? []).map(item => ({
    url: item.loc, lastModified: item.lastmod,
    alternates: item.alternates ? {languages: item.alternates} : undefined,
  }));
}
