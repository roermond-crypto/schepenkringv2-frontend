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
import { usePublicSession } from "./public-site-chrome";

const copy = {
  de: { create: "Konto erstellen", signIn: "Anmelden", title: "Willkommen zurück an Bord.", email: "E-Mail", password: "Passwort", show: "Passwort anzeigen", hide: "Passwort verbergen", pending: "Anmeldung läuft…" },
  nl: { create: "Account aanmaken", signIn: "Inloggen", title: "Welkom terug aan boord.", email: "E-mail", password: "Wachtwoord", show: "Wachtwoord tonen", hide: "Wachtwoord verbergen", pending: "Inloggen…" },
  en: { create: "Create account", signIn: "Sign in", title: "Welcome back aboard.", email: "Email", password: "Password", show: "Show password", hide: "Hide password", pending: "Signing in…" },
};

export function SignIn({ locale = "nl", initialMode }: { locale?: keyof typeof copy; initialMode?: IdentityMode }) {
  const router = useRouter();
  const {account, loading, refresh} = usePublicSession();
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
  const modern = !initialMode || initialMode === "register";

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
      refresh();
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("nauticsecure.session");
        channel.postMessage("signed-in"); channel.close();
      }
      router.replace(data.state === "authentication_complete" ? destination : mfaHref(destination));
    } catch (failure) {
      setError(errorMessage(failure));
      setPending(false);
    }
  }

  if (!initialMode || initialMode === "register") {
    if (loading) return <p role="status">{locale === "de" ? "Sitzung wird geprüft…" : locale === "nl" ? "Sessie controleren…" : "Checking session…"}</p>;
    if (account) return <section className="account-login-card"><h1>{locale === "de" ? "Sie sind bereits angemeldet." : locale === "nl" ? "Je bent al ingelogd." : "You are already signed in."}</h1><Link className="button account-primary" href={`/${workspaceLocale}/dashboard`}>{t.dashboard}</Link></section>;
  }
  return (
    <section className="account-login-card" aria-labelledby="login-title">
      <nav className={`account-auth-switch${modern ? " auth-mode-switch" : ""}`} aria-label="Account">
        {!modern && <Link href={`/${locale}/signup`}>{text.create}</Link>}
        <Link href={`/${locale}/auth`} aria-current={!initialMode ? "page" : undefined}>{text.signIn}</Link>
        {modern && <Link href={`/${locale}/signup`} aria-current={initialMode === "register" ? "page" : undefined}>{text.create}</Link>}
        {!modern && <Link href={`/${locale}/signup/seller`}>{t.sell}</Link>}
      </nav>
      {mode ? <IdentityEntry key={locale} locale={locale} mode={mode} setMode={setMode}
        completed={(message) => { setMode(undefined); setError(""); setNotice(message); }} /> : <>
      <h1 id="login-title">{text.title}</h1>
      {modern && <p className="auth-form-description">{locale === "de" ? "Melden Sie sich an und behalten Sie alles im Blick." : locale === "nl" ? "Log in en houd alles overzichtelijk bij elkaar." : "Sign in to pick up where you left off."}</p>}
      {notice && <p role="status">{notice}</p>}
      <form method="post" onSubmit={signIn} aria-busy={pending}>
        <div className="account-fields">
          <label htmlFor="login-email">{text.email}</label>
          <div className="account-field"><Mail size={17} aria-hidden="true" /><input id="login-email" name="email" type="email" autoComplete="username" maxLength={255} required /></div>
          {modern ? <div className="auth-password-label"><label htmlFor="login-password">{text.password}</label><Link href={`/${locale}/forgot-password`}>{t.recover}?</Link></div> : <label htmlFor="login-password">{text.password}</label>}
          <div className="account-field">
            <LockKeyhole size={17} aria-hidden="true" />
            <input id="login-password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" maxLength={1024} required />
            <button type="button" aria-label={visible ? text.hide : text.show} aria-controls="login-password" onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
        {error && <p role="alert" className="account-preview-note">{error}</p>}
        <button className="button account-primary" type="submit" disabled={pending || !ready}>{pending ? text.pending : text.signIn}{!modern && <ArrowRight size={17} aria-hidden="true" />}</button>
      </form>
      <p><Link href="/m">{locale === "de" ? "Einen persönlichen Zugangslink erhalten?" : locale === "nl" ? "Een persoonlijke toegangslink ontvangen?" : "Received a personal access link?"}</Link></p>
      </>}
      {modern && <p className="auth-seller-link"><Link href={`/${locale}/signup/seller`}>{t.sell}</Link></p>}
      <nav className="account-auth-switch account-identity-links" aria-label="Accounthulp">
        {(!modern || mode) && <Link href={`/${locale}/forgot-password`}>{t.recover}</Link>}
        <Link href={`/${locale}/verify-email`}>{t.verify}</Link>
        <Link href={`/${locale}/invitations/accept`}>{t.invite}</Link>
      </nav>
    </section>
  );
}
