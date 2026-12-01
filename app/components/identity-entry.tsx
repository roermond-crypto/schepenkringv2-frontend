"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { LockKeyhole, Mail, UserRound } from "lucide-react";
import type { Locale } from "../i18n";

export type IdentityMode = "register" | "verify" | "recover" | "reset" | "invite";
const labels = {
  de: {
    register: "Konto erstellen", verify: "E-Mail bestätigen", recover: "Passwort vergessen?", reset: "Passwort zurücksetzen", invite: "Einladung annehmen",
    name: "Vollständiger Name", email: "E-Mail", password: "Passwort", role: "Rolle", buyer: "Käufer", seller: "Verkäufer",
    code: "Sechsstelliger E-Mail-Code", token: "Wiederherstellungscode", invitation: "Einladungscode", existing: "Ich habe bereits ein Konto",
    resend: "Neuen Code senden", pending: "Bitte warten…", sent: "Falls möglich, erhalten Sie einen Bestätigungscode per E-Mail.",
    recoverySent: "Falls das Konto existiert, erhalten Sie einen Wiederherstellungscode per E-Mail.",
    verified: "E-Mail bestätigt. Sie können sich anmelden.", resetDone: "Passwort aktualisiert. Sie können sich anmelden.",
    accepted: "Einladung angenommen. Melden Sie sich an, um Ihren Arbeitsbereich zu öffnen.",
    existingHelp: "Melden Sie sich mit dem eingeladenen Konto an. Bestätigen Sie für eine Super-Admin-Einladung zuerst Ihre Identität unter /login/mfa.",
  },
  en: {
    register: "Create account", verify: "Verify email", recover: "Forgot password?", reset: "Reset password", invite: "Accept invitation",
    name: "Full name", email: "Email", password: "Password", role: "Role", buyer: "Buyer", seller: "Seller",
    code: "Six-digit email code", token: "Recovery code", invitation: "Invitation token", existing: "I already have an account",
    resend: "Send a new code", pending: "Please wait…", sent: "If eligible, this email will receive a verification code.",
    recoverySent: "If the account exists, check your email for its recovery code.",
    verified: "Email verified. You can sign in.", resetDone: "Password updated. You can sign in.",
    accepted: "Invitation accepted. Sign in to open your workspace.",
    existingHelp: "Sign in to the invited account before accepting. For Super Admin invitations, complete identity verification at /login/mfa first.",
  },
  nl: {
    register: "Account aanmaken", verify: "E-mail verifiëren", recover: "Wachtwoord vergeten?", reset: "Wachtwoord herstellen", invite: "Uitnodiging accepteren",
    name: "Volledige naam", email: "E-mail", password: "Wachtwoord", role: "Rol", buyer: "Koper", seller: "Verkoper",
    code: "Zescijferige e-mailcode", token: "Herstelcode", invitation: "Uitnodigingstoken", existing: "Ik heb al een account",
    resend: "Nieuwe code sturen", pending: "Even geduld…", sent: "Als dit mogelijk is, ontvang je op dit adres een verificatiecode.",
    recoverySent: "Als het account bestaat, ontvang je een herstelcode per e-mail.",
    verified: "E-mail geverifieerd. Je kunt inloggen.", resetDone: "Wachtwoord bijgewerkt. Je kunt inloggen.",
    accepted: "Uitnodiging geaccepteerd. Log in om je werkruimte te openen.",
    existingHelp: "Log in met het uitgenodigde account. Bevestig voor een Super Admin-uitnodiging eerst je identiteit op /login/mfa.",
  },
};

