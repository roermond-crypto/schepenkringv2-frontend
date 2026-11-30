"use client";

import {FilterPanel} from "./filter-panel";
import { MessageSquare, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api, ApiError } from "../api-client";
import { MessageEvidence, type EvidenceMessage } from "./mail-evidence";
import { InboxScopeFilters } from "./inbox-scope-filters";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { CaseAgenda } from "./viewing-flow";
import { ContractStudio } from "./contract-studio";
import { CaseOffers } from "./deal-workspace";
import { InboxReplies } from "./inbox-replies";
import { MailReview, MailboxHealth } from "./mail-review";
import { translate, translator, type Locale, type Translation } from "../i18n";
import { term } from "../i18n-terms";

type Conversation = { id: string; subject: string | null; channel: string; status: string; unread: number; review_status?: string | null; communication_mode?: string; case_id?: string | null };
type Message = EvidenceMessage;
const filters: [Translation, string][] = [
  [{ nl: "Alles", en: "All", de: "Alle" }, ""],
  [{ nl: "Ongelezen", en: "Unread", de: "Ungelesen" }, "unread=1"],
  [{ nl: "Chat", en: "Chat", de: "Chat" }, "channel=site_chat"],
  [{ nl: "E-mail", en: "Email", de: "E-Mail" }, "channel=email"],
  [{ nl: "Aan mij toegewezen", en: "Assigned to me", de: "Mir zugewiesen" }, "view=assigned"],
  [{ nl: "Te beoordelen", en: "Needs review", de: "Zu prüfen" }, "review_status=needs_review"],
  [{ nl: "Niet toegewezen", en: "Unassigned", de: "Nicht zugewiesen" }, "view=unassigned"],
  [{ nl: "Actie nodig", en: "Needs action", de: "Aktion nötig" }, "view=needs_action"],
];
const untitled: Translation = { nl: "Gesprek zonder onderwerp", en: "Untitled conversation", de: "Gespräch ohne Betreff" };

export function AdminNotificationList({ locale }: { locale: Locale }) {
  const notifications = useApi<Conversation[]>("/conversations?unread=1&limit=5");
  const unread = notifications.result?.data.slice(0, 5);
  return <ApiState error={notifications.error} retry={notifications.reload}>
    {unread && (unread.length ? <ul className="admin-demo-list">
      {unread.map((item) => <li key={item.id}>
        <Link href={"/" + locale + "/dashboard/chat?conversation=" + encodeURIComponent(item.id)}><strong>{item.subject || translate(locale, untitled)}</strong></Link><span>{term(locale, "channel", item.channel)}</span>
      </li>)}
    </ul> : <p>{translate(locale, { nl: "Geen ongelezen berichten.", en: "No unread messages.", de: "Keine ungelesenen Nachrichten." })}</p>)}
  </ApiState>;
}

export function AdminInbox({ locale = "en" }: { locale?: Locale }) {
  return <Suspense fallback={<ApiState />}><InboxFromLink locale={locale} /></Suspense>;
}

function InboxFromLink({ locale }: { locale: Locale }) {
  const conversation = useSearchParams().get("conversation");
  const caseId = useSearchParams().get("case_id");
  const linked = conversation && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(conversation) ? conversation : undefined;
  const linkedCase = caseId && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(caseId) ? caseId : undefined;
  return <InboxContents key={`${linked}:${linkedCase}`} linked={linked} linkedCase={linkedCase} locale={locale} />;
}

