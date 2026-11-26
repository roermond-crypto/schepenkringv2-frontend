"use client";

import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "../api-client";
import { mfaHref, safeAuthReturn, type MfaStatus } from "../authentication";
import { calendarHref, calendarReturn } from "../calendar";
import { paymentLoginReturn } from "../finance";
import { sellerReviewReturn } from "../seller-intake";
import { IdentityEntry, type IdentityMode } from "./identity-entry";
import { navigationCopy } from "../public-navigation";

const copy = {
  de: { create: "Konto erstellen", signIn: "Anmelden", title: "Willkommen zurück an Bord.", email: "E-Mail", password: "Passwort", show: "Passwort anzeigen", hide: "Passwort verbergen", pending: "Anmeldung läuft…" },
  nl: { create: "Account aanmaken", signIn: "Inloggen", title: "Welkom terug aan boord.", email: "E-mail", password: "Wachtwoord", show: "Wachtwoord tonen", hide: "Wachtwoord verbergen", pending: "Inloggen…" },
  en: { create: "Create account", signIn: "Sign in", title: "Welcome back aboard.", email: "Email", password: "Password", show: "Show password", hide: "Hide password", pending: "Signing in…" },
};

export function SignIn({ locale = "nl", initialMode }: { locale?: keyof typeof copy; initialMode?: IdentityMode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<IdentityMode | undefined>(initialMode);
  const [notice, setNotice] = useState("");
  const text = copy[locale];
  const t = navigationCopy[locale];
  const workspaceLocale = locale === "de" ? "en" : locale;

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const query = new URLSearchParams(window.location.search);
      const paymentReturn = query.get("return") === "payment" ? paymentLoginReturn(query, false) : "";
      const fallback = sellerReviewReturn(window.location.search) || (paymentReturn ? "/payments/return" + paymentReturn : query.get("return") === "calendar" ? calendarHref(workspaceLocale) + calendarReturn(query, false) : "/" + workspaceLocale + "/dashboard");
      const destination = safeAuthReturn(query.get("return_to"), fallback);
      await api<void>("/auth/csrf");
      await api<void>("/auth/login", { method: "POST", body: { email: form.get("email"), password: form.get("password"), return_to: destination.split("?")[0] } });
      const { data } = await api<MfaStatus>("/auth/mfa");
      router.replace(data.state === "authentication_complete" ? destination : mfaHref(destination));
    } catch (failure) {
      setError(errorMessage(failure));
      setPending(false);
    }
  }

  return (
    <section className="account-login-card" aria-labelledby="login-title">
      <nav className="account-auth-switch" aria-label="Account">
        <Link href={`/${locale}/signup`}>{text.create}</Link>
        <Link href={`/${locale}/auth`}>{text.signIn}</Link>
        <Link href={`/${locale}/signup/seller`}>{t.sell}</Link>
      </nav>
      {mode ? <IdentityEntry key={locale} locale={locale} mode={mode} setMode={setMode}
        completed={(message) => { setMode(undefined); setError(""); setNotice(message); }} /> : <>
      <h1 id="login-title">{text.title}</h1>
      {notice && <p role="status">{notice}</p>}
      <form method="post" onSubmit={signIn} aria-busy={pending}>
        <div className="account-fields">
          <label htmlFor="login-email">{text.email}</label>
          <div className="account-field"><Mail size={17} aria-hidden="true" /><input id="login-email" name="email" type="email" autoComplete="username" maxLength={255} required /></div>
          <label htmlFor="login-password">{text.password}</label>
          <div className="account-field">
            <LockKeyhole size={17} aria-hidden="true" />
            <input id="login-password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" maxLength={1024} required />
            <button type="button" aria-label={visible ? text.hide : text.show} aria-controls="login-password" onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
        {error && <p role="alert" className="account-preview-note">{error}</p>}
        <button className="button account-primary" type="submit" disabled={pending || !ready}>{pending ? text.pending : text.signIn}<ArrowRight size={17} aria-hidden="true" /></button>
      </form>
      <p><Link href="/m">{locale === "de" ? "Einen persönlichen Zugangslink erhalten?" : locale === "nl" ? "Een persoonlijke toegangslink ontvangen?" : "Received a personal access link?"}</Link></p>
      </>}
      <nav className="account-auth-switch account-identity-links" aria-label="Accounthulp">
        <Link href={`/${locale}/forgot-password`}>{t.recover}</Link>
        <Link href={`/${locale}/verify-email`}>{t.verify}</Link>
        <Link href={`/${locale}/invitations/accept`}>{t.invite}</Link>
      </nav>
    </section>
  );
}
