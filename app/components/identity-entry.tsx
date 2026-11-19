"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api-client";

export type IdentityMode = "register" | "verify" | "recover" | "reset" | "invite";
const labels = {
  en: {
    register: "Create account", verify: "Verify email", recover: "Forgot password?", reset: "Reset password", invite: "Accept invitation",
    name: "Full name", email: "Email", password: "Password", role: "Role", buyer: "Buyer", seller: "Seller",
    code: "Six-digit email code", token: "Recovery code", invitation: "Invitation token", existing: "I already have an account",
    resend: "Send a new code", pending: "Please wait…", sent: "If eligible, this email will receive a verification code.",
    recoverySent: "If the account exists, check your email for its recovery code.",
    verified: "Email verified. You can sign in.", resetDone: "Password updated. You can sign in.",
    accepted: "Invitation accepted. Sign in to open your workspace.",
    existingHelp: "Sign in to the invited account before accepting. For Super Admin invitations, verify your authenticator under Account first.",
  },
  nl: {
    register: "Account aanmaken", verify: "E-mail verifiëren", recover: "Wachtwoord vergeten?", reset: "Wachtwoord herstellen", invite: "Uitnodiging accepteren",
    name: "Volledige naam", email: "E-mail", password: "Wachtwoord", role: "Rol", buyer: "Koper", seller: "Verkoper",
    code: "Zescijferige e-mailcode", token: "Herstelcode", invitation: "Uitnodigingstoken", existing: "Ik heb al een account",
    resend: "Nieuwe code sturen", pending: "Even geduld…", sent: "Als dit mogelijk is, ontvang je op dit adres een verificatiecode.",
    recoverySent: "Als het account bestaat, ontvang je een herstelcode per e-mail.",
    verified: "E-mail geverifieerd. Je kunt inloggen.", resetDone: "Wachtwoord bijgewerkt. Je kunt inloggen.",
    accepted: "Uitnodiging geaccepteerd. Log in om je werkruimte te openen.",
    existingHelp: "Log in met het uitgenodigde account. Verifieer voor een Super Admin-uitnodiging eerst je authenticator onder Account.",
  },
};

export function IdentityEntry({ locale, mode, setMode, completed }: {
  locale: "en" | "nl"; mode: IdentityMode; setMode: (mode: IdentityMode) => void; completed: (notice: string) => void;
}) {
  const copy = labels[locale];
  const [email, setEmail] = useState("");
  const [existing, setExisting] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const resend = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "resend";
    setError(""); setStatus(""); setPending(true);
    try {
      if (mode === "register") {
        await api("/auth/register", { method: "POST", body: { name: form.get("name"), email, password: form.get("password"), role: form.get("role") } });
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
    {status && <p role="status">{status}</p>}
    <form key={mode} onSubmit={submit} aria-busy={pending}>
      <div className="account-fields">
        {mode === "invite" && <>
          <label htmlFor="identity-existing"><input id="identity-existing" type="checkbox" checked={existing} onChange={(event) => setExisting(event.target.checked)} /> {copy.existing}</label>
          {existing && <p>{copy.existingHelp}</p>}
        </>}
        {(mode === "register" || mode === "invite" && !existing) && <>
          <label htmlFor="identity-name">{copy.name}</label><div className="account-field"><input id="identity-name" name="name" autoComplete="name" maxLength={255} required /></div>
        </>}
        {mode !== "invite" && <>
          <label htmlFor="identity-email">{copy.email}</label><div className="account-field"><input id="identity-email" name="email" type="email" autoComplete="email" maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
        </>}
        {mode === "register" && <>
          <label htmlFor="identity-role">{copy.role}</label><select id="identity-role" name="role" required><option value="buyer">{copy.buyer}</option><option value="seller">{copy.seller}</option></select>
        </>}
        {(mode === "invite" || mode === "reset") && <>
          <label htmlFor="identity-token">{mode === "invite" ? copy.invitation : copy.token}</label>
          <div className="account-field"><input id="identity-token" name="token" type="password" autoComplete="off" minLength={mode === "invite" ? 64 : undefined} maxLength={mode === "invite" ? 64 : 128} required /></div>
        </>}
        {(mode === "register" || mode === "reset" || mode === "invite" && !existing) && <>
          <label htmlFor="identity-password">{copy.password}</label>
          <div className="account-field"><input id="identity-password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={1024} required /></div>
        </>}
        {mode === "verify" && <>
          <label htmlFor="identity-code">{copy.code}</label><div className="account-field"><input id="identity-code" name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></div>
        </>}
      </div>
      {error && <p role="alert" className="account-preview-note">{error}</p>}
      <button className="button account-primary" disabled={pending}>{pending ? copy.pending : copy[mode]}</button>
      {mode === "verify" && <button type="submit" value="resend" className="button" disabled={pending || !email} formNoValidate>{copy.resend}</button>}
    </form>
  </>;
}

export function IdentityEntryLinks({ locale, select }: { locale: "en" | "nl"; select: (mode: IdentityMode) => void }) {
  const copy = labels[locale];
  return <div className="account-auth-switch account-identity-links">
    {(["verify", "recover", "invite"] as const).map((mode) => <button type="button" key={mode} onClick={() => select(mode)}>{copy[mode]}</button>)}
  </div>;
}