function InboxContents({ linked, linkedCase, locale }: { linked?: string; linkedCase?: string; locale: Locale }) {
  const { account } = useSession();
  const [filter, setFilter] = useState("");
  const [scopeFilters, setScopeFilters] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState(linked);
  const [search, setSearch] = useState("");
  const params = new URLSearchParams(filter);
  new URLSearchParams(scopeFilters).forEach((value, key) => params.set(key, value));
  params.set("limit", "25");
  const { scope_type, scope_id } = account.active_context;
  if (scope_id && scope_type === "location") params.set("location_id", scope_id);
  if (scope_id && scope_type === "case") params.set("case_id", scope_id);
  else if (linkedCase) params.set("case_id", linkedCase);
  if (cursor) params.set("cursor", cursor);
  const t = translator(locale);
  const subject = (item: Conversation) => item.subject || t(untitled);
  const visible = (items: Conversation[]) => items.filter(item => subject(item).toLowerCase().includes(search.toLowerCase()));
  const state = useApi<Conversation[]>("/conversations" + (params.size ? "?" + params : ""));
  const meta = state.result?.meta;
  const openedCase = useRef(false);
  useEffect(() => {
    if (linkedCase && !openedCase.current && state.result?.data.length) {
      openedCase.current = true;
      setSelected(state.result.data[0].id);
    }
  }, [linkedCase, state.result]);

  return <div className="admin-panel admin-chat" data-thread-open={!!selected}>
    <section className="admin-chat-inbox" aria-label={t({ nl: "Inbox", en: "Inbox", de: "Posteingang" })}>
      <FilterPanel><label className="reference-inbox-search"><Search size={16} aria-hidden="true"/><input aria-label={t({ nl: "Gesprekken op deze pagina zoeken", en: "Search conversations on this page", de: "Gespräche auf dieser Seite suchen" })} type="search" placeholder={t({ nl: "Gesprekken zoeken…", en: "Search conversations…", de: "Gespräche suchen…" })} value={search} onChange={event=>setSearch(event.target.value)} /></label>
      <div className="admin-chat-filters" role="group" aria-label={t({ nl: "Gesprekken filteren", en: "Filter conversations", de: "Gespräche filtern" })}>
        {filters.map(([label, value]) => <button type="button" key={value} aria-pressed={filter === value}
          onClick={() => { setFilter(value); setCursor(null); setSelected(undefined); }}>{t(label)}</button>)}
      </div></FilterPanel>
      <InboxScopeFilters locale={locale} value={scopeFilters} onChange={value => {setScopeFilters(value); setCursor(null);}} />
      <MailboxHealth locale={locale} />
      <ApiState error={state.error} retry={state.reload}>
        {state.result && <>
          {visible(state.result.data).length ? <ul className="admin-conversation-list">
            {visible(state.result.data).map((item) => <li key={item.id}>
              <button type="button" aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
                <strong>{subject(item)}</strong>
                <span>{term(locale, "channel", item.channel)} · {term(locale, "conversationStatus", item.status)}{item.unread ? " · " + t({ nl: "Ongelezen", en: "Unread", de: "Ungelesen" }) : ""}</span>
              </button>
            </li>)}
          </ul> : <AdminEmpty>{t({ nl: "Geen gesprekken gevonden met dit filter.", en: "No conversations match this filter.", de: "Keine Gespräche für diesen Filter gefunden." })}</AdminEmpty>}
          {(meta?.prev_cursor || meta?.next_cursor) && <div className="workspace-actions">
            <button className="admin-plain-button" type="button" disabled={!meta?.prev_cursor}
              onClick={() => setCursor(meta?.prev_cursor ?? null)}>{t({ nl: "Vorige", en: "Previous", de: "Zurück" })}</button>
            <button className="admin-plain-button" type="button" disabled={!meta?.next_cursor}
              onClick={() => setCursor(meta?.next_cursor ?? null)}>{t({ nl: "Volgende", en: "Next", de: "Weiter" })}</button>
          </div>}
        </>}
      </ApiState>
    </section>
    {selected ? <div className="inbox-thread-pane"><button className="inbox-back" type="button" onClick={() => setSelected(undefined)}>{t({ nl: "Terug naar inbox", en: "Back to inbox", de: "Zurück zum Posteingang" })}</button><ConversationThread key={selected} id={selected} locale={locale} onRead={state.reload} /></div> : <div className="admin-chat-detail">
      <span><MessageSquare size={28} aria-hidden="true" /></span><h2>{t({ nl: "Kies een gesprek", en: "Select a conversation", de: "Gespräch auswählen" })}</h2>
      <p>{t({ nl: "Kies links een gesprek om de berichten te bekijken.", en: "Choose a conversation from the inbox to see its messages.", de: "Wählen Sie links ein Gespräch, um die Nachrichten zu sehen." })}</p>
    </div>}
  </div>;
}

