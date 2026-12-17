import type { Metadata } from "next";
import { routeLocale, type LocaleParams } from "../../../locale-route";
import { translate } from "../../../i18n";
import { SkUnsubscribe } from "../../../sk/sk-unsubscribe";
import "../../../sk/sk.css";

type Props = LocaleParams & { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await routeLocale(params);
  return { title: translate(locale, { nl: "Afmelden voor e-mailmeldingen", en: "Unsubscribe from email alerts", de: "E-Mail-Benachrichtigungen abbestellen", fr: "Se désabonner des alertes e-mail" }), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function Page({ params, searchParams }: Props) {
  const locale = await routeLocale(params);
  const { search, signature } = await searchParams;
  return <main id="inhoud" className="sk" lang={locale}><SkUnsubscribe locale={locale} search={typeof search === "string" ? search : undefined} signature={typeof signature === "string" ? signature : undefined} /></main>;
}
