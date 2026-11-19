"use client";

import { MessageSquare, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { api, ApiError, signedApiPath } from "../api-client";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { CaseAgenda } from "./viewing-flow";
import { ContractStudio } from "./contract-studio";
import { CaseOffers } from "./deal-workspace";
import { InboxReplies } from "./inbox-replies";
import { ScreenshotThreadActions } from "./screenshot-actions";
import { MailReview, MailboxHealth } from "./mail-review";

type Conversation = { id: string; subject: string | null; channel: string; status: string; unread: number; review_status?: string | null; communication_mode?: string; case_id?: string | null };
type Attachment = {id: string; filename: string; scan_status: string; bytes: number};
type Message = { id: string; direction: string; author_id: string | number | null; text: string | null; created_at: string | null; channel?: string; subject?: string; from?: {name?: string; address?: string} | null; to?: unknown; status?: string; attachments?: Attachment[] };
const filters = [
  ["All", ""], ["Unread", "unread=1"], ["Chat", "channel=site_chat"], ["Email", "channel=email"], ["Assigned to me", "view=assigned"], ["Needs review", "review_status=needs_review"],
];

export function AdminNotificationList({ locale }: { locale: "en" | "nl" }) {
  const notifications = useApi<Conversation[]>("/conversations?unread=1&limit=5");
  const unread = notifications.result?.data.slice(0, 5);
  return <ApiState error={notifications.error} retry={notifications.reload}>
    {unread && (unread.length ? <ul className="admin-demo-list">
      {unread.map((item) => <li key={item.id}>
        <Link href={"/" + locale + "/dashboard/chat?conversation=" + encodeURIComponent(item.id)}><strong>{item.subject || (locale === "nl" ? "Gesprek zonder onderwerp" : "Untitled conversation")}</strong></Link><span>{item.channel.replaceAll("_", " ")}</span>
      </li>)}
    </ul> : <p>{locale === "nl" ? "Geen ongelezen berichten." : "No unread messages."}</p>)}
  </ApiState>;
}

export function AdminInbox({ locale = "en" }: { locale?: "en" | "nl" }) {
  return <Suspense fallback={<ApiState />}><InboxFromLink locale={locale} /></Suspense>;
}

function InboxFromLink({ locale }: { locale: "en" | "nl" }) {
  const conversation = useSearchParams().get("conversation");
  const linked = conversation && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(conversation) ? conversation : undefined;
  return <InboxContents key={linked} linked={linked} locale={locale} />;
}

function InboxContents({ linked, locale }: { linked?: string; locale: "en" | "nl" }) {
  const { account } = useSession();
  const [filter, setFilter] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState(linked);
  const [search, setSearch] = useState("");
  const params = new URLSearchParams(filter);
  const { scope_type, scope_id } = account.active_context;
  if (scope_id && scope_type === "location") params.set("location_id", scope_id);
  if (scope_id && scope_type === "case") params.set("case_id", scope_id);
  if (cursor) params.set("cursor", cursor);
  const state = useApi<Conversation[]>("/conversations" + (params.size ? "?" + params : ""));
  const meta = state.result?.meta;

  return <div className="admin-panel admin-chat">
    <section className="admin-chat-inbox" aria-label="Inbox">
      <label className="reference-inbox-search"><Search size={16} aria-hidden="true"/><input aria-label={locale === "nl" ? "Gesprekken op deze pagina zoeken" : "Search conversations on this page"} type="search" placeholder={locale === "nl" ? "Gesprekken zoeken…" : "Search conversations…"} value={search} onChange={event=>setSearch(event.target.value)} /></label>
      <div className="admin-chat-filters" role="group" aria-label="Filter conversations">
        {filters.map(([label, value]) => <button type="button" key={value} aria-pressed={filter === value}
          onClick={() => { setFilter(value); setCursor(null); setSelected(undefined); }}>{label}</button>)}
      </div>
      <MailboxHealth locale={locale} />
      <ApiState error={state.error} retry={state.reload}>
        {state.result && <>
          {state.result.data.filter(item=>(item.subject || "Untitled conversation").toLowerCase().includes(search.toLowerCase())).length ? <ul className="admin-conversation-list">
            {state.result.data.filter(item=>(item.subject || "Untitled conversation").toLowerCase().includes(search.toLowerCase())).map((item) => <li key={item.id}>
              <button type="button" aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
                <strong>{item.subject || "Untitled conversation"}</strong>
                <span>{item.channel.replaceAll("_", " ")} · {item.status}{item.unread ? " · Unread" : ""}</span>
              </button>
            </li>)}
          </ul> : <AdminEmpty>No conversations match this filter.</AdminEmpty>}
          {(meta?.prev_cursor || meta?.next_cursor) && <div className="workspace-actions">
            <button className="admin-plain-button" type="button" disabled={!meta?.prev_cursor}
              onClick={() => setCursor(meta?.prev_cursor ?? null)}>Previous</button>
            <button className="admin-plain-button" type="button" disabled={!meta?.next_cursor}
              onClick={() => setCursor(meta?.next_cursor ?? null)}>Next</button>
          </div>}
        </>}
      </ApiState>
    </section>
    {selected ? <ConversationThread key={selected} id={selected} locale={locale} onRead={state.reload} /> : <div className="admin-chat-detail">
      <span><MessageSquare size={28} aria-hidden="true" /></span><h2>Select a conversation</h2>
      <p>Choose a conversation from the inbox to see its messages.</p>
    </div>}
  </div>;
}

function ConversationThread({ id, locale, onRead }: { id: string; locale: "en" | "nl"; onRead: () => void }) {
  const { account } = useSession();
  const state = useApi<Conversation & { messages: Message[] }>("/conversations/" + encodeURIComponent(id));
  const thread = state.result?.data;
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
        {account.capabilities.includes("messages.send") && <ScreenshotThreadActions conversationId={id}/>}
        {thread.review_status === "needs_review" && <p role="status">{nl ? "Menselijke beoordeling vereist. Koppel eerst de juiste koper en advertentie." : "Human review required. Match the buyer and listing before replying."}</p>}
        {thread.communication_mode === "broker_review_before_send" && <p>{nl ? "Berichten vereisen beoordeling door de makelaar." : "Messages require broker review before delivery."}</p>}
        {!!thread.unread && thread.messages.length > 0 && <button type="button" disabled={busy} onClick={() => void markRead()}>{nl ? "Markeren als gelezen" : "Mark as read"}</button>}
        {thread.case_id && <details className="deal-context"><summary>{nl ? "Dossier, biedingen en volgende stap" : "Case, offers and next step"}</summary><CaseOffers caseId={thread.case_id} locale={locale} /><CaseAgenda caseId={thread.case_id} locale={locale} /></details>}
        {thread.case_id && account.capabilities.includes("contracts.view") && <details><summary>{locale === "nl" ? "Contracten" : "Contracts"}</summary><ContractStudio locale={locale} caseId={thread.case_id} /></details>}
        {before && <button type="button" onClick={() => setBefore(undefined)}>{nl ? "Nieuwste berichten" : "Latest messages"}</button>}
        <ApiState error={older.error} retry={older.reload}>{messages ? messages.length ? <ol className="admin-thread-messages">
          {messages.map((message) => <li key={message.id}
            data-outbound={message.direction === "outbound" || String(message.author_id) === String(account.id)}>
            <div className="deal-message-meta">{message.channel?.replaceAll("_", " ")} · {message.status}{message.from?.address && <details><summary>{nl ? "E-mailgegevens" : "Email details"}</summary><p>{nl ? "Van" : "From"}: {message.from.name} {message.from.address}</p><p>{message.subject}</p>{!!message.to && <pre>{JSON.stringify(message.to, null, 2)}</pre>}</details>}</div>
            <p>{message.text || "No plain-text content"}</p>
            <div className="deal-attachments">{message.attachments?.map(attachment => <AttachmentDownload key={attachment.id} messageId={message.id} attachment={attachment} locale={locale} />)}</div>
            {message.created_at && <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time>}
          </li>)}
        </ol> : <AdminEmpty>No readable messages.</AdminEmpty> : undefined}</ApiState>
        {!!messages?.length && <button type="button" onClick={() => setBefore(messages[0].id)}>{nl ? "Oudere berichten" : "Older messages"}</button>}
        {thread.channel === "site_chat" && account.capabilities.includes("messages.send") && <form className="deal-form" onSubmit={event => {event.preventDefault(); void post();}}>
          <label>{nl ? "Bericht" : "Message"}<textarea value={body} onChange={event => setBody(event.target.value)} required maxLength={5000} rows={4} /></label><button disabled={busy || !body.trim()}>{nl ? "Bericht verzenden" : "Send message"}</button>
        </form>}
        {thread.channel === "email" && thread.case_id && thread.review_status === "matched" && <InboxReplies id={id} locale={locale} onSent={state.reload} />}
        {thread.review_status === "needs_review" && <MailReview id={id} locale={locale} resolved={() => {state.reload(); onRead();}} />}
        {fault && <ApiState error={fault} retry={() => {setFault(undefined); state.reload();}} />}
      </>}
    </ApiState>
  </section>;
}

function AttachmentDownload({messageId, attachment, locale}: {messageId: string; attachment: Attachment; locale: "en" | "nl"}) {
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<Error>();
  async function download() {
    setBusy(true); setFault(undefined);
    try {
      const path = "/messages/" + encodeURIComponent(messageId) + "/attachments/" + encodeURIComponent(attachment.id);
      const {data} = await api<{download_url: string}>(path);
      const response = await fetch(signedApiPath(data.download_url, path + "/download"), {credentials: "same-origin", cache: "no-store"});
      if (!response.ok) throw new ApiError(response.status, "DOWNLOAD_FAILED", "Attachment download failed.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a"); link.href = url; link.download = attachment.filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {setFault(error instanceof Error ? error : new Error(String(error)));} finally {setBusy(false);}
  }
  return <div><button type="button" disabled={busy || attachment.scan_status !== "clean"} onClick={() => void download()}>{attachment.filename} · {Math.ceil(attachment.bytes / 1024)} KB{attachment.scan_status !== "clean" ? locale === "nl" ? " · Scan in behandeling" : " · Scan pending" : ""}</button>{fault && <ApiState error={fault} />}</div>;
}