function ConversationThread({ id, locale, onRead }: { id: string; locale: Locale; onRead: () => void }) {
  const { account } = useSession();
  const state = useApi<Conversation & { messages: Message[] }>("/conversations/" + encodeURIComponent(id));
  const thread = state.result?.data;
  const [reviewSource, setReviewSource] = useState<EvidenceMessage>();
  const [before, setBefore] = useState<string>();
  const older = useApi<Message[]>(before ? "/conversations/" + encodeURIComponent(id) + "/messages?before=" + encodeURIComponent(before) : null);
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<Error>();
  const [body, setBody] = useState("");
  const locked = useRef(false);
  const pending = useRef<{body: string; key: string} | null>(null);
  const nl = locale === "nl";
  async function post() {
    if (locked.current || !body.trim()) return;
    locked.current = true; setBusy(true); setFault(undefined);
    if (pending.current?.body !== body) pending.current = {body, key: crypto.randomUUID()};
    try {await api("/conversations/" + id + "/messages", {method: "POST", body: {body}, idempotencyKey: pending.current.key}); pending.current = null; setBody(""); setBefore(undefined); state.reload();}
    catch (error) {setFault(error instanceof Error ? error : new Error(String(error))); if (error instanceof ApiError && error.status < 500) pending.current = null;}
    finally {locked.current = false; setBusy(false);}
  }
  async function markRead() {
    const latest = thread?.messages.at(-1); if (!latest || locked.current) return;
    locked.current = true; setBusy(true); setFault(undefined);
    try {await api("/conversations/" + id + "/read-state", {method: "PATCH", body: {read_cursor: latest.id}, idempotencyKey: crypto.randomUUID()}); state.reload(); onRead();}
    catch (error) {setFault(error instanceof Error ? error : new Error(String(error)));} finally {locked.current = false; setBusy(false);}
  }
  const messages = before ? older.result?.data : thread?.messages;
  return <section className="admin-thread" aria-label="Conversation">
    <ApiState error={state.error} retry={state.reload}>
      {thread && <>
        <h2>{thread.subject || "Untitled conversation"}</h2>
        <AdminStatus value={thread.status} />
        {thread.review_status === "needs_review" && <p role="status">{nl ? "Menselijke beoordeling vereist. Koppel eerst de juiste koper en advertentie." : "Human review required. Match the buyer and listing before replying."}</p>}
        {thread.communication_mode === "broker_review_before_send" && <p>{nl ? "Berichten vereisen beoordeling door de makelaar." : "Messages require broker review before delivery."}</p>}
        {!!thread.unread && thread.messages.length > 0 && <button type="button" disabled={busy} onClick={() => void markRead()}>{nl ? "Markeren als gelezen" : "Mark as read"}</button>}
        {thread.case_id && <details className="deal-context"><summary>{nl ? "Dossier, biedingen en volgende stap" : "Case, offers and next step"}</summary><CaseOffers caseId={thread.case_id} locale={locale} /><CaseAgenda caseId={thread.case_id} locale={locale} /></details>}
        {thread.case_id && account.capabilities.includes("contracts.view") && <details><summary>{locale === "nl" ? "Contracten" : "Contracts"}</summary><ContractStudio locale={locale} caseId={thread.case_id} /></details>}
        {before && <button type="button" onClick={() => setBefore(undefined)}>{nl ? "Nieuwste berichten" : "Latest messages"}</button>}
        <div className={thread.review_status === "needs_review" ? "mail-review-layout" : undefined}><div className="mail-originals">{thread.review_status === "needs_review" && reviewSource && <section className="mail-attachment"><h3>{nl ? "Originele bron van deze suggestie" : "Original source for this suggestion"}</h3><MessageEvidence message={reviewSource} locale={locale} /></section>}<ApiState error={older.error} retry={older.reload}>{messages ? messages.length ? <ol className="admin-thread-messages">
          {messages.filter(message => thread.review_status !== "needs_review" || message.id !== reviewSource?.id).map((message) => <li key={message.id}
            data-outbound={message.direction === "outbound" || String(message.author_id) === String(account.id)}>
            <MessageEvidence message={message} locale={locale} />
            {message.created_at && <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time>}
          </li>)}
        </ol> : <AdminEmpty>No readable messages.</AdminEmpty> : undefined}</ApiState>
        {!!messages?.length && <button type="button" onClick={() => setBefore(messages[0].id)}>{nl ? "Oudere berichten" : "Older messages"}</button>}
        </div>{thread.review_status === "needs_review" && <MailReview id={id} locale={locale} onSource={setReviewSource} resolved={() => {state.reload(); onRead();}} />}</div>
        {thread.channel === "site_chat" && account.capabilities.includes("messages.send") && <form className="deal-form" onSubmit={event => {event.preventDefault(); void post();}}>
          <label>{nl ? "Bericht" : "Message"}<textarea value={body} onChange={event => setBody(event.target.value)} required maxLength={5000} rows={4} /></label><button disabled={busy || !body.trim()}>{nl ? "Bericht verzenden" : "Send message"}</button>
        </form>}
        {thread.channel === "email" && thread.case_id && thread.review_status === "matched" && <InboxReplies id={id} locale={locale} onSent={state.reload} />}
        {fault && <ApiState error={fault} retry={() => {setFault(undefined); state.reload();}} />}
      </>}
    </ApiState>
  </section>;
}
