import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { SearchParams } from "../../marketplace";
import { TemplateAuth } from "../../components/template-auth";
import { routeLocale, type LocaleParams } from "../../locale-route";

type Props = LocaleParams & { searchParams: Promise<SearchParams> };

const titles: Record<string, string | undefined> = { nl: "Account aanmaken", en: "Create account" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await routeLocale(params);
  return { ...(titles[locale] ? { title: titles[locale] } : {}), robots: { index: false, follow: false } };
}

export default async function Page({ params, searchParams }: Props) {
  const locale = await routeLocale(params);
  if (locale !== "nl") return <TemplateAuth locale={locale} mode="register" />;
  const input = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) if (key !== "role") {
    if (Array.isArray(value)) value.forEach(item => query.append(key, item));
    else if (value) query.set(key, value);
  }
  redirect(`/nl/signup/${input.role === "seller" ? "seller" : "buyer"}${query.size ? "?" + query : ""}`);
}
