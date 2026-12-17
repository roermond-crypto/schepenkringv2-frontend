"use client";

import { Eye, EyeOff, KeyRound, LockKeyhole, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { mfaHref, safeAuthReturn, type MfaStatus } from "../authentication";
import { calendarHref, calendarReturn } from "../calendar";
import { paymentLoginReturn } from "../finance";
import { sellerReviewReturn } from "../seller-intake";
import { usePublicSession } from "./public-site-chrome";
import { AuthAlert, AuthField, AuthHeading, CheckEmail, CodeInput, codeErrorText } from "./auth-ui";
import { translate, type Locale, type Translation } from "../i18n";

/**
 * Passwordless customer sign-in (email → one-time code or link) is switched on once the API offers
 * POST /auth/login-code/request {email, locale} and POST /auth/login-code/verify {email, code | login_token}.
 * The e-mail links to /login#email=…&login_token=… (valid ~10 min); the 8-digit code (5 min) is the fallback.
 */
const passwordless = process.env.NEXT_PUBLIC_PASSWORDLESS_LOGIN === "1";

export function SignIn({ locale = "nl" }: { locale?: Locale }) {
  const router = useRouter();
  const { account, loading, refresh } = usePublicSession();
  const t = (text: Translation) => translate(locale, text);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [method, setMethod] = useState<"code" | "password">(passwordless ? "code" : "password");
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const CODE_LENGTH = 8;

  // Sign-in link from the e-mail: redeem the token from the URL fragment once, then drop it from the address bar.
  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const token = fragment.get("login_token");
    const linkEmail = fragment.get("email");
    if (!token || !linkEmail) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setMethod("code"); setEmail(linkEmail); setSent(true); setPending(true);
    void (async () => {
      try {
        const target = destination();
        await api<void>("/auth/csrf");
        await api("/auth/login-code/verify", { method: "POST", body: { email: linkEmail, login_token: token, return_to: target.split("?")[0] } });
        await finishSignIn(target);
      } catch (failure) {
        setError(failure instanceof ApiError ? codeErrorText(locale, failure.code, errorMessage(failure)) : errorMessage(failure));
        setPending(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function destination() {
    const query = new URLSearchParams(window.location.search);
    const paymentReturn = query.get("return") === "payment" ? paymentLoginReturn(query, false) : "";
    const fallback = sellerReviewReturn(window.location.search) || (paymentReturn ? "/payments/return" + paymentReturn : query.get("return") === "calendar" ? calendarHref(locale) + calendarReturn(query, false) : "/" + locale + "/dashboard");
    return safeAuthReturn(query.get("return_to"), fallback);
  }

  async function finishSignIn(target: string) {
    // The server decides whether a second factor is needed; a 200 from login alone never skips MFA.
    const { data } = await api<MfaStatus>("/auth/mfa");
    refresh();
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("nauticsecure.session");
      channel.postMessage("signed-in"); channel.close();
    }
    router.replace(data.state === "authentication_complete" ? target : mfaHref(target));
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true); setError("");
    try {
      const target = destination();
      await api<void>("/auth/csrf");
      await api<void>("/auth/login", { method: "POST", body: { email: form.get("email"), password: form.get("password"), return_to: target.split("?")[0] } });
      await finishSignIn(target);
    } catch (failure) {
      setError(failure instanceof ApiError && (failure.status === 401 || failure.status === 422 && /credential/i.test(JSON.stringify(failure.details ?? failure.message)))
        ? t({ nl: "Dit e-mailadres en wachtwoord horen niet bij elkaar. Probeer het opnieuw of herstel je wachtwoord.", en: "This email and password do not match. Try again or reset your password.", de: "E-Mail und Passwort passen nicht zusammen. Versuchen Sie es erneut oder setzen Sie Ihr Passwort zurück.", fr: "Cet e-mail et ce mot de passe ne correspondent pas. Réessayez ou réinitialisez votre mot de passe." })
        : errorMessage(failure));
      setPending(false);
    }
  }

  async function requestCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setPending(true); setError("");
    try {
      await api<void>("/auth/csrf");
      await api("/auth/login-code/request", { method: "POST", body: { email, locale } });
      setSent(true); setCode("");
    } catch (failure) { setError(failure instanceof ApiError ? codeErrorText(locale, failure.code, errorMessage(failure)) : errorMessage(failure)); }
    finally { setPending(false); }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.length !== CODE_LENGTH) return;
    setPending(true); setError("");
    try {
      const target = destination();
      await api("/auth/login-code/verify", { method: "POST", body: { email, code, return_to: target.split("?")[0] } });
      await finishSignIn(target);
    } catch (failure) {
      setError(failure instanceof ApiError ? codeErrorText(locale, failure.code, errorMessage(failure)) : errorMessage(failure));
      setPending(false);
    }
  }

  if (loading && ready) return <div className="auth-loading" role="status"><span className="auth-spinner" aria-hidden="true" />{t({ nl: "Sessie controleren…", en: "Checking your session…", de: "Sitzung wird geprüft…", fr: "Vérification de la session…" })}</div>;
  if (account) return <>
    <AuthHeading kicker={account.email} title={t({ nl: "Je bent al ingelogd.", en: "You are already signed in.", de: "Sie sind bereits angemeldet.", fr: "Vous êtes déjà connecté." })}>
      {t({ nl: "Ga verder waar je gebleven was.", en: "Pick up where you left off.", de: "Machen Sie dort weiter, wo Sie aufgehört haben.", fr: "Reprenez là où vous vous étiez arrêté." })}
    </AuthHeading>
    <Link prefetch={false} className="auth-primary" href={`/${locale}/dashboard`}>{t({ nl: "Naar mijn dashboard", en: "Go to my dashboard", de: "Zu meinem Dashboard", fr: "Vers mon tableau de bord" })}</Link>
  </>;

  if (method === "code" && sent) return <CheckEmail locale={locale} email={email} onBack={() => { setSent(false); setError(""); }}>
    <form className="auth-form" onSubmit={verifyCode} aria-busy={pending}>
      <CodeInput id="login-code" length={CODE_LENGTH} label={t({ nl: "Achtcijferige code", en: "Eight-digit code", de: "Achtstelliger Code", fr: "Code à huit chiffres" })} value={code} onChange={setCode} disabled={pending} autoFocus />
      {error && <AuthAlert>{error}</AuthAlert>}
      <button className="auth-primary" type="submit" disabled={pending || code.length !== CODE_LENGTH}>{pending ? t({ nl: "Controleren…", en: "Checking…", de: "Wird geprüft…", fr: "Vérification…" }) : t({ nl: "Inloggen", en: "Sign in", de: "Anmelden", fr: "Se connecter" })}</button>
      <button type="button" className="auth-link-button" disabled={pending} onClick={() => void requestCode()}>{t({ nl: "Geen e-mail ontvangen? Stuur een nieuwe code", en: "No email? Send a new code", de: "Keine E-Mail? Neuen Code senden", fr: "Pas d’e-mail ? Envoyer un nouveau code" })}</button>
    </form>
  </CheckEmail>;

  return <section aria-labelledby="auth-title">
    <AuthHeading kicker={t({ nl: "Inloggen", en: "Sign in", de: "Anmelden", fr: "Connexion" })} title={t({ nl: "Welkom terug aan boord.", en: "Welcome back aboard.", de: "Willkommen zurück an Bord.", fr: "Bon retour à bord." })}>
      {t({ nl: "Log in om je jachten, berichten en afspraken te bekijken.", en: "Sign in to see your yachts, messages and appointments.", de: "Melden Sie sich an, um Ihre Yachten, Nachrichten und Termine zu sehen.", fr: "Connectez-vous pour voir vos yachts, messages et rendez-vous." })}
    </AuthHeading>

    {passwordless && <div className="auth-segmented" role="tablist" aria-label={t({ nl: "Inlogmethode", en: "Sign-in method", de: "Anmeldemethode", fr: "Méthode de connexion" })}>
      <button type="button" role="tab" aria-selected={method === "code"} onClick={() => { setMethod("code"); setError(""); }}><Mail size={15} aria-hidden="true" />{t({ nl: "Code per e-mail", en: "Email code", de: "Code per E-Mail", fr: "Code par e-mail" })}</button>
      <button type="button" role="tab" aria-selected={method === "password"} onClick={() => { setMethod("password"); setError(""); }}><KeyRound size={15} aria-hidden="true" />{t({ nl: "Wachtwoord", en: "Password", de: "Passwort", fr: "Mot de passe" })}</button>
    </div>}

    {method === "code" ? <form className="auth-form" method="post" onSubmit={requestCode} aria-busy={pending}>
      <AuthField id="login-email" label={t({ nl: "E-mailadres", en: "Email address", de: "E-Mail-Adresse", fr: "Adresse e-mail" })} icon={<Mail size={17} />}
        hint={t({ nl: "We sturen je een inloglink en een eenmalige code. Geen wachtwoord nodig.", en: "We’ll send you a sign-in link and a one-time code. No password needed.", de: "Wir senden Ihnen einen Anmeldelink und einen Einmalcode. Kein Passwort nötig.", fr: "Nous vous envoyons un lien de connexion et un code à usage unique. Aucun mot de passe requis." })}>
        <input id="login-email" name="email" type="email" autoComplete="username" maxLength={255} required value={email} onChange={event => setEmail(event.target.value)} aria-describedby="login-email-hint" />
      </AuthField>
      {error && <AuthAlert>{error}</AuthAlert>}
      <button className="auth-primary" type="submit" disabled={pending || loading || !ready}>{pending ? t({ nl: "Versturen…", en: "Sending…", de: "Wird gesendet…", fr: "Envoi…" }) : t({ nl: "Stuur mij een inlogcode", en: "Email me a sign-in code", de: "Anmeldecode senden", fr: "M’envoyer un code de connexion" })}</button>
    </form> : <form className="auth-form" method="post" onSubmit={signIn} aria-busy={pending}>
      <AuthField id="login-email" label={t({ nl: "E-mailadres", en: "Email address", de: "E-Mail-Adresse", fr: "Adresse e-mail" })} icon={<Mail size={17} />}>
        <input id="login-email" name="email" type="email" autoComplete="username" maxLength={255} required value={email} onChange={event => setEmail(event.target.value)} />
      </AuthField>
      <AuthField id="login-password" label={t({ nl: "Wachtwoord", en: "Password", de: "Passwort", fr: "Mot de passe" })} icon={<LockKeyhole size={17} />}
        aside={<Link prefetch={false} href={`/${locale}/forgot-password`} className="auth-inline-link">{t({ nl: "Wachtwoord vergeten?", en: "Forgot password?", de: "Passwort vergessen?", fr: "Mot de passe oublié ?" })}</Link>}
        trailing={<button type="button" className="auth-reveal" aria-label={visible ? t({ nl: "Wachtwoord verbergen", en: "Hide password", de: "Passwort verbergen", fr: "Masquer le mot de passe" }) : t({ nl: "Wachtwoord tonen", en: "Show password", de: "Passwort anzeigen", fr: "Afficher le mot de passe" })} aria-controls="login-password" onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>}>
        <input id="login-password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" maxLength={1024} required />
      </AuthField>
      {error && <AuthAlert>{error}</AuthAlert>}
      <button className="auth-primary" type="submit" disabled={pending || loading || !ready}>{pending ? t({ nl: "Inloggen…", en: "Signing in…", de: "Anmeldung läuft…", fr: "Connexion…" }) : t({ nl: "Inloggen", en: "Sign in", de: "Anmelden", fr: "Se connecter" })}</button>
    </form>}

    <div className="auth-divider"><span>{t({ nl: "Nieuw bij Schepenkring?", en: "New to Schepenkring?", de: "Neu bei Schepenkring?", fr: "Nouveau sur Schepenkring ?" })}</span></div>
    <div className="auth-choice-row">
      <Link prefetch={false} href={`/${locale}/signup/buyer`} className="auth-secondary">{t({ nl: "Account als koper", en: "Buyer account", de: "Käuferkonto", fr: "Compte acheteur" })}</Link>
      <Link prefetch={false} href={`/${locale}/signup/seller`} className="auth-secondary">{t({ nl: "Mijn jacht verkopen", en: "Sell my yacht", de: "Meine Yacht verkaufen", fr: "Vendre mon yacht" })}</Link>
    </div>
  </section>;
}
