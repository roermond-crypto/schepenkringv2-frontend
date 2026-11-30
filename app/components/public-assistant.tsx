"use client";

import { MessageCircle, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage, ApiError } from "../api-client";
import { pwaBrandName } from "../navigation-brand";
import "../public-assistant.css";
import type { Locale } from "../i18n";

type Message = {id: string; from: string; body: string | null; sent_at: string | null};
type Conversation = {id: string; status: string; messages: Message[]};
export function PublicAssistant({locale}: {locale: Locale}) {
  const nl = locale === "nl";
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState<Conversation>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const attempt = useRef<{signature: string; key: string} | undefined>(undefined);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => {
    if (!open || !conversation?.id) return;
    const controller = new AbortController();
    const refresh = () => {
      if (document.visibilityState !== "visible" || lock.current) return;
      api<Conversation>(`/public/assistant/conversations/${conversation.id}`, {signal:controller.signal})
        .then(({data}) => { if (!controller.signal.aborted) setConversation(data); })
        .catch(failure => { if (!controller.signal.aborted) { setError(errorMessage(failure)); if (failure instanceof ApiError && [401,404].includes(failure.status)) setConversation(undefined); } });
    };
    const timer = window.setInterval(refresh, 10_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [open, conversation?.id]);
  function close() { setOpen(false); trigger.current?.focus(); }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const message = String(new FormData(form).get("message") ?? "").trim();
    if (!message) return;
    const path = "/public/assistant/conversations" + (conversation ? `/${conversation.id}/messages` : "");
    const body = conversation ? {message} : {message, locale, page_url:window.location.pathname};
    const signature = JSON.stringify({path, body});
    if (attempt.current?.signature !== signature) attempt.current = {signature, key:crypto.randomUUID()};
    lock.current = true; setBusy(true); setError("");
    try {
      if (conversation) {
        const {data} = await api<Message>(path, {method:"POST", body, idempotencyKey:attempt.current.key});
        setConversation(current => current && {...current, messages:[...current.messages, data]});
      } else {
        const {data} = await api<Conversation>(path, {method:"POST", body, idempotencyKey:attempt.current.key});
        setConversation(data);
      }
      attempt.current = undefined; form.reset();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <>
    <button ref={trigger} className="live-assistant" type="button" aria-label={nl ? "Assistent openen" : "Open assistant"} aria-expanded={open} aria-controls="public-assistant" onClick={() => open ? close() : setOpen(true)}><MessageCircle size={24} aria-hidden="true" /></button>
    {open && <section id="public-assistant" className="public-assistant" role="dialog" aria-modal="false" aria-label={`${pwaBrandName} assistant`} onKeyDown={event => {if (event.key === "Escape") close();}}>
      <header><strong>{pwaBrandName}</strong><button type="button" aria-label={nl ? "Sluiten" : "Close"} onClick={close}><X size={20} /></button></header>
      <p>{nl ? "Stel je vraag. Ons team beoordeelt je bericht." : "Ask your question. Our team will review your message."}</p>
      <div role="log" aria-live="polite">{conversation?.messages.map(message => <p key={message.id}><strong>{message.from === "visitor" ? (nl ? "Jij" : "You") : pwaBrandName}: </strong>{message.body}</p>)}</div>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={send}><label>{nl ? "Je bericht" : "Your message"}<textarea ref={input} name="message" required maxLength={2000} rows={3} disabled={busy || conversation?.status === "closed"} /></label><button className="button button-dark" disabled={busy || conversation?.status === "closed"}>{nl ? "Versturen" : "Send"}</button></form>
    </section>}
  </>;
}
