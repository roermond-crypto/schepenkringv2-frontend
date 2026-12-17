"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Fingerprint, KeyRound, Mail, Pencil, Trash2 } from "lucide-react";
import { errorMessage } from "../api-client";
import { listPasskeys, passkeyProblem, passkeysSupported, registerPasskey, removePasskey, renamePasskey, requestStepUpCode, type Passkey, type StepUp } from "../passkeys";
import { translate, type Locale, type Translation } from "../i18n";
import { AuthAlert } from "./auth-ui";
import { pwaBrandName } from "../navigation-brand";

/** Account security: list, add (navigator.credentials.create), rename and remove native passkeys. Changes are confirmed with
 * the current password or, for accounts without a known password, an 8-digit code e-mailed on request. */
export function PasskeyManager({ locale, onChanged }: { locale: Locale; onChanged?: () => void }) {
  const t = (text: Translation) => translate(locale, text);
  const [items, setItems] = useState<Passkey[]>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string>();
  const [renaming, setRenaming] = useState<string>();
  const [byEmail, setByEmail] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [supported, setSupported] = useState(true);
  const lock = useRef(false);
  const fmt = (value: string | null) => value ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";

  const load = () => listPasskeys().then(setItems).catch(failure => setError(errorMessage(failure)));
  useEffect(() => { setSupported(passkeysSupported()); void load(); }, []);

  async function guarded(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try { await work(); } catch (failure) { setError(passkeyProblem(locale, failure, errorMessage)); }
    finally { lock.current = false; setBusy(false); }
  }

  const proof = (form: FormData): StepUp => byEmail ? { email_code: String(form.get("email_code") ?? "").replace(/\D/g, "") } : { password: String(form.get("password") ?? "") };
  const sendCode = () => void guarded(async () => {
    await requestStepUpCode();
    setCodeSent(true); setNotice(t({ nl: "We hebben een code van 8 cijfers naar je e-mailadres gestuurd. De code is 5 minuten geldig.", en: "We sent an 8-digit code to your email address. The code is valid for 5 minutes.", de: "Wir haben einen 8-stelligen Code an Ihre E-Mail-Adresse gesendet. Der Code ist 5 Minuten gültig.", fr: "Nous avons envoyé un code à 8 chiffres à votre adresse e-mail. Le code est valable 5 minutes." }));
  });
  const stepUpFields = (id: string) => byEmail ? <>
    <label htmlFor={`${id}-code`}><Mail size={14} aria-hidden="true" /> {t({ nl: "Code uit de e-mail", en: "Code from the email", de: "Code aus der E-Mail", fr: "Code reçu par e-mail" })}</label>
    <input id={`${id}-code`} name="email_code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" maxLength={8} required />
    <button type="button" className="auth-link-button" disabled={busy} onClick={sendCode}>{codeSent ? t({ nl: "Nieuwe code sturen", en: "Send a new code", de: "Neuen Code senden", fr: "Envoyer un nouveau code" }) : t({ nl: "Stuur mij een code per e-mail", en: "Email me a code", de: "Code per E-Mail senden", fr: "M’envoyer un code par e-mail" })}</button>
    <button type="button" className="auth-link-button" disabled={busy} onClick={() => setByEmail(false)}>{t({ nl: "Toch met wachtwoord bevestigen", en: "Confirm with password instead", de: "Doch mit Passwort bestätigen", fr: "Confirmer plutôt avec le mot de passe" })}</button>
  </> : <>
    <label htmlFor={`${id}-password`}><KeyRound size={14} aria-hidden="true" /> {t({ nl: "Huidig wachtwoord", en: "Current password", de: "Aktuelles Passwort", fr: "Mot de passe actuel" })}</label>
    <input id={`${id}-password`} name="password" type="password" autoComplete="current-password" required maxLength={1024} />
    <button type="button" className="auth-link-button" disabled={busy} onClick={() => { setByEmail(true); setError(""); }}>{t({ nl: "Geen wachtwoord? Bevestig met een code per e-mail", en: "No password? Confirm with an emailed code", de: "Kein Passwort? Mit einem Code per E-Mail bestätigen", fr: "Pas de mot de passe ? Confirmez avec un code par e-mail" })}</button>
  </>;

  const rename = (event: FormEvent<HTMLFormElement>, id: string) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (!name) return;
    void guarded(async () => {
      await renamePasskey(id, name);
      setRenaming(undefined); setNotice(t({ nl: "Naam van de passkey gewijzigd.", en: "Passkey renamed.", de: "Passkey umbenannt.", fr: "Passkey renommée." }));
      await load(); onChanged?.();
    });
  };

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void guarded(async () => {
      await registerPasskey(proof(form), String(form.get("name") ?? "").trim());
      setAdding(false); setNotice(t({ nl: "Passkey toegevoegd. Je kunt hem nu gebruiken bij het inloggen.", en: "Passkey added. You can now use it when signing in.", de: "Passkey hinzugefügt. Sie können ihn jetzt bei der Anmeldung verwenden.", fr: "Passkey ajoutée. Vous pouvez désormais l’utiliser pour vous connecter." }));
      await load(); onChanged?.();
    });
  };

  const remove = (event: FormEvent<HTMLFormElement>, id: string) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void guarded(async () => {
      await removePasskey(id, proof(form));
      setRemoving(undefined); setNotice(t({ nl: "Passkey verwijderd.", en: "Passkey removed.", de: "Passkey entfernt.", fr: "Passkey supprimée." }));
      await load(); onChanged?.();
    });
  };

  return <section className="auth-passkeys" aria-labelledby="passkeys-title">
    <h2 id="passkeys-title"><Fingerprint size={18} aria-hidden="true" /> Passkeys</h2>
    <p className="auth-hint">{t({ nl: "Log in met de vingerafdruk, het gezicht of de pincode van je telefoon of computer. Een passkey werkt naast je authenticator-app en herstelcodes.", en: "Sign in with the fingerprint, face or PIN of your phone or computer. A passkey works alongside your authenticator app and recovery codes.", de: "Melden Sie sich mit Fingerabdruck, Gesicht oder PIN Ihres Telefons oder Computers an. Ein Passkey funktioniert zusätzlich zu Authenticator-App und Wiederherstellungscodes.", fr: "Connectez-vous avec l’empreinte, le visage ou le code PIN de votre téléphone ou ordinateur. Une passkey s’ajoute à votre application et à vos codes de récupération." })}</p>
    {items && items.length === 0 && <p className="auth-hint" data-testid="passkeys-empty">{t({ nl: "Je hebt nog geen passkey.", en: "You have no passkey yet.", de: "Sie haben noch keinen Passkey.", fr: "Vous n’avez pas encore de passkey." })}</p>}
    {items && items.length > 0 && <ul className="auth-factors" data-testid="passkeys-list">{items.map(item => <li key={item.id}>
      <span className="auth-factor-icon" aria-hidden="true"><Fingerprint size={18} /></span>
      <span><strong>{item.name}</strong><small>{t({ nl: "Toegevoegd", en: "Added", de: "Hinzugefügt", fr: "Ajoutée" })} {fmt(item.created_at)} · {t({ nl: "Laatst gebruikt", en: "Last used", de: "Zuletzt verwendet", fr: "Dernière utilisation" })} {fmt(item.last_used_at)}</small></span>
      <button type="button" className="auth-inline-link" disabled={busy} onClick={() => { setRenaming(renaming === item.id ? undefined : item.id); setRemoving(undefined); setError(""); }}><Pencil size={14} aria-hidden="true" /> {t({ nl: "Naam wijzigen", en: "Rename", de: "Umbenennen", fr: "Renommer" })}</button>
      <button type="button" className="auth-inline-link" disabled={busy} onClick={() => { setRemoving(removing === item.id ? undefined : item.id); setRenaming(undefined); setError(""); }}><Trash2 size={14} aria-hidden="true" /> {t({ nl: "Verwijderen", en: "Remove", de: "Entfernen", fr: "Supprimer" })}</button>
      {renaming === item.id && <form className="auth-form" style={{ gridColumn: "1 / -1" }} onSubmit={event => rename(event, item.id)}>
        <label htmlFor={`passkey-rename-${item.id}`}>{t({ nl: "Nieuwe naam", en: "New name", de: "Neuer Name", fr: "Nouveau nom" })}</label>
        <input id={`passkey-rename-${item.id}`} name="name" defaultValue={item.name} required maxLength={80} autoComplete="off" />
        <button className="auth-secondary" type="submit" disabled={busy}>{t({ nl: "Opslaan", en: "Save", de: "Speichern", fr: "Enregistrer" })}</button>
      </form>}
      {removing === item.id && <form className="auth-form" style={{ gridColumn: "1 / -1" }} onSubmit={event => remove(event, item.id)}>
        <p className="auth-hint">{t({ nl: "Bevestig om deze passkey te verwijderen", en: "Confirm to remove this passkey", de: "Bestätigen Sie, um diesen Passkey zu entfernen", fr: "Confirmez pour supprimer cette passkey" })}</p>
        {stepUpFields(`passkey-remove-${item.id}`)}
        <button className="auth-secondary" type="submit" disabled={busy}>{t({ nl: "Definitief verwijderen", en: "Remove permanently", de: "Endgültig entfernen", fr: "Supprimer définitivement" })}</button>
      </form>}
    </li>)}</ul>}
    {notice && <AuthAlert tone="success">{notice}</AuthAlert>}
    {error && <AuthAlert>{error}</AuthAlert>}
    {!supported && <AuthAlert tone="info">{t({ nl: `Deze browser of dit adres ondersteunt geen passkeys. Open ${pwaBrandName} via de beveiligde (https) website in een actuele browser.`, en: `This browser or address does not support passkeys. Open ${pwaBrandName} over the secure (https) website in a current browser.`, de: `Dieser Browser oder diese Adresse unterstützt keine Passkeys. Öffnen Sie ${pwaBrandName} über die sichere (https) Website in einem aktuellen Browser.`, fr: `Ce navigateur ou cette adresse ne prend pas en charge les passkeys. Ouvrez ${pwaBrandName} via le site sécurisé (https) dans un navigateur récent.` })}</AuthAlert>}
    {supported && !adding && <button type="button" className="auth-secondary" disabled={busy || !items} onClick={() => { setAdding(true); setError(""); setNotice(""); }}><Fingerprint size={16} aria-hidden="true" /> {t({ nl: "Passkey toevoegen", en: "Add a passkey", de: "Passkey hinzufügen", fr: "Ajouter une passkey" })}</button>}
    {supported && adding && <form className="auth-form" onSubmit={add} aria-busy={busy}>
      <label htmlFor="passkey-name">{t({ nl: "Naam van de passkey (bijvoorbeeld: Mijn iPhone)", en: "Passkey name (for example: My iPhone)", de: "Name des Passkeys (z. B. Mein iPhone)", fr: "Nom de la passkey (par ex. Mon iPhone)" })}</label>
      <input id="passkey-name" name="name" maxLength={80} autoComplete="off" placeholder={t({ nl: "Mijn telefoon", en: "My phone", de: "Mein Telefon", fr: "Mon téléphone" })} />
      {stepUpFields("passkey")}
      <p className="auth-hint">{t({ nl: "Je browser vraagt daarna waar je de passkey wilt bewaren: op deze computer, of op je telefoon of tablet via een QR-code.", en: "Your browser then asks where to save the passkey: on this computer, or on your phone or tablet via a QR code.", de: "Ihr Browser fragt danach, wo der Passkey gespeichert werden soll: auf diesem Computer oder per QR-Code auf Ihrem Telefon oder Tablet.", fr: "Votre navigateur vous demandera ensuite où enregistrer la passkey : sur cet ordinateur, ou sur votre téléphone ou tablette via un QR code." })}</p>
      <button className="auth-primary" type="submit" disabled={busy}>{busy ? t({ nl: "Wachten op je apparaat…", en: "Waiting for your device…", de: "Warten auf Ihr Gerät…", fr: "En attente de votre appareil…" }) : t({ nl: "Passkey aanmaken", en: "Create passkey", de: "Passkey erstellen", fr: "Créer la passkey" })}</button>
      <button className="auth-link-button" type="button" disabled={busy} onClick={() => setAdding(false)}>{t({ nl: "Annuleren", en: "Cancel", de: "Abbrechen", fr: "Annuler" })}</button>
    </form>}
  </section>;
}
