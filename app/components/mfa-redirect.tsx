"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { mfaHref } from "../authentication";
import type { Locale } from "../i18n";

export function MfaRedirect() {
  const [href, setHref] = useState("/login/mfa");
  useEffect(() => {
    setHref(mfaHref(window.location.pathname + window.location.search, true));
  }, []);
  return <p role="status"><Link href={href}>Continue to identity verification</Link></p>;
}

export function SecuritySettingsLink({ locale = "en" }: { locale?: Locale }) {
  return <section className="workspace-panel"><h2>{locale === "nl" ? "Accountbeveiliging" : "Account security"}</h2>
    <p>{locale === "nl" ? "Beheer je verificatiemethoden op de beveiligingspagina." : "Manage your verification methods on the security page."}</p>
    <Link href={`/account/security?locale=${locale}`}>{locale === "nl" ? "Beveiligingsinstellingen openen" : "Open security settings"}</Link>
  </section>;
}
