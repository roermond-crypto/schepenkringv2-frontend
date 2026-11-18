"use client";

import { useState, type FormEvent } from "react";
import { mutation } from "../api-client";
import { AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { datetime, Feedback, tr, useOfficeAction, type Locale } from "./ai-office";

type Message = { id: string; direction: string; text: string | null; created_at: string | null };
type Conversation = { subject: string | null; messages: Message[] };
type Draft = { id: string; subject: string; body: string; status: string; version: number; language: string };

export function OfficeReplyReview({ id, locale }: { id: string; locale: Locale }) {
  const t = tr(locale);
  const path = "/conversations/" + encodeURIComponent(id);
  const thread = useApi<Conversation>(path);
  const drafts = useApi<Draft[]>(path + "/reply-drafts");
  const conversation = thread.result?.data;
  return <div className="office-columns">
    <section><h4>{t("Source conversation", "Brongesprek")}</h4>
      <ApiState error={thread.error} retry={thread.reload}>{conversation && <>
        <p>{conversation.subject}</p>
        {conversation.messages.filter(message => message.direction === "inbound").slice(-5).map(message => <details key={message.id}>
          <summary>{datetime(message.created_at, locale)}</summary><p className="office-plain-text">{message.text ?? t("No plain text.", "Geen platte tekst.")}</p>
        </details>)}
      </>}</ApiState>
    </section>
    <section><h4>{t("Prepared replies", "Voorbereide antwoorden")}</h4>
      <ApiState error={drafts.error} retry={drafts.reload}>{drafts.result && (drafts.result.data.some(draft => ["draft", "approved"].includes(draft.status))
        ? drafts.result.data.filter(draft => ["draft", "approved"].includes(draft.status)).map(draft =>
          <DraftForm key={draft.id + ":" + draft.version} draft={draft} locale={locale} reload={drafts.reload} />)
        : <p>{t("There are no pending drafts.", "Er zijn geen openstaande conceptantwoorden.")}</p>)}</ApiState>
    </section>
  </div>;
}

function DraftForm({ draft, locale, reload }: { draft: Draft; locale: Locale; reload: () => void }) {
  const t = tr(locale);
  const action = useOfficeAction();
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const changed = subject !== draft.subject || body !== draft.body;
  const path = "/reply-drafts/" + encodeURIComponent(draft.id);
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void action.perform(() => mutation(path, "PATCH", { subject, body }, draft.version), reload);
  };
  return <details className="office-detail">
    <summary>{draft.subject} · {draft.language.toUpperCase()} · <AdminStatus value={draft.status} /></summary>
    {draft.status === "draft" ? <form className="office-fields" onSubmit={save}>
      <label>{t("Subject", "Onderwerp")}<input value={subject} onChange={event => setSubject(event.target.value)} required maxLength={200} /></label>
      <label>{t("Message", "Bericht")}<textarea value={body} onChange={event => setBody(event.target.value)} required rows={6} maxLength={20000} /></label>
      <div className="office-toolbar">
        <button disabled={!changed || action.busy}>{t("Save draft", "Concept opslaan")}</button>
        <button type="button" disabled={changed || action.busy} onClick={() => void action.perform(() => mutation(path + "/approve", "POST", {}, draft.version), reload)}>
          {t("Approve draft for later sending", "Concept goedkeuren voor latere verzending")}</button>
      </div>
    </form> : <p className="office-plain-text">{draft.body}</p>}
    <Feedback fault={action.fault} locale={locale} reload={reload} />
  </details>;
}
