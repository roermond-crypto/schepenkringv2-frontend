import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { SearchParams } from "../../marketplace";
import { AuthLayout, AuthHeading } from "../../components/auth-ui";
import { routeLocale, type LocaleParams } from "../../locale-route";
import { translate } from "../../i18n";

type Props = LocaleParams & { searchParams: Promise<SearchParams> };

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Legacy combined entry point: every mode now has its own route. */
export default async function LegacyAuthPage({ params, searchParams }: Props) {
  const locale = await routeLocale(params);
  const input = await searchParams;
  const routes: Record<string, string> = { register: "/signup/buyer", invite: "/invitations/accept", reset: "/reset-password", recover: "/forgot-password", verify: "/verify-email" };
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (key === "mode") continue;
    if (Array.isArray(value)) value.forEach(item => query.append(key, item)); else if (value) query.set(key, value);
  }
  const mode = typeof input.mode === "string" ? input.mode : "";
  const suffix = query.size ? "?" + query : "";
  // Recovery and invitation tokens are both 64 characters. Never guess their purpose.
  if (input.token && !routes[mode] && !input.invitation) {
    const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
    return <AuthLayout locale={locale} visual="account">
      <AuthHeading title={t("Waarvoor is deze link?", "What is this link for?", "Wofür ist dieser Link?", "À quoi sert ce lien ?")}>{t("Kies waarvoor je deze link hebt ontvangen. De code wordt pas gebruikt als je het formulier verstuurt.", "Choose what you received this link for. The code is only used once you submit the form.", "Wählen Sie, wofür Sie diesen Link erhalten haben. Der Code wird erst beim Absenden verwendet.", "Choisissez à quoi sert ce lien. Le code n’est utilisé qu’à l’envoi du formulaire.")}</AuthHeading>
      <div className="auth-choice-row"><a className="auth-secondary" href={`/${locale}${routes.invite}${suffix}`}>{t("Uitnodiging accepteren", "Accept invitation", "Einladung annehmen", "Accepter l’invitation")}</a><a className="auth-secondary" href={`/${locale}${routes.reset}${suffix}`}>{t("Wachtwoord herstellen", "Reset password", "Passwort zurücksetzen", "Réinitialiser le mot de passe")}</a></div>
    </AuthLayout>;
  }
  const destination = routes[mode] ?? (input.invitation ? routes.invite : "/login");
  redirect(`/${locale}${destination}${suffix}`);
}
