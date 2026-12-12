import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "../../locale-route";
import type { Locale } from "../../i18n";

/** Older links without a language: open the localized workflow page in the browser's preferred workspace language. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id)) notFound();
  redirect(`/${preferredLocale((await headers()).get("accept-language"))}/dashboard/workflow-instances/${id}`);
}

function preferredLocale(header: string | null): Locale {
  for (const part of (header ?? "").split(",")) {
    const tag = part.split(";")[0].trim().slice(0, 2).toLowerCase();
    if (isLocale(tag)) return tag;
  }
  return "nl";
}
