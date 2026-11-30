import { LegalPage } from "../../../components/legal-page";
import { routeLocale, type LocaleParams } from "../../../locale-route";

export const metadata = { robots: { index: false, follow: true } };

export default async function Page({ params }: LocaleParams<{ policy: string }>) {
  return <LegalPage locale={await routeLocale(params)} policy={(await params).policy} />;
}
