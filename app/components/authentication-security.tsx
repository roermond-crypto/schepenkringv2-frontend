"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Copy, Fingerprint, KeyRound, LifeBuoy, LogOut, ShieldCheck, Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { api, ApiError, errorMessage } from "../api-client";
import { safeAuthReturn, type MfaStatus } from "../authentication";
import { AuthAlert, AuthField, AuthHeading, AuthLayout, CodeInput } from "./auth-ui";
import { isUiLocale, translate, type Locale, type Translation } from "../i18n";

type Method = "totp" | "recovery";

const b64 = {
  toBytes: (value: string) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=")), char => char.charCodeAt(0)),
  fromBytes: (buffer: ArrayBuffer | null) => buffer ? btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : null,
};

/** Central MFA page (/{locale}/login/mfa) and account-security settings. */
export function AuthenticationSecurity({ settings = false, passkeys = false, locale: given }: { settings?: boolean; passkeys?: boolean; locale?: Locale }) {
  const [locale, setLocale] = useState<Locale>(given ?? "nl");
  const [status, setStatus] = useState<MfaStatus>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollment, setEnrollment] = useState<{ secret: string; otpauth_uri: string }>();
  const [qr, setQr] = useState("");
  const [recovery, setRecovery] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [method, setMethod] = useState<Method>("totp");
  const [code, setCode] = useState("");
  const lock = useRef(false);
  const destination = useRef(`/${given ?? "nl"}/dashboard`);
  const sensitive = useRef(false);
  const t = (text: Translation) => translate(locale, text);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("locale");
    const lang: Locale = given ?? (isUiLocale(requested) ? requested : "nl");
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
        const next = settings ? window.location.pathname : params.get("return_to");
        window.location.replace(`/${lang}/login?return_to=${encodeURIComponent(safeAuthReturn(next, `/${lang}/dashboard`))}`);
      } else setError(errorMessage(failure));
    });
    return () => controller.abort();
  }, [settings, attempt, given]);

  useEffect(() => {
    if (!enrollment) { setQr(""); return; }
    // Standard authenticator enrolment QR (otpauth://), rendered locally; the secret never leaves the browser.
    QRCode.toDataURL(enrollment.otpauth_uri, { margin: 1, width: 200, color: { dark: "#0b1f33", light: "#ffffff" } }).then(setQr).catch(() => setQr(""));
  }, [enrollment]);

  async function guarded(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try { await work(); }
    catch (failure) { setError(failure instanceof ApiError && /MFA_INVALID|INVALID/.test(failure.code) ? t({ nl: "Deze code klopt niet of is verlopen. Gebruik de nieuwste code uit je app.", en: "This code is incorrect or expired. Use the latest code from your app.", de: "Dieser Code ist falsch oder abgelaufen. Verwenden Sie den neuesten Code aus Ihrer App.", fr: "Ce code est incorrect ou expiré. Utilisez le dernier code de votre application." }) : errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }

  const setup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    void guarded(async () => {
      const { data } = await api<{ secret: string; otpauth_uri: string }>("/auth/mfa/setup", { method: "POST", body: { password: new FormData(form).get("password") } });
      setEnrollment(data); setCode(""); form.reset();
    });
  };

  const verify = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (method === "recovery" && !enrollment ? String(form.get("recovery") ?? "") : code).trim();
    if (!value) return;
    void guarded(async () => {
      const { data } = await api<{ verified: boolean; recovery_codes: string[] }>(enrollment ? "/auth/mfa/confirm" : "/auth/mfa/verify", { method: "POST", body: { code: value } });
      if (!data.verified) throw new ApiError(403, "MFA_INVALID", "");
      setCode(""); setEnrollment(undefined); setEnrolling(false); setRecovery(data.recovery_codes ?? []);
      if (data.recovery_codes?.length) return;
      await finish();
    });
  };

  async function finish() {
    // Re-read server assurance; a successful form response alone never unlocks access.
    const { data } = await api<MfaStatus>("/auth/mfa" + (sensitive.current ? "?purpose=sensitive" : ""));
    setStatus(data);
    if (!settings && data.state === "authentication_complete") window.location.replace(destination.current);
    else if (settings) setNotice(t({ nl: "Identiteit bevestigd.", en: "Identity verified.", de: "Identität bestätigt.", fr: "Identité confirmée." }));
  }

  /** Native WebAuthn (browser handles cross-device QR); only offered once the API exposes passkeys. */
  const passkey = () => void guarded(async () => {
    const { data: options } = await api<{ challenge: string; rpId?: string; timeout?: number; allowCredentials?: { id: string; type: "public-key"; transports?: AuthenticatorTransport[] }[]; userVerification?: UserVerificationRequirement }>("/auth/passkeys/authentication-options", { method: "POST", body: {} });
    const credential = await navigator.credentials.get({ publicKey: {
      challenge: b64.toBytes(options.challenge), rpId: options.rpId, timeout: options.timeout, userVerification: options.userVerification ?? "required",
      allowCredentials: options.allowCredentials?.map(item => ({ ...item, id: b64.toBytes(item.id) })),
    } }) as PublicKeyCredential | null;
    if (!credential) return;
    const response = credential.response as AuthenticatorAssertionResponse;
    await api("/auth/passkeys/authenticate", { method: "POST", body: { id: credential.id, rawId: b64.fromBytes(credential.rawId), type: credential.type, response: {
      clientDataJSON: b64.fromBytes(response.clientDataJSON), authenticatorData: b64.fromBytes(response.authenticatorData), signature: b64.fromBytes(response.signature), userHandle: b64.fromBytes(response.userHandle),
    } } });
    await finish();
  });

  const signOut = () => void guarded(async () => { await api<void>("/auth/logout", { method: "POST" }); window.location.replace(`/${locale}/login`); });

  const needsEnrollment = status?.state === "enrollment_required";
  const canRecover = !!status?.methods.includes("recovery_code");
  const showVerify = status?.enrolled && status.methods.some(item => ["totp", "recovery_code"].includes(item)) && (!settings || !status.fresh_verified);
  const passkeyReady = !!status?.passkeys_available && typeof window !== "undefined" && "PublicKeyCredential" in window;

  const codeForm = (confirming: boolean) => <form className="auth-form" onSubmit={verify} aria-busy={busy}>
    {!confirming && canRecover && <div className="auth-segmented" role="tablist" aria-label={t({ nl: "Verificatiemethode", en: "Verification method", de: "Bestätigungsmethode", fr: "Méthode de vérification" })}>
      <button type="button" role="tab" aria-selected={method === "totp"} onClick={() => { setMethod("totp"); setError(""); }}><Smartphone size={15} aria-hidden="true" />{t({ nl: "Authenticator-app", en: "Authenticator app", de: "Authenticator-App", fr: "Application d’authentification" })}</button>
      <button type="button" role="tab" aria-selected={method === "recovery"} onClick={() => { setMethod("recovery"); setError(""); }}><LifeBuoy size={15} aria-hidden="true" />{t({ nl: "Herstelcode", en: "Recovery code", de: "Wiederherstellungscode", fr: "Code de récupération" })}</button>
    </div>}
    {method === "recovery" && !confirming
      ? <AuthField id="mfa-recovery" label={t({ nl: "Een van je bewaarde herstelcodes", en: "One of your saved recovery codes", de: "Einer Ihrer gespeicherten Wiederherstellungscodes", fr: "L’un de vos codes de récupération enregistrés" })} icon={<KeyRound size={17} />}
          hint={t({ nl: "Elke herstelcode werkt één keer.", en: "Each recovery code works once.", de: "Jeder Wiederherstellungscode funktioniert einmal.", fr: "Chaque code de récupération ne fonctionne qu’une fois." })}>
          <input id="mfa-recovery" name="recovery" autoComplete="off" required maxLength={64} spellCheck={false} />
        </AuthField>
      : <CodeInput id="mfa-code" label={confirming ? t({ nl: "Code uit je authenticator-app", en: "Code from your authenticator app", de: "Code aus Ihrer Authenticator-App", fr: "Code de votre application d’authentification" }) : t({ nl: "Zescijferige code uit je authenticator-app", en: "Six-digit code from your authenticator app", de: "Sechsstelliger Code aus Ihrer Authenticator-App", fr: "Code à six chiffres de votre application" })} value={code} onChange={setCode} disabled={busy} autoFocus />}
    {error && <AuthAlert>{error}</AuthAlert>}
    <button className="auth-primary" type="submit" disabled={busy || (method === "totp" || confirming) && code.length !== 6}>
      {busy ? t({ nl: "Controleren…", en: "Verifying…", de: "Wird geprüft…", fr: "Vérification…" }) : confirming ? t({ nl: "Instellen bevestigen", en: "Confirm setup", de: "Einrichtung bestätigen", fr: "Confirmer la configuration" }) : t({ nl: "Bevestigen", en: "Verify", de: "Bestätigen", fr: "Vérifier" })}
    </button>
  </form>;

  let body;
  if (!status) body = error ? <><AuthAlert>{error}</AuthAlert><button className="auth-secondary" onClick={() => setAttempt(value => value + 1)}>{t({ nl: "Opnieuw proberen", en: "Try again", de: "Erneut versuchen", fr: "Réessayer" })}</button></>
    : <div className="auth-loading" role="status"><span className="auth-spinner" aria-hidden="true" />{t({ nl: "Je sessie controleren…", en: "Checking your session…", de: "Sitzung wird geprüft…", fr: "Vérification de la session…" })}</div>;
  else if (passkeys) body = <>
    <AuthHeading kicker={t({ nl: "Accountbeveiliging", en: "Account security", de: "Kontosicherheit", fr: "Sécurité du compte" })} title="Passkeys">
      {status.passkeys_available ? t({ nl: "Log in met je vingerafdruk, gezicht of pincode van je telefoon of computer.", en: "Sign in with the fingerprint, face or PIN of your phone or computer.", de: "Melden Sie sich mit Fingerabdruck, Gesicht oder PIN Ihres Telefons oder Computers an.", fr: "Connectez-vous avec l’empreinte, le visage ou le code PIN de votre téléphone ou ordinateur." })
        : t({ nl: "Passkeys zijn nog niet beschikbaar in deze omgeving. Je authenticator-app en herstelcodes blijven gewoon werken.", en: "Passkeys are not available in this environment yet. Your authenticator app and recovery codes keep working.", de: "Passkeys sind in dieser Umgebung noch nicht verfügbar. Ihre Authenticator-App und Wiederherstellungscodes funktionieren weiterhin.", fr: "Les passkeys ne sont pas encore disponibles ici. Votre application d’authentification et vos codes de récupération restent valables." })}
    </AuthHeading>
    <Link className="auth-secondary" href={`/${locale}/account/security`}>← {t({ nl: "Terug naar accountbeveiliging", en: "Back to account security", de: "Zurück zur Kontosicherheit", fr: "Retour à la sécurité du compte" })}</Link>
  </>;
  else if (recovery.length) body = <>
    <AuthHeading kicker={t({ nl: "Bijna klaar", en: "Almost done", de: "Fast fertig", fr: "Presque terminé" })} title={t({ nl: "Bewaar je herstelcodes", en: "Save your recovery codes", de: "Speichern Sie Ihre Wiederherstellungscodes", fr: "Enregistrez vos codes de récupération" })}>
      {t({ nl: "Kwijt je je telefoon, dan log je met één van deze codes in. Ze worden maar één keer getoond.", en: "If you lose your phone, sign in with one of these codes. They are shown only once.", de: "Wenn Sie Ihr Telefon verlieren, melden Sie sich mit einem dieser Codes an. Sie werden nur einmal angezeigt.", fr: "Si vous perdez votre téléphone, connectez-vous avec l’un de ces codes. Ils ne sont affichés qu’une fois." })}
    </AuthHeading>
    <ul className="auth-recovery-grid">{recovery.map(item => <li key={item}><code>{item}</code></li>)}</ul>
    <button type="button" className="auth-secondary" onClick={() => void navigator.clipboard?.writeText(recovery.join("\n")).then(() => setNotice(t({ nl: "Gekopieerd.", en: "Copied.", de: "Kopiert.", fr: "Copié." })))}><Copy size={16} aria-hidden="true" />{t({ nl: "Codes kopiëren", en: "Copy codes", de: "Codes kopieren", fr: "Copier les codes" })}</button>
    {notice && <AuthAlert tone="success">{notice}</AuthAlert>}
    {error && <AuthAlert>{error}</AuthAlert>}
    <button className="auth-primary" disabled={busy} onClick={() => void guarded(async () => { await finish(); setRecovery([]); })}>{t({ nl: "Ik heb deze codes bewaard", en: "I saved these codes", de: "Ich habe die Codes gespeichert", fr: "J’ai enregistré ces codes" })}</button>
  </>;
  else if ((needsEnrollment || enrolling) && !enrollment) body = <>
    <AuthHeading kicker={t({ nl: "Stap 1 van 2", en: "Step 1 of 2", de: "Schritt 1 von 2", fr: "Étape 1 sur 2" })} title={t({ nl: "Koppel je telefoon", en: "Connect your phone", de: "Telefon verbinden", fr: "Associez votre téléphone" })}>
      {t({ nl: "Voor je rol is een tweede stap verplicht. Bevestig eerst je wachtwoord; daarna scan je een QR-code met een authenticator-app (bijvoorbeeld Google Authenticator, Microsoft Authenticator of 1Password).", en: "Your role requires a second step. Confirm your password first; then scan a QR code with an authenticator app (for example Google Authenticator, Microsoft Authenticator or 1Password).", de: "Ihre Rolle erfordert einen zweiten Schritt. Bestätigen Sie zuerst Ihr Passwort; danach scannen Sie einen QR-Code mit einer Authenticator-App (z. B. Google Authenticator, Microsoft Authenticator oder 1Password).", fr: "Votre rôle exige une seconde étape. Confirmez d’abord votre mot de passe, puis scannez un QR code avec une application d’authentification (par ex. Google Authenticator, Microsoft Authenticator ou 1Password)." })}
    </AuthHeading>
    <form className="auth-form" onSubmit={setup} aria-busy={busy}>
      <AuthField id="mfa-password" label={t({ nl: "Huidig wachtwoord", en: "Current password", de: "Aktuelles Passwort", fr: "Mot de passe actuel" })} icon={<KeyRound size={17} />}>
        <input id="mfa-password" name="password" type="password" autoComplete="current-password" required maxLength={1024} />
      </AuthField>
      {error && <AuthAlert>{error}</AuthAlert>}
      <button className="auth-primary" type="submit" disabled={busy}>{t({ nl: "Doorgaan", en: "Continue", de: "Weiter", fr: "Continuer" })}</button>
    </form>
  </>;
  else if (enrollment) body = <>
    <AuthHeading kicker={t({ nl: "Stap 2 van 2", en: "Step 2 of 2", de: "Schritt 2 von 2", fr: "Étape 2 sur 2" })} title={t({ nl: "Scan de QR-code", en: "Scan the QR code", de: "QR-Code scannen", fr: "Scannez le QR code" })}>
      {t({ nl: "Open je authenticator-app, scan de code en vul de zes cijfers in die verschijnen.", en: "Open your authenticator app, scan the code and enter the six digits it shows.", de: "Öffnen Sie Ihre Authenticator-App, scannen Sie den Code und geben Sie die sechs Ziffern ein.", fr: "Ouvrez votre application, scannez le code et saisissez les six chiffres affichés." })}
    </AuthHeading>
    <div className="auth-enrol">
      {qr ? <img src={qr} alt={t({ nl: "QR-code voor je authenticator-app", en: "QR code for your authenticator app", de: "QR-Code für Ihre Authenticator-App", fr: "QR code pour votre application d’authentification" })} width={168} height={168} /> : <span className="auth-spinner" aria-hidden="true" />}
      <details><summary>{t({ nl: "Kun je niet scannen? Voer de sleutel handmatig in", en: "Can’t scan? Enter the key manually", de: "Scannen nicht möglich? Schlüssel manuell eingeben", fr: "Impossible de scanner ? Saisissez la clé manuellement" })}</summary><code className="auth-secret">{enrollment.secret}</code></details>
    </div>
    {codeForm(true)}
  </>;
  else if (settings) body = <>
    <AuthHeading kicker={t({ nl: "Account", en: "Account", de: "Konto", fr: "Compte" })} title={t({ nl: "Accountbeveiliging", en: "Account security", de: "Kontosicherheit", fr: "Sécurité du compte" })}>
      {t({ nl: "Beheer hoe je bevestigt dat jij het bent.", en: "Manage how you confirm it’s you.", de: "Verwalten Sie, wie Sie bestätigen, dass Sie es sind.", fr: "Gérez la façon dont vous confirmez votre identité." })}
    </AuthHeading>
    <ul className="auth-factors">
      <li><span className="auth-factor-icon" aria-hidden="true"><Smartphone size={18} /></span><span><strong>{t({ nl: "Authenticator-app", en: "Authenticator app", de: "Authenticator-App", fr: "Application d’authentification" })}</strong><small>{status.enrolled ? t({ nl: "Gekoppeld", en: "Connected", de: "Verbunden", fr: "Associée" }) : status.required ? t({ nl: "Verplicht voor je rol — nog niet gekoppeld", en: "Required for your role — not connected yet", de: "Für Ihre Rolle erforderlich — noch nicht verbunden", fr: "Obligatoire pour votre rôle — pas encore associée" }) : t({ nl: "Optioneel — nog niet gekoppeld", en: "Optional — not connected", de: "Optional — nicht verbunden", fr: "Facultatif — non associée" })}</small></span>
        <span className={`auth-pill ${status.enrolled ? "auth-pill-ok" : ""}`}>{status.enrolled ? t({ nl: "Actief", en: "Active", de: "Aktiv", fr: "Active" }) : t({ nl: "Uit", en: "Off", de: "Aus", fr: "Désactivée" })}</span></li>
      <li><span className="auth-factor-icon" aria-hidden="true"><Fingerprint size={18} /></span><span><strong>Passkeys</strong><small>{status.passkeys_available ? t({ nl: "Beschikbaar", en: "Available", de: "Verfügbar", fr: "Disponible" }) : t({ nl: "Binnenkort beschikbaar", en: "Coming soon", de: "Bald verfügbar", fr: "Bientôt disponible" })}</small></span><Link className="auth-inline-link" href={`/${locale}/account/security/passkeys`}>{t({ nl: "Bekijken", en: "View", de: "Ansehen", fr: "Voir" })}</Link></li>
    </ul>
    {notice && <AuthAlert tone="success">{notice}</AuthAlert>}
    {showVerify && <>{codeForm(false)}</>}
    {!status.enrolled && !needsEnrollment && <button className="auth-secondary" onClick={() => setEnrolling(true)}>{t({ nl: "Authenticator-app koppelen", en: "Connect an authenticator app", de: "Authenticator-App verbinden", fr: "Associer une application" })}</button>}
    {status.enrolled && status.fresh_verified && <button className="auth-secondary" onClick={() => setEnrolling(true)}>{t({ nl: "Authenticator vervangen", en: "Replace authenticator", de: "Authenticator ersetzen", fr: "Remplacer l’application" })}</button>}
    {error && !showVerify && <AuthAlert>{error}</AuthAlert>}
    <Link className="auth-switch" href={`/${locale}/dashboard`}>← {t({ nl: "Terug naar dashboard", en: "Back to dashboard", de: "Zurück zum Dashboard", fr: "Retour au tableau de bord" })}</Link>
  </>;
  else body = <>
    <AuthHeading kicker={t({ nl: "Tweestapsverificatie", en: "Two-step verification", de: "Zwei-Faktor-Bestätigung", fr: "Vérification en deux étapes" })} title={t({ nl: "Bevestig je identiteit", en: "Confirm your identity", de: "Bestätigen Sie Ihre Identität", fr: "Confirmez votre identité" })}>
      {t({ nl: "Gebruik je geregistreerde telefoon of een andere goedgekeurde methode.", en: "Use your registered phone or another approved method.", de: "Verwenden Sie Ihr registriertes Telefon oder eine andere freigegebene Methode.", fr: "Utilisez votre téléphone enregistré ou une autre méthode approuvée." })}
    </AuthHeading>
    {passkeyReady && <><button type="button" className="auth-passkey" disabled={busy} onClick={passkey}><Fingerprint size={20} aria-hidden="true" /><span><strong>{t({ nl: "Gebruik een passkey", en: "Use a passkey", de: "Passkey verwenden", fr: "Utiliser une passkey" })}</strong><small>{t({ nl: "Vingerafdruk, gezicht of pincode — ook via QR met je telefoon", en: "Fingerprint, face or PIN — also via QR with your phone", de: "Fingerabdruck, Gesicht oder PIN — auch per QR mit Ihrem Telefon", fr: "Empreinte, visage ou code PIN — aussi via QR avec votre téléphone" })}</small></span></button>
      <div className="auth-divider"><span>{t({ nl: "of", en: "or", de: "oder", fr: "ou" })}</span></div></>}
    {showVerify ? codeForm(false) : status.state !== "authentication_complete" && <AuthAlert>{t({ nl: "Er is geen ondersteunde verificatiemethode beschikbaar. Neem contact op met je beheerder voor veilig herstel.", en: "No supported verification method is available. Contact your administrator for secure recovery.", de: "Keine unterstützte Bestätigungsmethode verfügbar. Wenden Sie sich für eine sichere Wiederherstellung an Ihren Administrator.", fr: "Aucune méthode de vérification prise en charge n’est disponible. Contactez votre administrateur." })}</AuthAlert>}
    <p className="auth-hint auth-help"><ShieldCheck size={15} aria-hidden="true" />{t({ nl: "Je hoeft dit maar één keer per sessie te doen.", en: "You only need to do this once per session.", de: "Das ist nur einmal pro Sitzung nötig.", fr: "Une seule fois par session suffit." })}</p>
  </>;

  return <AuthLayout locale={locale} visual="security">
    <section className="auth-security" aria-labelledby="auth-title">
      {body}
      {status && !passkeys && <button type="button" className="auth-link-button auth-signout" disabled={busy} onClick={signOut}><LogOut size={15} aria-hidden="true" />{t({ nl: "Afmelden", en: "Sign out", de: "Abmelden", fr: "Se déconnecter" })}</button>}
    </section>
  </AuthLayout>;
}
