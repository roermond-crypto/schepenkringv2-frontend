"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Copy, Fingerprint, KeyRound, LifeBuoy, LogOut, ShieldCheck, Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { api, ApiError, errorMessage } from "../api-client";
import { safeAuthReturn, type MfaStatus } from "../authentication";
import { AuthAlert, AuthField, AuthHeading, AuthLayout, CodeInput } from "./auth-ui";
import { isUiLocale, translate, type Locale, type Translation } from "../i18n";
import { clearOfflineStore } from "../offline-store";
import { passkeyProblem, passkeysSupported, registerPasskey, verifyWithPasskey } from "../passkeys";
import { PasskeyManager } from "./passkey-manager";
import { pwaBrandName } from "../navigation-brand";

type Method = "totp" | "recovery";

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
  const [enrollMethod, setEnrollMethod] = useState<"passkey" | "totp">();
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
    QRCode.toDataURL(enrollment.otpauth_uri, { margin: 1, width: 200, color: { dark: "#0c2a47", light: "#ffffff" } }).then(setQr).catch(() => setQr(""));
  }, [enrollment]);

  async function guarded(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try { await work(); }
    catch (failure) { setError(failure instanceof ApiError && policyProblem(failure.code) ? policyProblem(failure.code) : failure instanceof ApiError && /MFA_INVALID|INVALID/.test(failure.code) ? t({ nl: "Deze code klopt niet of is verlopen. Gebruik de nieuwste code uit je app.", en: "This code is incorrect or expired. Use the latest code from your app.", de: "Dieser Code ist falsch oder abgelaufen. Verwenden Sie den neuesten Code aus Ihrer App.", fr: "Ce code est incorrect ou expiré. Utilisez le dernier code de votre application." }) : errorMessage(failure)); }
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

  /** Native WebAuthn: the browser offers this device's passkeys and "use a phone or tablet" (cross-device QR). */
  const passkey = () => void guarded(async () => {
    try { await verifyWithPasskey(); }
    catch (failure) { setError(passkeyProblem(locale, failure, errorMessage)); return; }
    await finish();
  });

  /** Passkey-first enrolment: registering the first passkey (password step-up) verifies this session on the server. */
  const enrolPasskey = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void guarded(async () => {
      try { await registerPasskey(String(form.get("password") ?? ""), String(form.get("name") ?? "").trim()); }
      catch (failure) { setError(passkeyProblem(locale, failure, errorMessage)); return; }
      await finish();
    });
  };

  const signOut = () => void guarded(async () => { try { await api<void>("/auth/logout", { method: "POST" }); } catch (failure) { if (!(failure instanceof ApiError && failure.status === 401)) throw failure; } clearOfflineStore(); window.location.replace(`/${locale}/login`); });

  /** Staff factor policy answers from the server, with the next step the user should take. */
  function policyProblem(code: string) {
    if (code === "PASSWORD_SIGN_IN_REQUIRED") return t({ nl: "Medewerkers moeten met hun wachtwoord inloggen voordat de tweede stap kan. Je bent nu ingelogd via een e-maillink of -code: log uit en log opnieuw in met je wachtwoord.", en: "Staff must sign in with their password before the second step. You signed in with an email link or code: sign out and sign in again with your password.", de: "Mitarbeitende müssen sich vor dem zweiten Schritt mit ihrem Passwort anmelden. Sie haben sich per E-Mail-Link oder -Code angemeldet: Melden Sie sich ab und mit Ihrem Passwort erneut an.", fr: "Le personnel doit se connecter avec son mot de passe avant la seconde étape. Vous êtes connecté via un lien ou un code reçu par e-mail : déconnectez-vous et reconnectez-vous avec votre mot de passe." });
    if (code === "MFA_METHOD_NOT_PERMITTED") return t({ nl: "Je rol vereist een passkey als tweede stap; een code uit de authenticator-app of een herstelcode is niet genoeg. Bevestig met je passkey, of voeg er een toe via Accountbeveiliging.", en: "Your role requires a passkey as second step; an authenticator code or recovery code is not enough. Confirm with your passkey, or add one in Account security.", de: "Ihre Rolle erfordert einen Passkey als zweiten Schritt; ein Authenticator- oder Wiederherstellungscode reicht nicht aus. Bestätigen Sie mit Ihrem Passkey oder fügen Sie in der Kontosicherheit einen hinzu.", fr: "Votre rôle exige une passkey comme seconde étape ; un code d’application ou de récupération ne suffit pas. Confirmez avec votre passkey ou ajoutez-en une dans la sécurité du compte." });
    return "";
  }
  const passkeyOnly = !!status?.permitted_methods && !status.permitted_methods.includes("totp");
  const policyNotice = status?.password_sign_in_required ? <>
    <AuthAlert tone="info">{policyProblem("PASSWORD_SIGN_IN_REQUIRED")}</AuthAlert>
    <button type="button" className="auth-primary" disabled={busy} onClick={signOut}>{t({ nl: "Uitloggen en inloggen met wachtwoord", en: "Sign out and sign in with password", de: "Abmelden und mit Passwort anmelden", fr: "Se déconnecter et se connecter avec le mot de passe" })}</button>
  </> : passkeyOnly && status?.state !== "authentication_complete" ? <AuthAlert tone="info">{policyProblem("MFA_METHOD_NOT_PERMITTED")}</AuthAlert> : null;

  const needsEnrollment = status?.state === "enrollment_required";
  const canRecover = !!status?.methods.includes("recovery_code");
  const showVerify = status?.enrolled && status.methods.some(item => ["totp", "recovery_code"].includes(item)) && (!settings || !status.fresh_verified);
  const hasTotp = !!status?.methods.includes("totp");
  const hasPasskey = !!status?.methods.includes("passkey");
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(passkeysSupported()), []);
  const passkeyReady = !!status?.passkeys_available && supported;
  // First-factor enrolment follows the server's policy order (e.g. passkey first, authenticator app as alternative).
  const enrollmentMethods: ("passkey" | "totp")[] = status?.enrollment_methods?.length ? status.enrollment_methods : ["totp"];
  const passkeyEnrollment = enrollmentMethods.includes("passkey") && passkeyReady;
  const totpEnrollment = enrollmentMethods.includes("totp");
  const enrollWith = enrollMethod ?? enrollmentMethods.find(item => item === "totp" || (item === "passkey" && passkeyEnrollment)) ?? enrollmentMethods[0];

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
    <AuthHeading kicker={t({ nl: "Accountbeveiliging", en: "Account security", de: "Kontosicherheit", fr: "Sécurité du compte" })} title="Passkeys" />
    <PasskeyManager locale={locale} onChanged={() => setAttempt(value => value + 1)} />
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
  else if (needsEnrollment && !enrolling && !enrollment && enrollWith === "passkey") body = <>
    <AuthHeading kicker={t({ nl: "Account beveiligen", en: "Secure your account", de: "Konto absichern", fr: "Sécuriser votre compte" })} title={t({ nl: "Maak een passkey aan", en: "Create a passkey", de: "Passkey erstellen", fr: "Créez une passkey" })}>
      {t({ nl: "Voor je rol is een tweede stap verplicht. Met een passkey bevestig je voortaan met de vingerafdruk, het gezicht of de pincode van je telefoon of computer.", en: "Your role requires a second step. With a passkey you confirm it’s you with the fingerprint, face or PIN of your phone or computer.", de: "Ihre Rolle erfordert einen zweiten Schritt. Mit einem Passkey bestätigen Sie sich künftig per Fingerabdruck, Gesicht oder PIN Ihres Telefons oder Computers.", fr: "Votre rôle exige une seconde étape. Avec une passkey, vous confirmez votre identité avec l’empreinte, le visage ou le code PIN de votre téléphone ou ordinateur." })}
    </AuthHeading>
    {passkeyEnrollment ? <form className="auth-form" onSubmit={enrolPasskey} aria-busy={busy}>
      <AuthField id="enrol-passkey-name" label={t({ nl: "Naam van de passkey (optioneel)", en: "Passkey name (optional)", de: "Name des Passkeys (optional)", fr: "Nom de la passkey (facultatif)" })} icon={<Fingerprint size={17} />}>
        <input id="enrol-passkey-name" name="name" maxLength={80} autoComplete="off" placeholder={t({ nl: "Mijn telefoon", en: "My phone", de: "Mein Telefon", fr: "Mon téléphone" })} />
      </AuthField>
      <AuthField id="enrol-passkey-password" label={t({ nl: "Huidig wachtwoord", en: "Current password", de: "Aktuelles Passwort", fr: "Mot de passe actuel" })} icon={<KeyRound size={17} />}
        hint={t({ nl: "Je browser vraagt daarna waar je de passkey bewaart: op dit apparaat, of op je telefoon via een QR-code.", en: "Your browser then asks where to save the passkey: on this device, or on your phone via a QR code.", de: "Ihr Browser fragt danach, wo der Passkey gespeichert wird: auf diesem Gerät oder per QR-Code auf Ihrem Telefon.", fr: "Votre navigateur demande ensuite où enregistrer la passkey : sur cet appareil ou sur votre téléphone via un QR code." })}>
        <input id="enrol-passkey-password" name="password" type="password" autoComplete="current-password" required maxLength={1024} />
      </AuthField>
      {error && <AuthAlert>{error}</AuthAlert>}
      <button className="auth-primary" type="submit" disabled={busy}>{busy ? t({ nl: "Wachten op je apparaat…", en: "Waiting for your device…", de: "Warten auf Ihr Gerät…", fr: "En attente de votre appareil…" }) : t({ nl: "Passkey aanmaken", en: "Create passkey", de: "Passkey erstellen", fr: "Créer la passkey" })}</button>
    </form> : <AuthAlert tone="info">{t({ nl: `Deze browser of dit adres ondersteunt geen passkeys. Open ${pwaBrandName} via de beveiligde (https) website in een actuele browser.`, en: `This browser or address does not support passkeys. Open ${pwaBrandName} over the secure (https) website in an up-to-date browser.`, de: `Dieser Browser oder diese Adresse unterstützt keine Passkeys. Öffnen Sie ${pwaBrandName} über die sichere (https-)Website in einem aktuellen Browser.`, fr: `Ce navigateur ou cette adresse ne prend pas en charge les passkeys. Ouvrez ${pwaBrandName} via le site sécurisé (https) dans un navigateur à jour.` })}</AuthAlert>}
    {totpEnrollment && <button type="button" className="auth-secondary" disabled={busy} onClick={() => { setEnrollMethod("totp"); setError(""); }}><Smartphone size={16} aria-hidden="true" />{t({ nl: "Liever een authenticator-app gebruiken", en: "Use an authenticator app instead", de: "Stattdessen eine Authenticator-App verwenden", fr: "Utiliser plutôt une application d’authentification" })}</button>}
  </>;
  else if ((needsEnrollment || enrolling) && !enrollment) body = <>
    <AuthHeading kicker={t({ nl: "Stap 1 van 2", en: "Step 1 of 2", de: "Schritt 1 von 2", fr: "Étape 1 sur 2" })} title={t({ nl: "Koppel je telefoon", en: "Connect your phone", de: "Telefon verbinden", fr: "Associez votre téléphone" })}>
      {needsEnrollment ? t({ nl: "Voor je rol is een tweede stap verplicht.", en: "Your role requires a second step.", de: "Ihre Rolle erfordert einen zweiten Schritt.", fr: "Votre rôle exige une seconde étape." }) : t({ nl: "Een tweede stap maakt je account extra veilig.", en: "A second step makes your account extra secure.", de: "Ein zweiter Schritt macht Ihr Konto noch sicherer.", fr: "Une seconde étape renforce la sécurité de votre compte." })}{" "}{t({ nl: "Bevestig eerst je wachtwoord; daarna scan je een QR-code met een authenticator-app (bijvoorbeeld Google Authenticator, Microsoft Authenticator of 1Password).", en: "Confirm your password first; then scan a QR code with an authenticator app (for example Google Authenticator, Microsoft Authenticator or 1Password).", de: "Bestätigen Sie zuerst Ihr Passwort; danach scannen Sie einen QR-Code mit einer Authenticator-App (z. B. Google Authenticator, Microsoft Authenticator oder 1Password).", fr: "Confirmez d’abord votre mot de passe, puis scannez un QR code avec une application d’authentification (par ex. Google Authenticator, Microsoft Authenticator ou 1Password)." })}
    </AuthHeading>
    <form className="auth-form" onSubmit={setup} aria-busy={busy}>
      <AuthField id="mfa-password" label={t({ nl: "Huidig wachtwoord", en: "Current password", de: "Aktuelles Passwort", fr: "Mot de passe actuel" })} icon={<KeyRound size={17} />}>
        <input id="mfa-password" name="password" type="password" autoComplete="current-password" required maxLength={1024} />
      </AuthField>
      {error && <AuthAlert>{error}</AuthAlert>}
      <button className="auth-primary" type="submit" disabled={busy}>{t({ nl: "Doorgaan", en: "Continue", de: "Weiter", fr: "Continuer" })}</button>
    </form>
    {needsEnrollment && !enrolling && passkeyEnrollment && <button type="button" className="auth-secondary" disabled={busy} onClick={() => { setEnrollMethod("passkey"); setError(""); }}><Fingerprint size={16} aria-hidden="true" />{t({ nl: "Liever een passkey gebruiken", en: "Use a passkey instead", de: "Stattdessen einen Passkey verwenden", fr: "Utiliser plutôt une passkey" })}</button>}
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
      <li><span className="auth-factor-icon" aria-hidden="true"><Smartphone size={18} /></span><span><strong>{t({ nl: "Authenticator-app", en: "Authenticator app", de: "Authenticator-App", fr: "Application d’authentification" })}</strong><small>{hasTotp ? t({ nl: "Gekoppeld", en: "Connected", de: "Verbunden", fr: "Associée" }) : status.required ? t({ nl: "Verplicht voor je rol — nog niet gekoppeld", en: "Required for your role — not connected yet", de: "Für Ihre Rolle erforderlich — noch nicht verbunden", fr: "Obligatoire pour votre rôle — pas encore associée" }) : t({ nl: "Optioneel — nog niet gekoppeld", en: "Optional — not connected", de: "Optional — nicht verbunden", fr: "Facultatif — non associée" })}</small></span>
        <span className={`auth-pill ${hasTotp ? "auth-pill-ok" : ""}`}>{hasTotp ? t({ nl: "Actief", en: "Active", de: "Aktiv", fr: "Active" }) : t({ nl: "Uit", en: "Off", de: "Aus", fr: "Désactivée" })}</span></li>
      <li><span className="auth-factor-icon" aria-hidden="true"><Fingerprint size={18} /></span><span><strong>Passkeys</strong><small>{hasPasskey ? `${status.passkey_count ?? 1} ${t({ nl: "actief", en: "active", de: "aktiv", fr: "active" })}` : t({ nl: "Nog geen passkey", en: "No passkey yet", de: "Noch kein Passkey", fr: "Pas encore de passkey" })}</small></span><span className={`auth-pill ${hasPasskey ? "auth-pill-ok" : ""}`}>{hasPasskey ? t({ nl: "Actief", en: "Active", de: "Aktiv", fr: "Active" }) : t({ nl: "Uit", en: "Off", de: "Aus", fr: "Désactivée" })}</span></li>
    </ul>
    {notice && <AuthAlert tone="success">{notice}</AuthAlert>}
    {showVerify && <>{codeForm(false)}</>}
    {!hasTotp && !needsEnrollment && <button className="auth-secondary" onClick={() => setEnrolling(true)}>{t({ nl: "Authenticator-app koppelen", en: "Connect an authenticator app", de: "Authenticator-App verbinden", fr: "Associer une application" })}</button>}
    {hasTotp && status.fresh_verified && <button className="auth-secondary" onClick={() => setEnrolling(true)}>{t({ nl: "Authenticator vervangen", en: "Replace authenticator", de: "Authenticator ersetzen", fr: "Remplacer l’application" })}</button>}
    {error && !showVerify && <AuthAlert>{error}</AuthAlert>}
    <PasskeyManager locale={locale} onChanged={() => setAttempt(value => value + 1)} />
    <Link className="auth-switch" href={`/${locale}/dashboard`}>← {t({ nl: "Terug naar dashboard", en: "Back to dashboard", de: "Zurück zum Dashboard", fr: "Retour au tableau de bord" })}</Link>
  </>;
  else body = <>
    <AuthHeading kicker={t({ nl: "Tweestapsverificatie", en: "Two-step verification", de: "Zwei-Faktor-Bestätigung", fr: "Vérification en deux étapes" })} title={t({ nl: "Bevestig je identiteit", en: "Confirm your identity", de: "Bestätigen Sie Ihre Identität", fr: "Confirmez votre identité" })}>
      {t({ nl: "Gebruik je geregistreerde telefoon of een andere goedgekeurde methode.", en: "Use your registered phone or another approved method.", de: "Verwenden Sie Ihr registriertes Telefon oder eine andere freigegebene Methode.", fr: "Utilisez votre téléphone enregistré ou une autre méthode approuvée." })}
    </AuthHeading>
    {passkeyReady && <><button type="button" className="auth-passkey" data-testid="mfa-passkey" disabled={busy} onClick={passkey}><Fingerprint size={20} aria-hidden="true" /><span><strong>{t({ nl: "Inloggen met een passkey", en: "Sign in with a passkey", de: "Mit einem Passkey anmelden", fr: "Se connecter avec une passkey" })}</strong><small>{t({ nl: "Vingerafdruk, gezicht of pincode — op deze computer of via QR met je telefoon", en: "Fingerprint, face or PIN — also via QR with your phone", de: "Fingerabdruck, Gesicht oder PIN — auch per QR mit Ihrem Telefon", fr: "Empreinte, visage ou code PIN — aussi via QR avec votre téléphone" })}</small></span></button>
      {error && !showVerify && <AuthAlert>{error}</AuthAlert>}
      {showVerify && <div className="auth-divider"><span>{t({ nl: "of", en: "or", de: "oder", fr: "ou" })}</span></div>}</>}
    {showVerify ? codeForm(false) : status.state !== "authentication_complete" && !(passkeyReady && hasPasskey) && <AuthAlert>{t({ nl: "Er is geen ondersteunde verificatiemethode beschikbaar. Neem contact op met je beheerder voor veilig herstel.", en: "No supported verification method is available. Contact your administrator for secure recovery.", de: "Keine unterstützte Bestätigungsmethode verfügbar. Wenden Sie sich für eine sichere Wiederherstellung an Ihren Administrator.", fr: "Aucune méthode de vérification prise en charge n’est disponible. Contactez votre administrateur." })}</AuthAlert>}
    <p className="auth-hint auth-help"><ShieldCheck size={15} aria-hidden="true" />{t({ nl: "Je hoeft dit maar één keer per sessie te doen.", en: "You only need to do this once per session.", de: "Das ist nur einmal pro Sitzung nötig.", fr: "Une seule fois par session suffit." })}</p>
  </>;

  return <AuthLayout locale={locale} visual="security">
    <section className="auth-security" aria-labelledby="auth-title">
      {!passkeys && policyNotice}
      {body}
      {status && !passkeys && <button type="button" className="auth-link-button auth-signout" disabled={busy} onClick={signOut}><LogOut size={15} aria-hidden="true" />{t({ nl: "Afmelden", en: "Sign out", de: "Abmelden", fr: "Se déconnecter" })}</button>}
    </section>
  </AuthLayout>;
}
