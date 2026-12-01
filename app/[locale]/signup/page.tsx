import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Sailboat, Search } from "lucide-react";
import type { SearchParams } from "../../marketplace";
import { AuthLayout, AuthHeading } from "../../components/auth-ui";
import { routeLocale, type LocaleParams } from "../../locale-route";
import { translate } from "../../i18n";

type Props = LocaleParams & { searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await routeLocale(params);
  return { title: translate(locale, { nl: "Account aanmaken", en: "Create account", de: "Konto erstellen", fr: "Créer un compte" }), robots: { index: false, follow: false } };
}

/** Chooser between the separate buyer and seller sign-up routes. */
export default async function Page({ params, searchParams }: Props) {
  const locale = await routeLocale(params);
  const input = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) if (key !== "role") {
    if (Array.isArray(value)) value.forEach(item => query.append(key, item));
    else if (value) query.set(key, value);
  }
  const suffix = query.size ? "?" + query : "";
  if (input.role === "seller" || input.role === "buyer") redirect(`/${locale}/signup/${input.role}${suffix}`);
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  return <AuthLayout locale={locale} visual="buyer">
    <AuthHeading kicker={t("Account aanmaken", "Create account", "Konto erstellen", "Créer un compte")} title={t("Hoe wil je beginnen?", "How would you like to start?", "Wie möchten Sie beginnen?", "Comment souhaitez-vous commencer ?")}>
      {t("Kies wat bij je past. Je kunt later altijd een tweede rol toevoegen.", "Choose what fits you. You can always add a second role later.", "Wählen Sie, was zu Ihnen passt. Eine zweite Rolle können Sie später hinzufügen.", "Choisissez ce qui vous convient. Vous pourrez ajouter un second rôle plus tard.")}
    </AuthHeading>
    <div className="auth-role-cards">
      <Link className="auth-role-card" href={`/${locale}/signup/buyer${suffix}`}><span className="auth-role-icon" aria-hidden="true"><Search size={20} /></span><span><strong>{t("Ik wil een jacht kopen", "I want to buy a yacht", "Ich möchte eine Yacht kaufen", "Je veux acheter un yacht")}</strong><small>{t("Bewaar jachten, plan bezichtigingen en doe veilig een bod.", "Save yachts, plan viewings and make offers safely.", "Yachten speichern, Besichtigungen planen und sicher bieten.", "Enregistrez des yachts, planifiez des visites et faites une offre en toute sécurité.")}</small></span><ArrowRight size={18} aria-hidden="true" /></Link>
      <Link className="auth-role-card" href={`/${locale}/signup/seller${suffix}`}><span className="auth-role-icon auth-role-icon-brass" aria-hidden="true"><Sailboat size={20} /></span><span><strong>{t("Ik wil mijn jacht verkopen", "I want to sell my yacht", "Ich möchte meine Yacht verkaufen", "Je veux vendre mon yacht")}</strong><small>{t("Meld je jacht aan in een paar minuten, met begeleiding tot de overdracht.", "List your yacht in minutes, with guidance until handover.", "Melden Sie Ihre Yacht in wenigen Minuten an, begleitet bis zur Übergabe.", "Inscrivez votre yacht en quelques minutes, accompagné jusqu’à la remise.")}</small></span><ArrowRight size={18} aria-hidden="true" /></Link>
    </div>
    <p className="auth-switch">{t("Al een account?", "Already have an account?", "Schon ein Konto?", "Déjà un compte ?")} <Link href={`/${locale}/login`}>{t("Inloggen", "Sign in", "Anmelden", "Se connecter")}</Link></p>
  </AuthLayout>;
}
