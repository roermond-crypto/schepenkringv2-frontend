"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { AdminStatus } from "./admin-module";
import type { Locale } from "../i18n";


type Draft = {id: string; to: string; subject: string; body: string; language: string; template_key: string; status: string; version: number};

export function InboxReplies({ id, locale, onSent }: { id: string; locale: Locale; onSent: () => void }) {
  const state = useApi<Draft[]>("/conversations/" + encodeURIComponent(id) + "/reply-drafts");
  const [language, setLanguage] = useState("en");
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<unknown>();
  const locked = useRef(false);
  const pending = useRef<{payload: string; key: string} | null>(null);
  async function act(path: string, body: unknown, version?: number, method: "POST" | "PATCH" = "POST") {
    if (locked.current) return;
    locked.current = true; setBusy(true); setFault(undefined);
    const payload = JSON.stringify({path, body, version, method});
    if (pending.current?.payload !== payload) pending.current = {payload, key: crypto.randomUUID()};
    try {await api(path, {method, body, version, idempotencyKey: pending.current.key}); pending.current = null; state.reload(); if (path.endsWith("/send")) onSent(); return "ok" as const;}
    catch (error) {setFault(error); if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408) {pending.current = null; return "rejected" as const;} return "uncertain" as const;}
    finally {locked.current = false; setBusy(false);}
  }
  const nl = locale === "nl";
  return <section className="deal-replies" aria-label={nl ? "Antwoordconcepten" : "Reply drafts"}>
    <h3>{nl ? "Antwoord voorbereiden" : "Prepare a reply"}</h3>
    <p>{nl ? "Controleer ontvanger, feiten en voorwaarden voordat je goedkeurt en verzendt." : "Check the recipient, facts and terms before approving and sending."}</p>
    <ApiState error={state.error} retry={state.reload}>{state.result && <>
      <form className="workspace-actions" onSubmit={event => {event.preventDefault(); void act("/conversations/" + id + "/reply-drafts", {language});}}>
        <label>{nl ? "Taal" : "Language"}<select value={language} onChange={event => setLanguage(event.target.value)}><option value="nl">Nederlands</option><option value="en">English</option><option value="de">Deutsch</option></select></label>
        <button disabled={busy}>{nl ? "Concept voorbereiden" : "Prepare draft"}</button>
      </form>
      {state.result.data.map(draft => <DraftEditor key={draft.id + ":" + draft.version} draft={draft} locale={locale} busy={busy} act={act} />)}
      {!state.result.data.length && <p>{nl ? "Nog geen concepten." : "No drafts yet."}</p>}
    </>}</ApiState>
    {!!fault && <ApiState error={fault} retry={() => {setFault(undefined); state.reload();}} />}
    <button type="button" disabled={busy} onClick={state.reload}>{nl ? "Verzendstatus vernieuwen" : "Refresh delivery status"}</button>
  </section>;
}

function DraftEditor({draft, locale, busy, act}: {draft: Draft; locale: Locale; busy: boolean; act: (path: string, body: unknown, version?: number, method?: "POST" | "PATCH") => Promise<"ok" | "rejected" | "uncertain" | undefined>}) {
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const [sending, setSending] = useState(false);
  const [sendBlocked, setSendBlocked] = useState(true);
  const sendLock = useRef(false);
  const attemptKey = "nauticsecure.reply-attempt:" + draft.id + ":" + draft.version;
  useEffect(() => {try {setSendBlocked(sessionStorage.getItem(attemptKey) !== null);} catch {setSendBlocked(true);}}, [attemptKey]);
  const changed = subject !== draft.subject || body !== draft.body;
  const nl = locale === "nl";
  const path = "/reply-drafts/" + draft.id;
  async function send() {
    if (sendLock.current || sendBlocked || busy) return;
    sendLock.current = true; setSendBlocked(true);
    try {sessionStorage.setItem(attemptKey, "pending");} catch {sendLock.current = false; return;}
    const result = await act(path + "/send", {}, draft.version);
    if (result === "rejected") {sessionStorage.removeItem(attemptKey); setSendBlocked(false);}
    sendLock.current = false;
  }
  function save(event: FormEvent<HTMLFormElement>) {event.preventDefault(); void act(path, {subject, body}, draft.version, "PATCH");}
  return <article className="deal-offer">
    <h4>{draft.subject}</h4><AdminStatus value={draft.status} />
    <p>{nl ? "Aan" : "To"}: {draft.to} · {draft.language.toUpperCase()} · {draft.template_key}</p>
    {draft.status === "draft" ? <form className="deal-form" onSubmit={save}>
      <label>{nl ? "Onderwerp" : "Subject"}<input value={subject} required maxLength={200} onChange={event => setSubject(event.target.value)} /></label>
      <label>{nl ? "Bericht" : "Message"}<textarea value={body} required maxLength={20000} rows={8} onChange={event => setBody(event.target.value)} /></label>
      <div className="workspace-actions"><button disabled={busy || !changed}>{nl ? "Opslaan" : "Save changes"}</button>
        <button type="button" disabled={busy || changed} onClick={() => void act(path + "/approve", {}, draft.version)}>{nl ? "Goedkeuren" : "Approve draft"}</button></div>
    </form> : <p className="office-plain-text" style={{whiteSpace: "pre-wrap"}}>{draft.body}</p>}
    {draft.status === "approved" && (sendBlocked ? <p role="status">{nl ? "Een verzendpoging wacht op bevestiging. Vernieuw de verzendstatus; laat de bezorging controleren voordat je opnieuw verzendt." : "A send attempt is awaiting confirmation. Refresh delivery status; have delivery checked before sending again."}</p> : sending ? <div className="deal-form"><p>{nl ? "Goedgekeurd antwoord verzenden naar" : "Send approved reply to"} {draft.to}?</p>
      <button type="button" disabled={busy || sendBlocked} onClick={() => void send()}>{nl ? "Verzenden bevestigen" : "Confirm send"}</button><button type="button" disabled={busy} onClick={() => setSending(false)}>{nl ? "Annuleren" : "Cancel"}</button>
    </div> : <button type="button" disabled={busy} onClick={() => setSending(true)}>{nl ? "Goedgekeurd antwoord verzenden" : "Send approved reply"}</button>)}
    {draft.status === "sending" && <p role="status">{nl ? "Verzending in behandeling. Vernieuw de status voor bevestiging." : "Delivery pending. Refresh the status for confirmation."}</p>}
  </article>;
}
