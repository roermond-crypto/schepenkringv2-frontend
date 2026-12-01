"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Clock3, RefreshCw, Send } from "lucide-react";
import { api, ApiError } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { StatusBadge } from "./ui";
import { translator, type Locale, type Translation } from "../i18n";

export type Draft = { id: string; to: string; subject: string; body: string; language: string; template_key: string; status: string; version: number };
type Act = (path: string, body: unknown, version?: number, method?: "POST" | "PATCH") => Promise<"ok" | "rejected" | "uncertain" | undefined>;

export const draftStatus: Record<string, Translation> = {
  draft: { nl: "Concept", en: "Draft", de: "Entwurf", fr: "Brouillon" },
  approved: { nl: "Goedgekeurd", en: "Approved", de: "Freigegeben", fr: "Approuvé" },
  sending: { nl: "Wordt verzonden", en: "Sending", de: "Wird gesendet", fr: "Envoi en cours" },
  sent: { nl: "Verzonden", en: "Sent", de: "Gesendet", fr: "Envoyé" },
  failed: { nl: "Mislukt", en: "Failed", de: "Fehlgeschlagen", fr: "Échec" },
};

/** Create a reviewed reply draft for an email conversation. Without a body the server proposes its standard reply. */
export async function createReplyDraft(conversation: string, input: { body?: string; language: string }) {
  return api<Draft>("/conversations/" + encodeURIComponent(conversation) + "/reply-drafts", { method: "POST", body: input.body ? { language: input.language, body: input.body } : { language: input.language }, idempotencyKey: crypto.randomUUID() });
}

/** Pending email replies of one conversation: edit → approve → confirm send, with delivery status. */
export function ReplyDrafts({ id, locale, revision, onSent }: { id: string; locale: Locale; revision: number; onSent: () => void }) {
  const t = translator(locale);
  const state = useApi<Draft[]>("/conversations/" + encodeURIComponent(id) + "/reply-drafts?r=" + revision);
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<unknown>();
  const locked = useRef(false);
  const pending = useRef<{ payload: string; key: string } | null>(null);
  const act: Act = async (path, body, version, method = "POST") => {
    if (locked.current) return;
    locked.current = true; setBusy(true); setFault(undefined);
    const payload = JSON.stringify({ path, body, version, method });
    if (pending.current?.payload !== payload) pending.current = { payload, key: crypto.randomUUID() };
    try { await api(path, { method, body, version, idempotencyKey: pending.current.key }); pending.current = null; state.refresh(); if (path.endsWith("/send")) onSent(); return "ok"; }
    catch (error) { setFault(error); if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408) { pending.current = null; return "rejected"; } return "uncertain"; }
    finally { locked.current = false; setBusy(false); }
  };
  const drafts = state.result?.data ?? [];
  const open = drafts.filter(draft => draft.status !== "sent");
  const sent = drafts.length - open.length;
  if (!state.result && !state.error) return null;
  if (!open.length && !fault && !state.error) return sent ? <p className="inbox-drafts-summary"><CheckCircle2 size={14} aria-hidden="true" /> {sent} {sent === 1 ? t({ nl: "antwoord verzonden via de mailbox", en: "reply sent through the mailbox", de: "Antwort über das Postfach gesendet", fr: "réponse envoyée via la boîte mail" }) : t({ nl: "antwoorden verzonden via de mailbox", en: "replies sent through the mailbox", de: "Antworten über das Postfach gesendet", fr: "réponses envoyées via la boîte mail" })}</p> : null;
  return <section className="inbox-drafts" aria-label={t({ nl: "Antwoorden in voorbereiding", en: "Replies in progress", de: "Antworten in Vorbereitung", fr: "Réponses en préparation" })}>
    <ApiState error={state.error} retry={state.reload}>
      {open.map(draft => <DraftCard key={draft.id + ":" + draft.version} draft={draft} locale={locale} busy={busy} act={act} refresh={state.refresh} />)}
      {sent > 0 && <p className="inbox-drafts-summary"><CheckCircle2 size={14} aria-hidden="true" /> {sent} {t({ nl: "eerder verzonden", en: "sent earlier", de: "zuvor gesendet", fr: "envoyée(s) auparavant" })}</p>}
    </ApiState>
    {!!fault && <ApiState error={fault} retry={() => { setFault(undefined); state.reload(); }} />}
  </section>;
}

