"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, Clock3, Eye, Loader2, Paperclip, Pencil, RefreshCw, Send, Sparkles, X } from "lucide-react";
import { api, ApiError } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { StatusBadge } from "./ui";
import { translator, type Locale, type Translation } from "../i18n";
import { humanize } from "../i18n-terms";

export type Draft = { id: string; to: string; subject: string; body: string; language: string; template_key: string; status: string; version: number; attachments?: { id: string; filename: string; mime: string; bytes: number }[] };
type Act = (path: string, body: unknown, version?: number, method?: "POST" | "PATCH" | "DELETE") => Promise<"ok" | "rejected" | "uncertain" | undefined>;

export const draftStatus: Record<string, Translation> = {
  draft: { nl: "Concept", en: "Draft", de: "Entwurf", fr: "Brouillon" },
  approved: { nl: "Goedgekeurd", en: "Approved", de: "Freigegeben", fr: "Approuvé" },
  sending: { nl: "Wordt verzonden", en: "Sending", de: "Wird gesendet", fr: "Envoi en cours" },
  sent: { nl: "Verzonden", en: "Sent", de: "Gesendet", fr: "Envoyé" },
  failed: { nl: "Mislukt", en: "Failed", de: "Fehlgeschlagen", fr: "Échec" },
  // The mailbox did not confirm the send; the server keeps checking the Sent folder by Message-ID and never sends twice.
  unknown: { nl: "Verzending onbevestigd", en: "Delivery unconfirmed", de: "Zustellung unbestätigt", fr: "Envoi non confirmé" },
};

/** Create a reviewed reply draft for a case conversation. Without a body the server proposes its standard reply. */
export async function createReplyDraft(conversation: string, input: { body?: string; language: string }) {
  return api<Draft>("/conversations/" + encodeURIComponent(conversation) + "/reply-drafts", { method: "POST", body: input.body ? { language: input.language, body: input.body } : { language: input.language }, idempotencyKey: crypto.randomUUID() });
}

/**
 * Our own branded e-mail (generated and escaped by the server): shown exactly as the customer receives it, images
 * included, in a sandbox without scripts, forms or navigation.
 */
export function BrandedEmail({ html, title, tall = false }: { html: string; title: string; tall?: boolean }) {
  const csp = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src http: https: data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">';
  const source = html.includes("<head>") ? html.replace("<head>", "<head>" + csp) : csp + html;
  return <iframe className={"inbox-branded-email" + (tall ? " inbox-branded-email-tall" : "")} title={title} sandbox="" referrerPolicy="no-referrer" srcDoc={source} />;
}

