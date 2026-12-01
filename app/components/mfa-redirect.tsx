"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { mfaHref } from "../authentication";
import { translate, type Locale } from "../i18n";

export function MfaRedirect() {
  const [href, setHref] = useState("/nl/login/mfa");
  const [locale, setLocale] = useState<Locale>("nl");
  useEffect(() => {
    const next = mfaHref(window.location.pathname + window.location.search, true);
    setHref(next);
    setLocale((next.split("/")[1] as Locale) || "nl");
  }, []);
  return <p role="status"><Link href={href}>{translate(locale, { nl: "Ga verder naar identiteitsbevestiging", en: "Continue to identity verification", de: "Weiter zur Identitätsbestätigung", fr: "Continuer vers la vérification d’identité" })}</Link></p>;
}

export function SecuritySettingsLink({ locale = "en" }: { locale?: Locale }) {
  return <section className="workspace-panel"><h2>{translate(locale, { nl: "Accountbeveiliging", en: "Account security", de: "Kontosicherheit", fr: "Sécurité du compte" })}</h2>
    <p>{translate(locale, { nl: "Beheer je verificatiemethoden op de beveiligingspagina.", en: "Manage your verification methods on the security page.", de: "Verwalten Sie Ihre Bestätigungsmethoden auf der Sicherheitsseite.", fr: "Gérez vos méthodes de vérification sur la page de sécurité." })}</p>
    <Link href={`/${locale}/account/security`}>{translate(locale, { nl: "Beveiligingsinstellingen openen", en: "Open security settings", de: "Sicherheitseinstellungen öffnen", fr: "Ouvrir les paramètres de sécurité" })}</Link>
  </section>;
}
