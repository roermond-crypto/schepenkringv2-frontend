"use client";
import { Select } from "./ui-select";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Hash, Mail } from "lucide-react";
import { api, ApiError, errorMessage } from "../api-client";
import { mfaHref, type MfaStatus } from "../authentication";
import { safeJourneyPath } from "../quick-start";
import { resumeKey } from "../seller-intake";
import { AuthAlert, AuthField, AuthHeading, AuthLayout, codeErrorText } from "./auth-ui";
import { isUiLocale, translate, type Locale, type Translation } from "../i18n";

/** Secure personal link (/m#token): seller continuation, buyer verification, offers and case replies. */
export function MagicLink() {
  const [locale, setLocale] = useState<Locale>("nl");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resend, setResend] = useState(false);
  const [resourceId, setResourceId] = useState("");
  const [ready, setReady] = useState(false);
  const lock = useRef(false);
  const captured = useRef(false);
  const t = (text: Translation) => translate(locale, text);
  useEffect(() => {
    if (captured.current) return; captured.current = true;
    const params = new URLSearchParams(window.location.search);
    const lang = params.get("locale");
    if (isUiLocale(lang)) setLocale(lang);
    const raw = window.location.hash.slice(1);
    setToken(/^[a-f0-9]{64}$/.test(raw) ? raw : "");
    const resource = params.get("resource_id") ?? "";
    if (/^[A-Za-z0-9]{1,64}$/.test(resource)) { setResourceId(resource); setResend(true); }
    // The token never stays in the address bar or history.
    window.history.replaceState(null, "", "/m" + (isUiLocale(lang) ? "?locale=" + lang : ""));
    setReady(true);
  }, []);
  async function redeem() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const { data } = await api<{ redirect_path: string; resource_access: { type: string; id: string; resume_token: string } | null }>("/auth/magic-link/redeem", { method: "POST", body: { token } });
      const path = safeJourneyPath(data.redirect_path);
      if (!path) throw new Error(t({ nl: "De bestemming van deze link wordt niet ondersteund. Open je dashboard.", en: "This link’s destination is not supported. Open your dashboard.", de: "Das Ziel dieses Links wird nicht unterstützt. Öffnen Sie Ihr Dashboard.", fr: "La destination de ce lien n’est pas prise en charge. Ouvrez votre tableau de bord." }));
      if (data.resource_access?.type === "seller_intake") sessionStorage.setItem(resumeKey, JSON.stringify({ id: data.resource_access.id, token: data.resource_access.resume_token }));
      setToken("");
      const assurance = await api<MfaStatus>("/auth/mfa").catch(() => null);
      window.location.replace(assurance?.data.state === "authentication_complete" ? path : mfaHref(path));
    } catch (failure) {
      setError(failure instanceof ApiError ? codeErrorText(locale, failure.code, errorMessage(failure)) : failure instanceof Error ? failure.message : errorMessage(failure));
      setToken(""); setResend(true);
    }
    finally { lock.current = false; setBusy(false); }
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (lock.current) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    lock.current = true; setBusy(true); setError("");
    try {
      await api("/auth/magic-link/resend", { method: "POST", body });
      setNotice(t({ nl: "Als deze gegevens bij een eerdere link horen, ontvang je een nieuwe e-mail. Je opgeslagen gegevens blijven bewaard.", en: "If these details match an earlier link, you’ll receive a new email. Your saved details are kept.", de: "Wenn diese Angaben zu einem früheren Link passen, erhalten Sie eine neue E-Mail. Ihre gespeicherten Angaben bleiben erhalten.", fr: "Si ces informations correspondent à un lien précédent, vous recevrez un nouvel e-mail. Vos données enregistrées sont conservées." }));
    }
    catch (failure) { setError(errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <AuthLayout locale={locale} visual="account">
    <AuthHeading kicker={t({ nl: "Persoonlijke link", en: "Personal link", de: "Persönlicher Link", fr: "Lien personnel" })} title={token ? t({ nl: "Ga verder met je aanvraag", en: "Continue where you left off", de: "Machen Sie weiter", fr: "Reprenez là où vous en étiez" }) : t({ nl: "Nieuwe link aanvragen", en: "Request a new link", de: "Neuen Link anfordern", fr: "Demander un nouveau lien" })}>
      {token ? t({ nl: "Tik op Doorgaan om je e-mailadres te bevestigen en je opgeslagen gegevens te openen. Elke link werkt één keer.", en: "Tap Continue to confirm your email and open your saved details. Each link works once.", de: "Tippen Sie auf Weiter, um Ihre E-Mail zu bestätigen und Ihre gespeicherten Angaben zu öffnen. Jeder Link funktioniert einmal.", fr: "Appuyez sur Continuer pour confirmer votre e-mail et ouvrir vos informations. Chaque lien ne fonctionne qu’une fois." })
        : t({ nl: "Je link is verlopen of al gebruikt? Vraag hier een nieuwe aan. Het nummer staat in je bevestigingsmail.", en: "Link expired or already used? Request a new one here. The reference is in your confirmation email.", de: "Link abgelaufen oder bereits verwendet? Fordern Sie hier einen neuen an. Die Nummer steht in Ihrer Bestätigungs-E-Mail.", fr: "Lien expiré ou déjà utilisé ? Demandez-en un nouveau ici. La référence figure dans votre e-mail de confirmation." })}
    </AuthHeading>
    {error && <AuthAlert>{error}</AuthAlert>}
    {notice && <AuthAlert tone="success">{notice}</AuthAlert>}
    {token && <button className="auth-primary" disabled={busy || !ready} onClick={() => void redeem()}>{busy ? t({ nl: "Bezig…", en: "Working…", de: "Bitte warten…", fr: "Veuillez patienter…" }) : t({ nl: "Doorgaan", en: "Continue", de: "Weiter", fr: "Continuer" })}</button>}
    {!token && !resend && <button className="auth-secondary" onClick={() => setResend(true)}>{t({ nl: "Nieuwe link aanvragen", en: "Request a new link", de: "Neuen Link anfordern", fr: "Demander un nouveau lien" })}</button>}
    {resend && <form className="auth-form" onSubmit={send} style={{ marginTop: 18 }}>
      <AuthField id="magic-email" label={t({ nl: "E-mailadres", en: "Email address", de: "E-Mail-Adresse", fr: "Adresse e-mail" })} icon={<Mail size={17} />}><input id="magic-email" name="email" type="email" required maxLength={254} autoComplete="email" /></AuthField>
      <div className="auth-field"><div className="auth-label-row"><label htmlFor="magic-purpose">{t({ nl: "Waarvoor is de link?", en: "What is the link for?", de: "Wofür ist der Link?", fr: "À quoi sert le lien ?" })}</label></div>
        <div className="auth-control"><Select id="magic-purpose" name="purpose" className="auth-select">
          <option value="intake_completion">{t({ nl: "Verkoopaanmelding", en: "Yacht sale registration", de: "Verkaufsanmeldung", fr: "Inscription de vente" })}</option>
          <option value="buyer_verification">{t({ nl: "Vraag of bezichtiging", en: "Question or viewing", de: "Frage oder Besichtigung", fr: "Question ou visite" })}</option>
          <option value="offer_confirmation">{t({ nl: "Bod", en: "Offer", de: "Angebot", fr: "Offre" })}</option>
          <option value="case_reply">{t({ nl: "Dossierbericht", en: "Case message", de: "Dossiernachricht", fr: "Message de dossier" })}</option>
        </Select></div></div>
      <AuthField id="magic-resource" label={t({ nl: "Aanmeld- of dossiernummer", en: "Registration or case reference", de: "Anmelde- oder Dossiernummer", fr: "Référence d’inscription ou de dossier" })} icon={<Hash size={17} />}><input id="magic-resource" name="resource_id" value={resourceId} onChange={event => setResourceId(event.target.value)} pattern="[A-Za-z0-9]+" maxLength={64} required /></AuthField>
      <button className="auth-primary" disabled={busy}>{t({ nl: "Stuur een nieuwe link", en: "Send a new link", de: "Neuen Link senden", fr: "Envoyer un nouveau lien" })}</button>
    </form>}
    <p className="auth-switch"><Link href={`/${locale}/dashboard`}>{t({ nl: "Mijn dashboard openen", en: "Open my dashboard", de: "Mein Dashboard öffnen", fr: "Ouvrir mon tableau de bord" })}</Link></p>
  </AuthLayout>;
}
