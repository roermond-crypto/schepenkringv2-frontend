"use client";

import { ArrowRight, Eye, EyeOff, LockKeyhole, LogIn, Mail, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, errorMessage } from "../api-client";
import { calendarHref, calendarReturn } from "../calendar";
import { paymentLoginReturn } from "../finance";
import { IdentityEntry, IdentityEntryLinks, type IdentityMode } from "./identity-entry";

const copy = {
  nl: { create: "Account aanmaken", signIn: "Inloggen", title: "Welkom terug aan boord.", email: "E-mail", password: "Wachtwoord", show: "Wachtwoord tonen", hide: "Wachtwoord verbergen", pending: "Inloggen…" },
  en: { create: "Create account", signIn: "Sign in", title: "Welcome back aboard.", email: "Email", password: "Password", show: "Show password", hide: "Hide password", pending: "Signing in…" },
};

export function SignIn({ locale = "nl", initialMode }: { locale?: keyof typeof copy; initialMode?: IdentityMode }) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<IdentityMode | undefined>(initialMode);
  const [notice, setNotice] = useState("");
  const text = copy[locale];

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      await api<void>("/auth/csrf");
      await api<void>("/auth/login", { method: "POST", body: { email: form.get("email"), password: form.get("password") } });
      const query = new URLSearchParams(window.location.search);
      const paymentReturn = query.get("return") === "payment" ? paymentLoginReturn(query, false) : "";
      router.replace(paymentReturn ? "/payments/return" + paymentReturn : query.get("return") === "calendar" ? calendarHref(locale) + calendarReturn(query, false) : "/" + locale + "/dashboard");
    } catch (failure) {
      setError(errorMessage(failure));
      setPending(false);
    }
  }

  return (
    <section className="account-login-card" aria-labelledby="login-title">
      <div className="account-auth-switch">
        <button type="button" aria-pressed={mode === "register"} onClick={() => { setMode("register"); setNotice(""); }}><UserPlus size={16} aria-hidden="true" />{text.create}</button>
        <button type="button" aria-pressed={!mode} onClick={() => { setMode(undefined); setError(""); }}><LogIn size={16} aria-hidden="true" />{text.signIn}</button>
      </div>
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
        <button className="button account-primary" type="submit" disabled={pending}>{pending ? text.pending : text.signIn}<ArrowRight size={17} aria-hidden="true" /></button>
      </form>
      </>}
      <IdentityEntryLinks locale={locale} select={(value) => { if (value === "recover" || value === "reset") router.push(value === "recover" ? "/forgot-password" : "/reset-password"); else setMode(value); setNotice(""); }} />
    </section>
  );
}
