"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound, LockKeyhole, Mail, UserRound } from "lucide-react";
import { api, ApiError, errorMessage } from "../api-client";
import { AuthAlert, AuthField, AuthHeading, CheckEmail, CodeInput, codeErrorText } from "./auth-ui";
import { translate, type Locale, type Translation } from "../i18n";

export type IdentityMode = "register" | "verify" | "recover" | "reset" | "invite";

type Step = "form" | "code" | "done";

function problem(locale: Locale, failure: unknown) {
  if (failure instanceof ApiError && failure.status === 422 && failure.details && typeof failure.details === "object") {
    const lines = Object.values(failure.details).flat().filter((value): value is string => typeof value === "string");
    if (failure.code && /CHALLENGE|TOKEN|LINK/.test(failure.code)) return codeErrorText(locale, failure.code, errorMessage(failure));
    return lines.length ? lines.join(" ") : errorMessage(failure);
  }
  if (failure instanceof ApiError) return codeErrorText(locale, failure.code, errorMessage(failure));
  return errorMessage(failure);
}

/** One identity flow per route: buyer sign-up, email verification, password recovery/reset and invitations. */
export function IdentityEntry({ locale, mode, completed }: {
  locale: Locale; mode: IdentityMode;
  /** Kept for embedded callers (account page); the flow now manages its own steps. */
  setMode?: (mode: IdentityMode) => void; completed?: (notice: string) => void;
}) {
  const t = (text: Translation) => translate(locale, text);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [existing, setExisting] = useState(false);
  const [step, setStep] = useState<Step>(mode === "verify" ? "code" : "form");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    // Email links carry their values in the fragment (#token=…&email=…), which never reaches a server.
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const fromLink = fragment.has("token") || fragment.has("email") || fragment.has("invitation");
    const linkedEmail = fragment.get("email") ?? query.get("email");
    if (linkedEmail) setEmail(linkedEmail);
    if (mode === "invite" || mode === "reset") {
      const incoming = fragment.get("token") ?? fragment.get("invitation") ?? query.get("token") ?? query.get("invitation");
      if (incoming) setToken(incoming);
      // Secrets never stay in the address bar or browser history.
      query.delete("token"); query.delete("invitation");
      window.history.replaceState(null, "", window.location.pathname + (query.size ? "?" + query : "") + (fromLink ? "" : window.location.hash));
    } else if (fromLink) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    setReady(true);
  }, [mode]);

  async function run(work: () => Promise<void>) {
    setError(""); setNotice(""); setPending(true);
    try { await api<void>("/auth/csrf"); await work(); }
    catch (failure) { setError(problem(locale, failure)); }
    finally { setPending(false); }
  }

  const resend = () => run(async () => {
    await api("/auth/otp/request", { method: "POST", body: { email } });
    setNotice(t({ nl: "Als dit adres een code mag ontvangen, is er een nieuwe onderweg.", en: "If this address can receive a code, a new one is on its way.", de: "Falls diese Adresse einen Code erhalten kann, ist ein neuer unterwegs.", fr: "Si cette adresse peut recevoir un code, un nouveau est en route." }));
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (mode === "register") await run(async () => {
      await api("/auth/register", { method: "POST", body: { name: form.get("name"), email, password: form.get("password"), role: "buyer" } });
      setStep("code"); setCode("");
    });
    else if (mode === "recover") await run(async () => {
      await api("/auth/recover", { method: "POST", body: { email } });
      setStep("code");
    });
    else if (mode === "reset") await run(async () => {
      await api("/auth/recover", { method: "POST", body: { email, token: String(form.get("token") ?? "").trim(), password: form.get("password") } });
      setStep("done");
    });
    else if (mode === "invite") await run(async () => {
      await api("/invitations/accept", { method: "POST", body: { token: String(form.get("token") ?? "").trim(), ...(existing ? {} : { name: form.get("name"), password: form.get("password") }) } });
      setStep("done");
    });
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.length !== 6) return;
    await run(async () => {
      await api("/auth/verify-contact", { method: "POST", body: { email, code } });
      setStep("done");
    });
  }

  const signInHref = `/${locale}/login${email ? "?email=" + encodeURIComponent(email) : ""}`;
  const emailField = <AuthField id="identity-email" label={t({ nl: "E-mailadres", en: "Email address", de: "E-Mail-Adresse", fr: "Adresse e-mail" })} icon={<Mail size={17} />}>
    <input id="identity-email" name="email" type="email" autoComplete="email" maxLength={255} value={email} onChange={event => setEmail(event.target.value)} required />
  </AuthField>;
  const passwordField = (label: Translation) => <AuthField id="identity-password" label={t(label)} icon={<LockKeyhole size={17} />}
    hint={t({ nl: "Minimaal 12 tekens. Een zin van een paar woorden werkt prima.", en: "At least 12 characters. A short sentence works well.", de: "Mindestens 12 Zeichen. Ein kurzer Satz funktioniert gut.", fr: "Au moins 12 caractères. Une courte phrase convient très bien." })}>
    <input id="identity-password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={1024} aria-describedby="identity-password-hint" required />
  </AuthField>;
  const nameField = <AuthField id="identity-name" label={t({ nl: "Volledige naam", en: "Full name", de: "Vollständiger Name", fr: "Nom complet" })} icon={<UserRound size={17} />}>
    <input id="identity-name" name="name" autoComplete="name" maxLength={255} required />
  </AuthField>;
  const status = <>{error && <AuthAlert>{error}</AuthAlert>}{notice && <AuthAlert tone="info">{notice}</AuthAlert>}</>;

  if (step === "done") {
    const done: Record<IdentityMode, [Translation, Translation]> = {
      register: [{ nl: "Je account is klaar.", en: "Your account is ready.", de: "Ihr Konto ist bereit.", fr: "Votre compte est prêt." }, { nl: "Je e-mailadres is bevestigd. Log in om je dashboard te openen.", en: "Your email address is confirmed. Sign in to open your dashboard.", de: "Ihre E-Mail-Adresse ist bestätigt. Melden Sie sich an, um Ihr Dashboard zu öffnen.", fr: "Votre adresse e-mail est confirmée. Connectez-vous pour ouvrir votre tableau de bord." }],
      verify: [{ nl: "E-mailadres bevestigd.", en: "Email address confirmed.", de: "E-Mail-Adresse bestätigt.", fr: "Adresse e-mail confirmée." }, { nl: "Bedankt. Je kunt nu inloggen.", en: "Thank you. You can now sign in.", de: "Vielen Dank. Sie können sich jetzt anmelden.", fr: "Merci. Vous pouvez maintenant vous connecter." }],
      recover: [{ nl: "Wachtwoord bijgewerkt.", en: "Password updated.", de: "Passwort aktualisiert.", fr: "Mot de passe mis à jour." }, { nl: "Log in met je nieuwe wachtwoord.", en: "Sign in with your new password.", de: "Melden Sie sich mit Ihrem neuen Passwort an.", fr: "Connectez-vous avec votre nouveau mot de passe." }],
      reset: [{ nl: "Wachtwoord bijgewerkt.", en: "Password updated.", de: "Passwort aktualisiert.", fr: "Mot de passe mis à jour." }, { nl: "Om veiligheidsredenen zijn al je sessies afgemeld. Log in met je nieuwe wachtwoord.", en: "For your security all sessions were signed out. Sign in with your new password.", de: "Aus Sicherheitsgründen wurden alle Sitzungen beendet. Melden Sie sich mit Ihrem neuen Passwort an.", fr: "Par sécurité, toutes vos sessions ont été fermées. Connectez-vous avec votre nouveau mot de passe." }],
      invite: [{ nl: "Uitnodiging geaccepteerd.", en: "Invitation accepted.", de: "Einladung angenommen.", fr: "Invitation acceptée." }, { nl: "Log in om je werkruimte te openen.", en: "Sign in to open your workspace.", de: "Melden Sie sich an, um Ihren Arbeitsbereich zu öffnen.", fr: "Connectez-vous pour ouvrir votre espace de travail." }],
    };
    return <div className="auth-success" role="status">
      <span className="auth-success-icon" aria-hidden="true"><CheckCircle2 size={30} /></span>
      <AuthHeading title={t(done[mode][0])}>{t(done[mode][1])}</AuthHeading>
      <Link className="auth-primary" href={signInHref}>{t({ nl: "Naar inloggen", en: "Go to sign in", de: "Zur Anmeldung", fr: "Aller à la connexion" })}</Link>
    </div>;
  }

  if (step === "code" && (mode === "register" || mode === "verify")) {
    const form = <form className="auth-form" onSubmit={verify} aria-busy={pending}>
      {mode === "verify" && emailField}
      <CodeInput id="identity-code" label={t({ nl: "Zescijferige code uit de e-mail", en: "Six-digit code from the email", de: "Sechsstelliger Code aus der E-Mail", fr: "Code à six chiffres de l’e-mail" })} value={code} onChange={setCode} disabled={pending} autoFocus={mode === "register"} />
      {status}
      <button className="auth-primary" type="submit" disabled={pending || !ready || code.length !== 6}>{pending ? t({ nl: "Controleren…", en: "Checking…", de: "Wird geprüft…", fr: "Vérification…" }) : t({ nl: "E-mailadres bevestigen", en: "Confirm email address", de: "E-Mail-Adresse bestätigen", fr: "Confirmer l’adresse e-mail" })}</button>
      <button type="button" className="auth-link-button" disabled={pending || !email} onClick={() => void resend()}>{t({ nl: "Geen code ontvangen? Stuur een nieuwe", en: "No code? Send a new one", de: "Kein Code? Neuen senden", fr: "Pas de code ? En renvoyer un" })}</button>
    </form>;
    return mode === "register" ? <CheckEmail locale={locale} email={email} onBack={() => setStep("form")}>{form}</CheckEmail> : <>
      <AuthHeading kicker={t({ nl: "Account", en: "Account", de: "Konto", fr: "Compte" })} title={t({ nl: "Bevestig je e-mailadres", en: "Confirm your email address", de: "Bestätigen Sie Ihre E-Mail-Adresse", fr: "Confirmez votre adresse e-mail" })}>
        {t({ nl: "Vul je e-mailadres en de zescijferige code uit onze e-mail in.", en: "Enter your email address and the six-digit code from our email.", de: "Geben Sie Ihre E-Mail-Adresse und den sechsstelligen Code aus unserer E-Mail ein.", fr: "Saisissez votre adresse e-mail et le code à six chiffres de notre e-mail." })}
      </AuthHeading>{form}</>;
  }

  if (step === "code" && mode === "recover") return <CheckEmail locale={locale} email={email} onBack={() => setStep("form")}>
    <p className="auth-lede">{t({ nl: "De e-mail bevat een herstelcode. Open de pagina hieronder, plak de code en kies een nieuw wachtwoord.", en: "The email contains a recovery code. Open the page below, paste the code and choose a new password.", de: "Die E-Mail enthält einen Wiederherstellungscode. Öffnen Sie die Seite unten, fügen Sie den Code ein und wählen Sie ein neues Passwort.", fr: "L’e-mail contient un code de récupération. Ouvrez la page ci-dessous, collez le code et choisissez un nouveau mot de passe." })}</p>
    <Link className="auth-primary" href={`/${locale}/reset-password?email=${encodeURIComponent(email)}`}>{t({ nl: "Nieuw wachtwoord instellen", en: "Set a new password", de: "Neues Passwort festlegen", fr: "Définir un nouveau mot de passe" })}</Link>
  </CheckEmail>;

  const heads: Record<Exclude<IdentityMode, "verify">, [Translation, Translation, Translation]> = {
    register: [{ nl: "Kopersaccount", en: "Buyer account", de: "Käuferkonto", fr: "Compte acheteur" }, { nl: "Maak je account aan", en: "Create your account", de: "Konto erstellen", fr: "Créez votre compte" }, { nl: "Bewaar jachten, plan bezichtigingen en volg je aankoop. Gratis en zonder verplichtingen.", en: "Save yachts, plan viewings and follow your purchase. Free and without obligation.", de: "Yachten speichern, Besichtigungen planen und Ihren Kauf verfolgen. Kostenlos und unverbindlich.", fr: "Enregistrez des yachts, planifiez des visites et suivez votre achat. Gratuit et sans engagement." }],
    recover: [{ nl: "Wachtwoord vergeten", en: "Forgot password", de: "Passwort vergessen", fr: "Mot de passe oublié" }, { nl: "Wachtwoord herstellen", en: "Recover your password", de: "Passwort wiederherstellen", fr: "Récupérer votre mot de passe" }, { nl: "Vul je e-mailadres in. Je ontvangt een herstelcode als er een account bij hoort.", en: "Enter your email address. You’ll receive a recovery code if an account exists.", de: "Geben Sie Ihre E-Mail-Adresse ein. Sie erhalten einen Wiederherstellungscode, falls ein Konto existiert.", fr: "Saisissez votre adresse e-mail. Vous recevrez un code de récupération si un compte existe." }],
    reset: [{ nl: "Nieuw wachtwoord", en: "New password", de: "Neues Passwort", fr: "Nouveau mot de passe" }, { nl: "Kies een nieuw wachtwoord", en: "Choose a new password", de: "Neues Passwort wählen", fr: "Choisissez un nouveau mot de passe" }, { nl: "Plak de herstelcode uit de e-mail en kies een nieuw wachtwoord.", en: "Paste the recovery code from the email and choose a new password.", de: "Fügen Sie den Wiederherstellungscode aus der E-Mail ein und wählen Sie ein neues Passwort.", fr: "Collez le code de récupération de l’e-mail et choisissez un nouveau mot de passe." }],
    invite: [{ nl: "Uitnodiging", en: "Invitation", de: "Einladung", fr: "Invitation" }, { nl: "Uitnodiging accepteren", en: "Accept your invitation", de: "Einladung annehmen", fr: "Accepter votre invitation" }, { nl: "Je bent uitgenodigd voor een Schepenkring-werkruimte. Maak je account af of koppel een bestaand account.", en: "You have been invited to a Schepenkring workspace. Complete your account or link an existing one.", de: "Sie wurden in einen Schepenkring-Arbeitsbereich eingeladen. Vervollständigen Sie Ihr Konto oder verknüpfen Sie ein bestehendes.", fr: "Vous avez été invité dans un espace Schepenkring. Complétez votre compte ou associez un compte existant." }],
  };
  const head = heads[mode as Exclude<IdentityMode, "verify">];
  const action: Record<Exclude<IdentityMode, "verify">, Translation> = {
    register: { nl: "Account aanmaken", en: "Create account", de: "Konto erstellen", fr: "Créer le compte" },
    recover: { nl: "Stuur herstelcode", en: "Send recovery code", de: "Code senden", fr: "Envoyer le code" },
    reset: { nl: "Wachtwoord opslaan", en: "Save password", de: "Passwort speichern", fr: "Enregistrer le mot de passe" },
    invite: { nl: "Uitnodiging accepteren", en: "Accept invitation", de: "Einladung annehmen", fr: "Accepter l’invitation" },
  };
  const tokenFromLink = mode === "invite" && token.length === 64;
  return <>
    <AuthHeading kicker={t(head[0])} title={t(head[1])}>{t(head[2])}</AuthHeading>
    <form className="auth-form" method="post" onSubmit={submit} aria-busy={pending}>
      {mode === "invite" && <>
        {tokenFromLink ? <AuthAlert tone="success">{t({ nl: "Je uitnodiging is herkend. Vul hieronder je gegevens in.", en: "Your invitation was recognised. Fill in your details below.", de: "Ihre Einladung wurde erkannt. Füllen Sie unten Ihre Angaben aus.", fr: "Votre invitation a été reconnue. Complétez vos informations ci-dessous." })}</AuthAlert> : null}
        <input type="hidden" name="token" value={tokenFromLink ? token : ""} disabled={!tokenFromLink} />
        {!tokenFromLink && <AuthField id="identity-token" label={t({ nl: "Uitnodigingscode", en: "Invitation code", de: "Einladungscode", fr: "Code d’invitation" })} icon={<KeyRound size={17} />} hint={t({ nl: "Staat in de uitnodigingsmail. Open liever direct de link uit die e-mail.", en: "It’s in the invitation email. Opening the link from that email is easiest.", de: "Steht in der Einladungs-E-Mail. Am einfachsten öffnen Sie den Link aus dieser E-Mail.", fr: "Il figure dans l’e-mail d’invitation. Le plus simple est d’ouvrir le lien de cet e-mail." })}>
          <input id="identity-token" name="token" type="password" autoComplete="off" value={token} onChange={event => setToken(event.target.value)} minLength={64} maxLength={64} required aria-describedby="identity-token-hint" />
        </AuthField>}
        <label className="auth-check"><input type="checkbox" checked={existing} onChange={event => setExisting(event.target.checked)} /> {t({ nl: "Ik heb al een Schepenkring-account", en: "I already have a Schepenkring account", de: "Ich habe bereits ein Schepenkring-Konto", fr: "J’ai déjà un compte Schepenkring" })}</label>
        {existing && <p className="auth-hint">{t({ nl: "Log eerst in met het uitgenodigde account in een ander tabblad en accepteer daarna hier.", en: "First sign in with the invited account in another tab, then accept here.", de: "Melden Sie sich zuerst in einem anderen Tab mit dem eingeladenen Konto an und nehmen Sie dann hier an.", fr: "Connectez-vous d’abord avec le compte invité dans un autre onglet, puis acceptez ici." })}</p>}
        {!existing && <>{nameField}{passwordField({ nl: "Kies een wachtwoord", en: "Choose a password", de: "Passwort wählen", fr: "Choisissez un mot de passe" })}</>}
      </>}
      {mode === "register" && <>{nameField}{emailField}{passwordField({ nl: "Wachtwoord", en: "Password", de: "Passwort", fr: "Mot de passe" })}</>}
      {mode === "recover" && emailField}
      {mode === "reset" && <>{emailField}
        <AuthField id="identity-token" label={t({ nl: "Herstelcode uit de e-mail", en: "Recovery code from the email", de: "Wiederherstellungscode aus der E-Mail", fr: "Code de récupération de l’e-mail" })} icon={<KeyRound size={17} />}>
          <input id="identity-token" name="token" type="password" autoComplete="off" value={token} onChange={event => setToken(event.target.value)} maxLength={128} required />
        </AuthField>
        {passwordField({ nl: "Nieuw wachtwoord", en: "New password", de: "Neues Passwort", fr: "Nouveau mot de passe" })}</>}
      {status}
      <button className="auth-primary" type="submit" disabled={pending || !ready}>{pending ? t({ nl: "Even geduld…", en: "Please wait…", de: "Bitte warten…", fr: "Veuillez patienter…" }) : t(action[mode as Exclude<IdentityMode, "verify">])}</button>
      {mode === "register" && <p className="auth-fineprint">{t({ nl: "Door je aan te melden ga je akkoord met de", en: "By signing up you agree to the", de: "Mit der Anmeldung stimmen Sie den", fr: "En vous inscrivant, vous acceptez les" })} <Link href={`/${locale}/legal/terms-of-service`}>{t({ nl: "algemene voorwaarden", en: "terms of service", de: "Nutzungsbedingungen zu", fr: "conditions générales" })}</Link>.</p>}
    </form>
    {!completed && <p className="auth-switch">{mode === "register" ? <>{t({ nl: "Al een account?", en: "Already have an account?", de: "Schon ein Konto?", fr: "Déjà un compte ?" })} <Link href={`/${locale}/login`}>{t({ nl: "Inloggen", en: "Sign in", de: "Anmelden", fr: "Se connecter" })}</Link> · <Link href={`/${locale}/signup/seller`}>{t({ nl: "Jacht verkopen?", en: "Selling a yacht?", de: "Yacht verkaufen?", fr: "Vendre un yacht ?" })}</Link></>
      : <Link href={`/${locale}/login`}>← {t({ nl: "Terug naar inloggen", en: "Back to sign in", de: "Zurück zur Anmeldung", fr: "Retour à la connexion" })}</Link>}</p>}
  </>;
}
