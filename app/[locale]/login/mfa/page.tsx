import { AuthenticationSecurity } from "../../../components/authentication-security";
import { routeLocale, type LocaleParams } from "../../../locale-route";

export const metadata = { title: "Confirm your identity", robots: { index: false, follow: false } };

export default async function Page({ params }: LocaleParams) {
  return <AuthenticationSecurity locale={await routeLocale(params)} />;
}
