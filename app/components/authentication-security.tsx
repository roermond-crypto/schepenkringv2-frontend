"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { api, ApiError, errorMessage } from "../api-client";
import { safeAuthReturn, type MfaStatus } from "../authentication";
import { pwaBrand } from "../pwa-brand";
import "../account.css";
import "../template-auth.css";
import "../authentication.css";
import type { Locale } from "../i18n";

export function AuthenticationSecurity({ settings = false, passkeys = false }: { settings?: boolean; passkeys?: boolean }) {
  const [locale, setLocale] = useState<Locale>("nl");
  const [status, setStatus] = useState<MfaStatus>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollment, setEnrollment] = useState<{ secret: string; otpauth_uri: string }>();
  const [recovery, setRecovery] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  const destination = useRef("/nl/dashboard");
  const sensitive = useRef(false);
  const nl = locale === "nl";
  const t = (en: string, dutch: string) => nl ? dutch : en;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lang = params.get("locale") === "en" ? "en" : "nl";
    setLocale(lang);
    sensitive.current = params.get("purpose") === "sensitive";
    const controller = new AbortController();
    api<MfaStatus>("/auth/mfa" + (sensitive.current ? "?purpose=sensitive" : ""), { signal: controller.signal }).then(async result => {
      let data = result.data;
      // An endpoint can demand MFA even when the general role policy is optional.
      if (params.get("required") === "1" && !data.session_verified && data.state === "authentication_complete") {
        sensitive.current = true;
        data = (await api<MfaStatus>("/auth/mfa?purpose=sensitive", { signal: controller.signal })).data;
      }
      if (controller.signal.aborted) return;
      destination.current = safeAuthReturn(params.get("return_to") ?? data.return_to, `/${lang}/dashboard`);
      setStatus(data); setError("");
      if (!settings && data.state === "authentication_complete") window.location.replace(destination.current);
    }).catch(failure => {
      if (controller.signal.aborted) return;
      if (failure instanceof ApiError && failure.status === 401) {
        const next = settings ? window.location.pathname + `?locale=${lang}` : params.get("return_to");
        window.location.replace(`/${lang}/auth?return_to=${encodeURIComponent(safeAuthReturn(next, `/${lang}/dashboard`))}`);
      } else setError(errorMessage(failure));
    });
    return () => controller.abort();
  }, [settings, attempt]);

  async function setup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (lock.current) return;
    const form = event.currentTarget;
    lock.current = true; setBusy(true); setError("");
    try {
      const { data } = await api<{ secret: string; otpauth_uri: string }>("/auth/mfa/setup", { method: "POST", body: { password: new FormData(form).get("password") } });
      setEnrollment(data); form.reset();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (lock.current) return;
    const form = event.currentTarget;
    lock.current = true; setBusy(true); setError("");
    try {
      const { data } = await api<{ verified: boolean; recovery_codes: string[] }>(enrollment ? "/auth/mfa/confirm" : "/auth/mfa/verify", { method: "POST", body: { code: String(new FormData(form).get("code") ?? "").trim() } });
      if (!data.verified) throw new ApiError(403, "MFA_INVALID", t("Verification was not completed.", "Verificatie is niet voltooid."));
      form.reset(); setEnrollment(undefined); setEnrolling(false); setRecovery(data.recovery_codes ?? []);
      if (data.recovery_codes?.length) return;
      await finish();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }

  async function finish() {
    // Re-read server assurance; a successful form response alone never unlocks access.
    const { data } = await api<MfaStatus>("/auth/mfa" + (sensitive.current ? "?purpose=sensitive" : ""));
    setStatus(data);
    if (!settings && data.state === "authentication_complete") window.location.replace(destination.current);
    else if (settings) setNotice(t("Identity verified.", "Identiteit bevestigd."));
  }

  const needsEnrollment = status?.state === "enrollment_required";
  const showVerify = status?.enrolled && status.methods.some(method => ["totp", "recovery_code"].includes(method)) && (!settings || !status.fresh_verified);
  return <main className="ns-auth ns-security" id="inhoud"><section className="ns-auth-visual">
    <Link className="ns-auth-brand" href={`/${locale}`}>{pwaBrand.name.toUpperCase()}<small>YACHT PLATFORM</small></Link>
    <div><p className="ns-auth-kicker">{t("ACCOUNT SECURITY", "ACCOUNTBEVEILIGING")}</p><h1>{t("Your workspace. Securely connected.", "Jouw werkruimte. Veilig verbonden.")}</h1><p>{t("Confirm your identity to continue to your own workspace.", "Bevestig je identiteit om verder te gaan naar je eigen werkruimte.")}</p></div>
    <p className="ns-auth-footer"><ShieldCheck size={19} />{t("Protected by your account security policy", "Beschermd volgens je accountbeveiligingsbeleid")}</p>
  </section><section className="ns-auth-panel"><div className="ns-auth-inner"><section className="account-login-card">
    <h1>{passkeys ? "Passkeys" : settings ? t("Account security", "Accountbeveiliging") : t("Confirm your identity", "Bevestig je identiteit")}</h1>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {!status && !error && <p role="status">{t("Checking your session…", "Je sessie controleren…")}</p>}
    {!status && error && <button onClick={() => setAttempt(value => value + 1)}>{t("Try again", "Opnieuw proberen")}</button>}
    {status && <>
      {passkeys ? <><p>{t("Passkey registration and phone verification are not available for this deployment yet.", "Passkeyregistratie en telefoonverificatie zijn nog niet beschikbaar voor deze omgeving.")}</p><Link href={`/account/security?locale=${locale}`}>{t("Back to account security", "Terug naar accountbeveiliging")}</Link></> : <>
      {settings && <><p>{status.enrolled ? t("An authenticator is registered for your account.", "Er is een authenticator geregistreerd voor je account.") : t("No authenticator is registered for your account.", "Er is geen authenticator geregistreerd voor je account.")}</p>
        {!status.required && !status.enrolled && <p>{t("Authenticator setup is optional for your current access.", "Een authenticator instellen is optioneel voor je huidige toegang.")}</p>}
        <p><Link href={`/account/security/passkeys?locale=${locale}`}>{t("Passkey availability", "Beschikbaarheid van passkeys")}</Link></p></>}
      {recovery.length > 0 ? <div><p>{t("Save these one-time recovery codes somewhere secure. They are shown only once.", "Bewaar deze eenmalige herstelcodes op een veilige plek. Ze worden één keer getoond.")}</p><ul>{recovery.map(code => <li key={code}><code>{code}</code></li>)}</ul><button disabled={busy} onClick={async () => {
        if (lock.current) return; lock.current = true; setBusy(true); setError("");
        try { await finish(); setRecovery([]); } catch (failure) { setError(errorMessage(failure)); } finally { lock.current = false; setBusy(false); }
      }}>{t("I saved these codes", "Ik heb deze codes bewaard")}</button></div> : <>
      {(needsEnrollment || enrolling) && !enrollment ? <><p>{t("Register an authenticator to meet your account’s security requirements.", "Registreer een authenticator om aan de beveiligingseisen van je account te voldoen.")}</p><form className="account-fields" onSubmit={setup}><label>{t("Current password", "Huidig wachtwoord")}<input name="password" type="password" autoComplete="current-password" required maxLength={1024} /></label><button disabled={busy}>{t("Set up authenticator", "Authenticator instellen")}</button></form></> : (enrollment || showVerify) && <>
        {enrollment && <p>{t("Enter this key in your authenticator, then enter its six-digit code.", "Voer deze sleutel in je authenticator in en vul daarna de zescijferige code in.")} <code>{enrollment.secret}</code></p>}
        <form className="account-fields" onSubmit={verify}><label>{enrollment ? t("Authenticator code", "Authenticatorcode") : t("Authenticator or recovery code", "Authenticator- of herstelcode")}<input name="code" autoComplete="one-time-code" required maxLength={enrollment ? 6 : 64} pattern={enrollment ? "[0-9]{6}" : undefined} /></label><button disabled={busy}>{busy ? t("Verifying…", "Verifiëren…") : enrollment ? t("Confirm setup", "Instellen bevestigen") : t("Verify", "Verifiëren")}</button></form>
      </>}
      {settings && !status.enrolled && !needsEnrollment && !enrolling && !enrollment && <button onClick={() => setEnrolling(true)}>{t("Set up an authenticator (optional)", "Een authenticator instellen (optioneel)")}</button>}
      {settings && status.enrolled && status.fresh_verified && !enrollment && <button onClick={() => setEnrolling(true)}>{t("Replace authenticator", "Authenticator vervangen")}</button>}
      {!settings && !needsEnrollment && !showVerify && status.state !== "authentication_complete" && <p role="alert">{t("No supported verification method is available. Contact your administrator for approved recovery.", "Er is geen ondersteunde verificatiemethode beschikbaar. Neem contact op met je beheerder voor veilig herstel.")}</p>}
      {!settings && showVerify && <p>{t("Lost access to your authenticator? Use one of your saved recovery codes above, or contact your administrator.", "Geen toegang tot je authenticator? Gebruik hierboven een bewaarde herstelcode of neem contact op met je beheerder.")}</p>}
      </>}
      </>}
      <p><Link href={`/${locale}/dashboard`}>{t("Back to workspace", "Terug naar werkruimte")}</Link></p>
      <button type="button" disabled={busy} onClick={async () => { if (lock.current) return; lock.current = true; setBusy(true); setError(""); try { await api<void>("/auth/logout", { method: "POST" }); window.location.replace(`/${locale}/auth`); } catch (failure) { setError(errorMessage(failure)); } finally { lock.current = false; setBusy(false); } }}>{t("Sign out", "Uitloggen")}</button>
    </>}
  </section></div></section></main>;
}