/** Pending e-mail replies of one conversation: Standard reply → Improve with AI → Edit → Send (approval), with delivery status. */
export function ReplyDrafts({ id, locale, revision, onSent }: { id: string; locale: Locale; revision: number; onSent: () => void }) {
  const t = translator(locale);
  const state = useApi<Draft[]>("/conversations/" + encodeURIComponent(id) + "/reply-drafts?r=" + revision);
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<unknown>();
  // Kept here: a draft card remounts when its version changes (e.g. after Improve with AI).
  const [notices, setNotices] = useState<Record<string, string>>({});
  const locked = useRef(false);
  const pending = useRef<{ payload: string; key: string } | null>(null);
  const act: Act = async (path, body, version, method = "POST") => {
    if (locked.current) return;
    locked.current = true; setBusy(true); setFault(undefined);
    const payload = JSON.stringify({ path, body, version, method });
    if (pending.current?.payload !== payload) pending.current = { payload, key: crypto.randomUUID() };
    try { await api(path, { method, body, version, idempotencyKey: pending.current.key }); pending.current = null; state.refresh(); if (path.endsWith("/send")) onSent(); return "ok"; }
    catch (error) { setFault(error); if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408) { pending.current = null; return "rejected"; } if (error instanceof ApiError && error.code === "AI_DISABLED") { pending.current = null; return "rejected"; } return "uncertain"; }
    finally { locked.current = false; setBusy(false); }
  };
  const drafts = state.result?.data ?? [];
  const open = drafts.filter(draft => draft.status !== "sent");
  const sent = drafts.length - open.length;
  if (!state.result && !state.error) return null;
  const aiFault = fault instanceof ApiError && (fault.code === "AI_DISABLED" || fault.code === "AI_UNVERIFIED_FACTS");
  if (!open.length && !fault && !state.error) return sent ? <p className="inbox-drafts-summary"><CheckCircle2 size={14} aria-hidden="true" /> {sent} {sent === 1 ? t({ nl: "e-mail verzonden via de mailbox", en: "email sent through the mailbox", de: "E-Mail über das Postfach gesendet", fr: "e-mail envoyé via la boîte mail" }) : t({ nl: "e-mails verzonden via de mailbox", en: "emails sent through the mailbox", de: "E-Mails über das Postfach gesendet", fr: "e-mails envoyés via la boîte mail" })}</p> : null;
  return <section className="inbox-drafts" aria-label={t({ nl: "Antwoorden in voorbereiding", en: "Replies in progress", de: "Antworten in Vorbereitung", fr: "Réponses en préparation" })}>
    <ApiState error={state.error} retry={state.reload}>
      {open.map(draft => <DraftCard key={draft.id + ":" + draft.version} draft={draft} locale={locale} busy={busy} act={act} refresh={state.refresh} notice={notices[draft.id] ?? ""} setNotice={text => setNotices(previous => ({ ...previous, [draft.id]: text }))} />)}
      {sent > 0 && <p className="inbox-drafts-summary"><CheckCircle2 size={14} aria-hidden="true" /> {sent} {t({ nl: "eerder verzonden", en: "sent earlier", de: "zuvor gesendet", fr: "envoyée(s) auparavant" })}</p>}
    </ApiState>
    {aiFault ? <p className="inbox-draft-status inbox-draft-warning" role="alert"><Sparkles size={14} aria-hidden="true" />{fault.code === "AI_DISABLED" ? t({ nl: "AI-assistentie is niet ingeschakeld. Pas de tekst zelf aan via Bewerken.", en: "AI assistance is not enabled. Edit the text yourself.", de: "KI-Unterstützung ist nicht aktiviert. Bearbeiten Sie den Text selbst.", fr: "L’assistance IA n’est pas activée. Modifiez le texte vous-même." }) : t({ nl: "Het AI-voorstel bevatte gegevens die niet in de goedgekeurde advertentie staan en is daarom niet toegepast.", en: "The AI suggestion contained details that are not in the approved listing and was not applied.", de: "Der KI-Vorschlag enthielt Angaben, die nicht im freigegebenen Inserat stehen, und wurde nicht übernommen.", fr: "La suggestion IA contenait des informations absentes de l’annonce approuvée et n’a pas été appliquée." })}</p>
      : !!fault && <ApiState error={fault} retry={() => { setFault(undefined); state.reload(); }} />}
  </section>;
}