export function IdentityEntry({ locale, mode, setMode, completed }: {
  locale: Locale; mode: IdentityMode; setMode: (mode: IdentityMode) => void; completed: (notice: string) => void;
}) {
  const copy = labels[locale === "fr" ? "en" : locale];
  const [email, setEmail] = useState("");
  const [existing, setExisting] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState("");
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    setEmail(query.get("email") ?? "");
    if (mode === "invite" || mode === "reset") {
      const incomingToken = query.get("token") ?? query.get("invitation");
      if (incomingToken) setToken(incomingToken);
      query.delete("token"); query.delete("invitation");
      window.history.replaceState(null, "", window.location.pathname + (query.size ? "?" + query : "") + window.location.hash);
    }
    setReady(true);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const resend = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "resend";
    setError(""); setStatus(""); setPending(true);
    try {
      if (mode === "register") {
        await api("/auth/register", { method: "POST", body: { name: form.get("name"), email, password: form.get("password"), role: "buyer" } });
        setMode("verify"); setStatus(copy.sent);
      } else if (mode === "verify") {
        await api(resend ? "/auth/otp/request" : "/auth/verify-contact", { method: "POST", body: resend ? { email } : { email, code: form.get("code") } });
        if (resend) setStatus(copy.sent); else completed(copy.verified);
      } else if (mode === "recover" || mode === "reset") {
        await api("/auth/recover", { method: "POST", body: mode === "recover" ? { email } : { email, token: form.get("token"), password: form.get("password") } });
        if (mode === "recover") { setMode("reset"); setStatus(copy.recoverySent); } else completed(copy.resetDone);
      } else {
        await api("/invitations/accept", { method: "POST", body: { token: form.get("token"), ...(existing ? {} : { name: form.get("name"), password: form.get("password") }) } });
        completed(copy.accepted);
      }
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 422 && failure.details && typeof failure.details === "object"
        ? [errorMessage(failure), ...Object.values(failure.details).flat().filter((value) => typeof value === "string")].join(" ")
        : errorMessage(failure));
    } finally { setPending(false); }
  }

  return <>
    <h1 id="login-title">{copy[mode]}</h1>
    {mode === "register" && <p className="auth-form-description">{locale === "de" ? "Ihr nächstes Kapitel auf dem Wasser beginnt hier." : locale === "nl" ? "Je volgende hoofdstuk op het water begint hier." : "Your next chapter on the water starts here."}</p>}
    {status && <p role="status">{status}</p>}
    <form key={mode} method="post" onSubmit={submit} aria-busy={pending}>
      <div className="account-fields">
        {mode === "invite" && <>
          <label htmlFor="identity-existing"><input id="identity-existing" type="checkbox" checked={existing} onChange={(event) => setExisting(event.target.checked)} /> {copy.existing}</label>
          {existing && <p>{copy.existingHelp}</p>}
        </>}
        {(mode === "register" || mode === "invite" && !existing) && <>
          <label htmlFor="identity-name">{copy.name}</label><div className="account-field">{mode === "register" && <UserRound size={18} aria-hidden="true" />}<input id="identity-name" name="name" autoComplete="name" maxLength={255} required /></div>
        </>}
        {mode !== "invite" && <>
          <label htmlFor="identity-email">{copy.email}</label><div className="account-field">{mode === "register" && <Mail size={18} aria-hidden="true" />}<input id="identity-email" name="email" type="email" autoComplete="email" maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
        </>}
        {(mode === "invite" || mode === "reset") && <>
          <label htmlFor="identity-token">{mode === "invite" ? copy.invitation : copy.token}</label>
          <div className="account-field"><input id="identity-token" name="token" type="password" autoComplete="off" value={token} onChange={event => setToken(event.target.value)} minLength={mode === "invite" ? 64 : undefined} maxLength={mode === "invite" ? 64 : 128} required /></div>
        </>}
        {(mode === "register" || mode === "reset" || mode === "invite" && !existing) && <>
          <label htmlFor="identity-password">{copy.password}</label>
          <div className="account-field">{mode === "register" && <LockKeyhole size={18} aria-hidden="true" />}<input id="identity-password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={1024} aria-describedby={mode === "register" ? "identity-password-hint" : undefined} required /></div>
          {mode === "register" && <p id="identity-password-hint" className="auth-password-hint">{locale === "de" ? "Verwenden Sie mindestens 12 Zeichen." : locale === "nl" ? "Gebruik minimaal 12 tekens." : "Use at least 12 characters."}</p>}
        </>}
        {mode === "verify" && <>
          <label htmlFor="identity-code">{copy.code}</label><div className="account-field"><input id="identity-code" name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></div>
        </>}
      </div>
      {error && <p role="alert" className="account-preview-note">{error}</p>}
      <button className="button account-primary" disabled={pending || !ready}>{pending ? copy.pending : copy[mode]}</button>
      {mode === "verify" && <button type="submit" value="resend" className="button" disabled={pending || !email} formNoValidate>{copy.resend}</button>}
    </form>
  </>;
}

export function IdentityEntryLinks({ locale, select }: { locale: Locale; select: (mode: IdentityMode) => void }) {
  const copy = labels[locale === "fr" ? "en" : locale];
  return <div className="account-auth-switch account-identity-links">
    {(["verify", "recover", "invite"] as const).map((mode) => <button type="button" key={mode} onClick={() => select(mode)}>{copy[mode]}</button>)}
  </div>;
}