function DraftCard({ draft, locale, busy, act, refresh }: { draft: Draft; locale: Locale; busy: boolean; act: Act; refresh: () => void }) {
  const t = translator(locale);
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const [confirming, setConfirming] = useState(false);
  const [sendBlocked, setSendBlocked] = useState(true);
  const sendLock = useRef(false);
  const attemptKey = "nauticsecure.reply-attempt:" + draft.id + ":" + draft.version;
  useEffect(() => { try { setSendBlocked(sessionStorage.getItem(attemptKey) !== null); } catch { setSendBlocked(true); } }, [attemptKey]);
  const changed = subject !== draft.subject || body !== draft.body;
  const path = "/reply-drafts/" + draft.id;
  async function send() {
    if (sendLock.current || sendBlocked || busy) return;
    sendLock.current = true; setSendBlocked(true);
    try { sessionStorage.setItem(attemptKey, "pending"); } catch { sendLock.current = false; return; }
    const result = await act(path + "/send", {}, draft.version);
    if (result === "rejected") { sessionStorage.removeItem(attemptKey); setSendBlocked(false); }
    sendLock.current = false;
  }
  function save(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void act(path, { subject, body }, draft.version, "PATCH"); }
  const tone = draft.status === "failed" ? "danger" : draft.status === "approved" ? "success" : draft.status === "sending" ? "info" : "warning";
  return <article className="inbox-draft" data-status={draft.status}>
    <header>
      <div><strong>{t({ nl: "Antwoord aan", en: "Reply to", de: "Antwort an", fr: "Réponse à" })} {draft.to}</strong>
        <small>{draft.language.toUpperCase()} · {t({ nl: "Wordt verstuurd via de gekoppelde mailbox", en: "Sent through the connected mailbox", de: "Wird über das verbundene Postfach gesendet", fr: "Envoyé via la boîte mail connectée" })}</small></div>
      <StatusBadge tone={tone}>{draftStatus[draft.status] ? t(draftStatus[draft.status]) : draft.status}</StatusBadge>
    </header>
    {draft.status === "draft" ? <form className="inbox-draft-form" onSubmit={save}>
      <label><span>{t({ nl: "Onderwerp", en: "Subject", de: "Betreff", fr: "Objet" })}</span><input value={subject} required maxLength={200} onChange={event => setSubject(event.target.value)} /></label>
      <label><span>{t({ nl: "Bericht", en: "Message", de: "Nachricht", fr: "Message" })}</span><textarea value={body} required maxLength={20000} rows={6} onChange={event => setBody(event.target.value)} /></label>
      <p className="inbox-draft-hint">{t({ nl: "Controleer ontvanger, feiten en voorwaarden voordat je goedkeurt.", en: "Check the recipient, facts and terms before approving.", de: "Prüfen Sie Empfänger, Fakten und Bedingungen vor der Freigabe.", fr: "Vérifiez le destinataire, les faits et les conditions avant d’approuver." })}</p>
      <div className="inbox-draft-actions">
        <button className="inbox-btn" disabled={busy || !changed}>{t({ nl: "Wijzigingen opslaan", en: "Save changes", de: "Änderungen speichern", fr: "Enregistrer" })}</button>
        <button type="button" className="inbox-btn inbox-btn-primary" disabled={busy || changed} onClick={() => void act(path + "/approve", {}, draft.version)}><CheckCircle2 size={15} aria-hidden="true" />{t({ nl: "Goedkeuren", en: "Approve", de: "Freigeben", fr: "Approuver" })}</button>
      </div>
    </form> : <p className="inbox-plain inbox-draft-body">{draft.body}</p>}
    {draft.status === "approved" && (sendBlocked
      ? <p className="inbox-draft-status" role="status"><Clock3 size={14} aria-hidden="true" />{t({ nl: "Een verzendpoging wacht op bevestiging. Vernieuw de status voordat je opnieuw verzendt.", en: "A send attempt is awaiting confirmation. Refresh the status before sending again.", de: "Ein Sendeversuch wartet auf Bestätigung. Aktualisieren Sie den Status, bevor Sie erneut senden.", fr: "Un envoi attend sa confirmation. Actualisez le statut avant de renvoyer." })}</p>
      : confirming ? <div className="inbox-draft-confirm" role="group">
        <span>{t({ nl: "Goedgekeurd antwoord nu verzenden naar", en: "Send the approved reply to", de: "Freigegebene Antwort jetzt senden an", fr: "Envoyer la réponse approuvée à" })} <strong>{draft.to}</strong>?</span>
        <button type="button" className="inbox-btn inbox-btn-primary" disabled={busy || sendBlocked} onClick={() => void send()}><Send size={15} aria-hidden="true" />{t({ nl: "Verzenden", en: "Send", de: "Senden", fr: "Envoyer" })}</button>
        <button type="button" className="inbox-btn" disabled={busy} onClick={() => setConfirming(false)}>{t({ nl: "Annuleren", en: "Cancel", de: "Abbrechen", fr: "Annuler" })}</button>
      </div> : <div className="inbox-draft-actions"><button type="button" className="inbox-btn inbox-btn-primary" disabled={busy} onClick={() => setConfirming(true)}><Send size={15} aria-hidden="true" />{t({ nl: "Antwoord verzenden", en: "Send reply", de: "Antwort senden", fr: "Envoyer la réponse" })}</button></div>)}
    {draft.status === "sending" && <p className="inbox-draft-status" role="status"><Clock3 size={14} aria-hidden="true" />{t({ nl: "Verzending in behandeling bij de mailbox.", en: "Delivery is in progress at the mailbox.", de: "Zustellung läuft über das Postfach.", fr: "Envoi en cours via la boîte mail." })}
      <button type="button" className="inbox-link-button" onClick={refresh}><RefreshCw size={13} aria-hidden="true" />{t({ nl: "Status vernieuwen", en: "Refresh status", de: "Status aktualisieren", fr: "Actualiser le statut" })}</button></p>}
  </article>;
}