function DraftCard({ draft, locale, busy, act, refresh, notice, setNotice }: { draft: Draft; locale: Locale; busy: boolean; act: Act; refresh: () => void; notice: string; setNotice: (text: string) => void }) {
  const t = translator(locale);
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState<"" | "ai" | "send">("");
  // null until sessionStorage was checked: buttons stay disabled, no warning flashes.
  const [sendBlocked, setSendBlocked] = useState<boolean | null>(null);
  const preview = useApi<{ html: string; text: string }>(draft.status === "draft" || draft.status === "approved" ? "/reply-drafts/" + encodeURIComponent(draft.id) + "/preview?v=" + draft.version : null);
  const [previewing, setPreviewing] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [fileError, setFileError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const attemptKey = "nauticsecure.reply-attempt:" + draft.id + ":" + draft.version;
  useEffect(() => { try { setSendBlocked(sessionStorage.getItem(attemptKey) !== null); } catch { setSendBlocked(true); } }, [attemptKey]);
  const changed = subject !== draft.subject || body !== draft.body;
  const path = "/reply-drafts/" + draft.id;

  async function improve() {
    setWorking("ai"); setNotice("");
    if (await act(path + "/improve", {}, draft.version) === "ok") setNotice(t({ nl: "AI-voorstel toegepast. Controleer de tekst voordat je verzendt.", en: "AI suggestion applied. Check the text before sending.", de: "KI-Vorschlag übernommen. Prüfen Sie den Text vor dem Senden.", fr: "Suggestion IA appliquée. Vérifiez le texte avant d’envoyer." }));
    setWorking("");
  }
  /** Sending is the broker's explicit approval: approve this exact version, then send it once. */
  async function approveAndSend() {
    if (busy || working || sendBlocked !== false) return;
    setWorking("send");
    try { sessionStorage.setItem(attemptKey, "pending"); } catch { setWorking(""); return; }
    setSendBlocked(true);
    let version = draft.version;
    if (draft.status === "draft") {
      const approved = await act(path + "/approve", {}, version);
      if (approved !== "ok") { sessionStorage.removeItem(attemptKey); setSendBlocked(false); setWorking(""); return; }
      version += 1;
    }
    const result = await act(path + "/send", {}, version);
    if (result === "rejected") { sessionStorage.removeItem(attemptKey); setSendBlocked(false); }
    setWorking("");
  }
  async function addFile(file: File) {
    setFileError("");
    if (file.size > 10 * 1024 * 1024) { setFileError(t({ nl: "De bijlage is groter dan 10 MB.", en: "The attachment is larger than 10 MB.", de: "Der Anhang ist größer als 10 MB.", fr: "La pièce jointe dépasse 10 Mo." })); return; }
    setAttaching(true);
    try { const form = new FormData(); form.append("file", file); await api(path + "/attachments", { method: "POST", body: form, version: draft.version, idempotencyKey: crypto.randomUUID() }); refresh(); }
    catch (error) { setFileError(error instanceof ApiError && error.status < 500 ? t({ nl: "Alleen PDF of afbeeldingen (JPEG, PNG, WebP) tot 10 MB zonder virus, maximaal 5 bijlagen.", en: "Only PDF or images (JPEG, PNG, WebP) up to 10 MB that pass the malware scan, at most 5 attachments.", de: "Nur PDF oder Bilder (JPEG, PNG, WebP) bis 10 MB ohne Schadsoftware, höchstens 5 Anhänge.", fr: "Uniquement PDF ou images (JPEG, PNG, WebP) jusqu’à 10 Mo sans virus, 5 pièces jointes au maximum." }) : t({ nl: "De bijlage kon niet worden toegevoegd. Probeer het opnieuw.", en: "The attachment could not be added. Try again.", de: "Der Anhang konnte nicht hinzugefügt werden. Versuchen Sie es erneut.", fr: "La pièce jointe n’a pas pu être ajoutée. Réessayez." })); }
    finally { setAttaching(false); }
  }
  async function removeFile(id: string) { setFileError(""); if (await act(path + "/attachments/" + id, undefined, draft.version, "DELETE") !== "ok") setFileError(t({ nl: "De bijlage kon niet worden verwijderd.", en: "The attachment could not be removed.", de: "Der Anhang konnte nicht entfernt werden.", fr: "La pièce jointe n’a pas pu être retirée." })); }
  function save(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void act(path, { subject, body }, draft.version, "PATCH"); }
  const tone = draft.status === "failed" ? "danger" : draft.status === "approved" ? "success" : draft.status === "sending" ? "info" : "warning";
  const editable = draft.status === "draft" || draft.status === "approved";

  return <article className="inbox-draft" data-status={draft.status}>
    <header>
      <div><strong>{t({ nl: "E-mail aan", en: "Email to", de: "E-Mail an", fr: "E-mail à" })} {draft.to}</strong>
        <small>{draft.language.toUpperCase()} · {draft.subject}</small></div>
      <StatusBadge tone={tone}>{draftStatus[draft.status] ? t(draftStatus[draft.status]) : humanize(draft.status)}</StatusBadge>
    </header>
    {editing && editable ? <form className="inbox-draft-form" onSubmit={save}>
      <label><span>{t({ nl: "Onderwerp", en: "Subject", de: "Betreff", fr: "Objet" })}</span><input value={subject} required maxLength={200} onChange={event => setSubject(event.target.value)} /></label>
      <label><span>{t({ nl: "Bericht", en: "Message", de: "Nachricht", fr: "Message" })}</span><textarea value={body} required maxLength={20000} rows={9} onChange={event => setBody(event.target.value)} /></label>
      <p className="inbox-draft-hint">{t({ nl: "Afsluiting, je handtekening, de jachtkaart met brochure en de referentie worden automatisch toegevoegd.", en: "The closing, your signature, the yacht card with brochure and the reference are added automatically.", de: "Grußformel, Ihre Signatur, die Yachtkarte mit Broschüre und die Referenz werden automatisch ergänzt.", fr: "La formule de politesse, votre signature, la fiche du yacht avec la brochure et la référence sont ajoutées automatiquement." })}</p>
      <div className="inbox-draft-actions">
        <button type="button" className="inbox-btn" disabled={busy} onClick={() => { setSubject(draft.subject); setBody(draft.body); setEditing(false); }}>{t({ nl: "Annuleren", en: "Cancel", de: "Abbrechen", fr: "Annuler" })}</button>
        <button className="inbox-btn inbox-btn-primary" disabled={busy || !changed}>{t({ nl: "Wijzigingen opslaan", en: "Save changes", de: "Änderungen speichern", fr: "Enregistrer" })}</button>
      </div>
    </form> : editable ? <div className="inbox-draft-preview">
      <p className="inbox-plain inbox-draft-body" tabIndex={0}>{draft.body}</p>
      {!!draft.attachments?.length && <ul className="inbox-draft-files" aria-label={t({ nl: "Bijlagen", en: "Attachments", de: "Anhänge", fr: "Pièces jointes" })}>
        {draft.attachments.map(file => <li key={file.id}><Paperclip size={13} aria-hidden="true" /><span>{file.filename}</span><small>{Math.max(1, Math.round(file.bytes / 1024))} KB</small>
          <button type="button" className="inbox-link-button" disabled={busy || !!working} aria-label={t({ nl: "Bijlage verwijderen", en: "Remove attachment", de: "Anhang entfernen", fr: "Retirer la pièce jointe" }) + ": " + file.filename} onClick={() => void removeFile(file.id)}><X size={13} aria-hidden="true" /></button></li>)}
      </ul>}
      {fileError && <p className="inbox-draft-status inbox-draft-warning" role="alert"><AlertTriangle size={14} aria-hidden="true" />{fileError}</p>}
      <input ref={fileInput} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp" aria-label={t({ nl: "Bijlage kiezen", en: "Choose attachment", de: "Anhang wählen", fr: "Choisir une pièce jointe" })} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void addFile(file); }} />
    </div> : <p className="inbox-plain inbox-draft-body">{draft.body}</p>}
    {notice && <p className="inbox-draft-status" role="status"><Sparkles size={14} aria-hidden="true" />{notice}</p>}
    {editable && !editing && (confirming ? <div className="inbox-draft-confirm" role="group">
      <span>{t({ nl: "Je keurt deze e-mail goed en verzendt hem nu naar", en: "You approve this email and send it now to", de: "Sie geben diese E-Mail frei und senden sie jetzt an", fr: "Vous approuvez cet e-mail et l’envoyez maintenant à" })} <strong>{draft.to}</strong>.</span>
      <button type="button" className="inbox-btn" disabled={busy || !!working} onClick={() => setConfirming(false)}>{t({ nl: "Annuleren", en: "Cancel", de: "Abbrechen", fr: "Annuler" })}</button>
      <button type="button" className="inbox-btn inbox-btn-primary" disabled={busy || !!working || sendBlocked !== false} onClick={() => void approveAndSend()}>{working === "send" ? <Loader2 size={15} className="inbox-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}{t({ nl: "Goedkeuren en verzenden", en: "Approve and send", de: "Freigeben und senden", fr: "Approuver et envoyer" })}</button>
    </div> : <div className="inbox-draft-actions inbox-draft-toolbar">
      <button type="button" className="inbox-btn" disabled={busy || !!working} onClick={() => setPreviewing(true)}><Eye size={15} aria-hidden="true" />{t({ nl: "Voorbeeld", en: "Preview", de: "Vorschau", fr: "Aperçu" })}</button>
      <button type="button" className="inbox-btn" disabled={busy || !!working || attaching || (draft.attachments?.length ?? 0) >= 5} onClick={() => fileInput.current?.click()}>{attaching ? <Loader2 size={15} className="inbox-spin" aria-hidden="true" /> : <Paperclip size={15} aria-hidden="true" />}{t({ nl: "Bijlage", en: "Attach file", de: "Anhang", fr: "Pièce jointe" })}</button>
      <button type="button" className="inbox-btn inbox-btn-ai" disabled={busy || !!working} onClick={() => void improve()}>{working === "ai" ? <Loader2 size={15} className="inbox-spin" aria-hidden="true" /> : <Sparkles size={15} aria-hidden="true" />}{t({ nl: "Verbeter met AI", en: "Improve with AI", de: "Mit KI verbessern", fr: "Améliorer avec l’IA" })}</button>
      <button type="button" className="inbox-btn" disabled={busy || !!working} onClick={() => { setEditing(true); setNotice(""); }}><Pencil size={15} aria-hidden="true" />{t({ nl: "Bewerken", en: "Edit", de: "Bearbeiten", fr: "Modifier" })}</button>
      <button type="button" className="inbox-btn inbox-btn-primary" disabled={busy || !!working || sendBlocked !== false} onClick={() => setConfirming(true)}><Send size={15} aria-hidden="true" />{t({ nl: "Verzenden", en: "Send", de: "Senden", fr: "Envoyer" })}</button>
    </div>)}
    {editable && sendBlocked === true && !working && <p className="inbox-draft-status" role="status"><Clock3 size={14} aria-hidden="true" />{t({ nl: "Een verzendpoging wacht op bevestiging. Vernieuw de status voordat je opnieuw verzendt.", en: "A send attempt is awaiting confirmation. Refresh the status before sending again.", de: "Ein Sendeversuch wartet auf Bestätigung. Aktualisieren Sie den Status, bevor Sie erneut senden.", fr: "Un envoi attend sa confirmation. Actualisez le statut avant de renvoyer." })}
      <button type="button" className="inbox-link-button" onClick={refresh}><RefreshCw size={13} aria-hidden="true" />{t({ nl: "Status vernieuwen", en: "Refresh status", de: "Status aktualisieren", fr: "Actualiser le statut" })}</button></p>}
    {draft.status === "sending" && <p className="inbox-draft-status" role="status"><Clock3 size={14} aria-hidden="true" />{t({ nl: "Verzending in behandeling bij de mailbox.", en: "Delivery is in progress at the mailbox.", de: "Zustellung läuft über das Postfach.", fr: "Envoi en cours via la boîte mail." })}
      <button type="button" className="inbox-link-button" onClick={refresh}><RefreshCw size={13} aria-hidden="true" />{t({ nl: "Status vernieuwen", en: "Refresh status", de: "Status aktualisieren", fr: "Actualiser le statut" })}</button></p>}
    {draft.status === "unknown" && <div className="inbox-draft-status inbox-draft-warning" role="status"><AlertTriangle size={14} aria-hidden="true" /><div>
      <strong>{t({ nl: "De mailbox heeft de verzending nog niet bevestigd.", en: "The mailbox has not confirmed this send yet.", de: "Das Postfach hat den Versand noch nicht bestätigt.", fr: "La boîte mail n’a pas encore confirmé l’envoi." })}</strong>
      <p>{t({ nl: "Verstuur deze e-mail niet opnieuw: het systeem zoekt hem automatisch in de map Verzonden van de mailbox en zet de status op Verzonden zodra hij daar staat. Volgende stap: vernieuw de status over een paar minuten. Staat hij na een uur nog niet als verzonden, controleer dan de map Verzonden van de mailbox of vraag de beheerder de mailbox te synchroniseren.", en: "Do not send this email again: the system automatically looks for it in the mailbox’s Sent folder and marks it Sent as soon as it is there. Next step: refresh the status in a few minutes. If it is still not marked sent after an hour, check the mailbox’s Sent folder or ask an administrator to reconcile the mailbox.", de: "Senden Sie diese E-Mail nicht erneut: Das System sucht sie automatisch im Ordner „Gesendet“ des Postfachs und setzt den Status auf „Gesendet“, sobald sie dort ist. Nächster Schritt: Aktualisieren Sie den Status in einigen Minuten. Ist sie nach einer Stunde noch nicht als gesendet markiert, prüfen Sie den Ordner „Gesendet“ oder bitten Sie einen Administrator, das Postfach abzugleichen.", fr: "Ne renvoyez pas cet e-mail : le système le recherche automatiquement dans le dossier Envoyés de la boîte mail et le marque Envoyé dès qu’il s’y trouve. Étape suivante : actualisez le statut dans quelques minutes. S’il n’est toujours pas marqué envoyé après une heure, vérifiez le dossier Envoyés ou demandez à un administrateur de synchroniser la boîte mail." })}</p>
      <button type="button" className="inbox-link-button" onClick={refresh}><RefreshCw size={13} aria-hidden="true" />{t({ nl: "Status vernieuwen", en: "Refresh status", de: "Status aktualisieren", fr: "Actualiser le statut" })}</button></div></div>}
    {draft.status === "failed" && <p className="inbox-draft-status inbox-draft-warning" role="alert"><AlertTriangle size={14} aria-hidden="true" />{t({ nl: "Deze e-mail is niet verzonden: er is geen mailbox voor dit dossier of de goedkeurder heeft geen toegang meer. Volgende stap: maak een nieuw antwoord en verzend het opnieuw, of vraag de beheerder de mailbox voor deze vestiging te koppelen.", en: "This email was not sent: there is no mailbox for this dossier or the approver no longer has access. Next step: create a new reply and send it again, or ask an administrator to connect the mailbox for this office.", de: "Diese E-Mail wurde nicht gesendet: Für dieses Dossier gibt es kein Postfach oder der Freigebende hat keinen Zugriff mehr. Nächster Schritt: Erstellen Sie eine neue Antwort und senden Sie sie erneut, oder bitten Sie einen Administrator, das Postfach dieser Niederlassung zu verbinden.", fr: "Cet e-mail n’a pas été envoyé : aucune boîte mail n’est liée à ce dossier ou l’approbateur n’y a plus accès. Étape suivante : créez une nouvelle réponse et renvoyez-la, ou demandez à un administrateur de connecter la boîte mail de cette agence." })}</p>}
    {previewing && editable && <div className="inbox-preview-backdrop" onClick={() => setPreviewing(false)}>
      <div className="inbox-preview-dialog" role="dialog" aria-modal="true" aria-label={t({ nl: "Voorbeeld van de e-mail", en: "Email preview", de: "E-Mail-Vorschau", fr: "Aperçu de l’e-mail" })} onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === "Escape") setPreviewing(false); }}>
        <header><div><strong>{draft.subject}</strong><small>{t({ nl: "Aan", en: "To", de: "An", fr: "À" })} {draft.to} · {draft.language.toUpperCase()}</small></div>
          <button type="button" className="inbox-btn" autoFocus onClick={() => setPreviewing(false)} aria-label={t({ nl: "Voorbeeld sluiten", en: "Close preview", de: "Vorschau schließen", fr: "Fermer l’aperçu" })}><X size={15} aria-hidden="true" /></button></header>
        <div className="inbox-preview-body">
          <ApiState error={preview.error} retry={preview.reload}>{preview.result ? <BrandedEmail html={preview.result.data.html} title={draft.subject} tall /> : <div className="inbox-draft-preview-loading"><Loader2 size={16} className="inbox-spin" aria-hidden="true" /></div>}</ApiState>
          {!!draft.attachments?.length && <ul className="inbox-draft-files">{draft.attachments.map(file => <li key={file.id}><Paperclip size={13} aria-hidden="true" /><span>{file.filename}</span><small>{Math.max(1, Math.round(file.bytes / 1024))} KB</small></li>)}</ul>}
        </div>
        <footer className="inbox-draft-actions">
          <button type="button" className="inbox-btn" onClick={() => setPreviewing(false)}>{t({ nl: "Annuleren", en: "Cancel", de: "Abbrechen", fr: "Annuler" })}</button>
          <button type="button" className="inbox-btn" disabled={busy || !!working} onClick={() => { setPreviewing(false); setEditing(true); setNotice(""); }}><Pencil size={15} aria-hidden="true" />{t({ nl: "Bewerken", en: "Edit", de: "Bearbeiten", fr: "Modifier" })}</button>
          <button type="button" className="inbox-btn inbox-btn-primary" disabled={busy || !!working || sendBlocked !== false} onClick={() => { setPreviewing(false); void approveAndSend(); }}><Send size={15} aria-hidden="true" />{t({ nl: "Goedkeuren en verzenden", en: "Approve and send", de: "Freigeben und senden", fr: "Approuver et envoyer" })}</button>
        </footer>
      </div>
    </div>}
  </article>;
}
