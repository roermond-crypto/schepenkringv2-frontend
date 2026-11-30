"use client";

import {useEffect, useRef, useState, type FormEvent} from "react";
import type {EvidenceMessage} from "./mail-evidence";
import {api, ApiError} from "../api-client";
import {ApiState, useApi} from "./api-state";
import {useSession} from "./session-workspace";
import {cents} from "./deal-workspace";
import type { Locale } from "../i18n";


type Review = {conversation_id: string; message?: EvidenceMessage | null; extraction: {fields: unknown; confidence: number | null; evidence: unknown; model: string; status: string} | null; candidates: {entity_type: string; entity_id: string; confidence: number; status: string}[]};
type Listing = {id: string; title: string; status: string; asking_price_minor: number | null; currency: string};

export function MailReview({id, locale, resolved, onSource}: {id: string; locale: Locale; resolved: () => void; onSource?: (message: EvidenceMessage | undefined) => void}) {
  const queue = useApi<Review[]>("/mail-intake/review");
  const [cursor, setCursor] = useState<string | null>(null);
  const listings = useApi<Listing[]>("/listings?limit=25" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""));
  const [listing, setListing] = useState("");
  const [decision, setDecision] = useState("link");
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<unknown>();
  const pending = useRef<{payload: string; key: string} | null>(null);
  const lock = useRef(false);
  const nl = locale === "nl";
  const item = queue.result?.data.find(row => row.conversation_id === id);
  useEffect(() => {onSource?.(item?.message ?? undefined);}, [item?.message, onSource]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (lock.current) return;
    lock.current = true; setBusy(true); setFault(undefined);
    try {
      const form = new FormData(event.currentTarget);
      const amount = String(form.get("amount") ?? "");
      const body = decision === "reject" ? {action: "reject", reason: form.get("reason")} : {action: "link", listing_id: listing, buyer_email: form.get("buyer_email"), buyer_name: form.get("buyer_name"), intent: form.get("intent"), ...(amount ? {offer: {amount_minor: cents(amount), currency: "EUR"}} : {})};
      const payload = JSON.stringify(body);
      if (pending.current?.payload !== payload) pending.current = {payload, key: crypto.randomUUID()};
      await api("/mail-intake/" + encodeURIComponent(id) + "/resolve", {method: "POST", body, idempotencyKey: pending.current.key}); pending.current = null; resolved();
    } catch (error) {setFault(error); if (error instanceof ApiError && error.status < 500) pending.current = null;}
    finally {lock.current = false; setBusy(false);}
  }
  return <section className="deal-replies" aria-label={nl ? "E-mail beoordelen" : "Review incoming email"}><h3>{nl ? "Controleer de suggestie" : "Review the suggestion"}</h3>
    <ApiState error={queue.error} retry={queue.reload}>{queue.result && (item ? <>
      <p>{nl ? "Vergelijk de gegevens met het originele bericht en de bijlagen. Een afzender van een marktplaats is niet automatisch de koper." : "Compare these fields with the original email and attachments. A marketplace sender is not automatically the buyer."}</p>
      {item.extraction ? <div className="mail-extraction"><p className="mail-confidence">{nl ? "Betrouwbaarheid" : "Confidence"}: <strong>{item.extraction.confidence === null ? "—" : Math.round(item.extraction.confidence * 100) + "%"}</strong> · {item.extraction.status.replaceAll("_", " ")}</p><h4>{nl ? "Voorgestelde gegevens" : "Suggested details"}</h4><EvidenceFields value={item.extraction.fields} locale={locale} /><h4>{nl ? "Bronverwijzingen" : "Source evidence"}</h4><EvidenceFields value={item.extraction.evidence} locale={locale} /><details><summary>{nl ? "Alle extractiegegevens" : "All extraction details"}</summary><pre>{JSON.stringify(item.extraction, null, 2)}</pre></details></div> : <p>{nl ? "Geen extractie beschikbaar. Controleer de bronnen en vul de geverifieerde gegevens in." : "No extraction available. Review the sources and enter verified details."}</p>}
      <form className="deal-form" onSubmit={event => void submit(event)}>
        <label>{nl ? "Beslissing" : "Decision"}<select value={decision} onChange={event => setDecision(event.target.value)}><option value="link">{nl ? "Koper en advertentie koppelen" : "Match buyer and listing"}</option><option value="reject">{nl ? "Suggestie afwijzen" : "Reject suggestion"}</option></select></label>
        {decision === "link" ? <>
          <ApiState error={listings.error} retry={listings.reload}>{listings.result && <>
            <label>{nl ? "Jachtadvertentie" : "Yacht listing"}<select value={listing} required onChange={event => setListing(event.target.value)}><option value="">{nl ? "Kies de geverifieerde advertentie" : "Choose the verified listing"}</option>{listings.result.data.map(row => <option key={row.id} value={row.id}>{row.title} · {row.status}{row.asking_price_minor !== null ? " · " + new Intl.NumberFormat(locale, {style: "currency", currency: row.currency}).format(row.asking_price_minor / 100) : ""}{item.candidates.some(candidate => candidate.entity_type === "listing" && candidate.entity_id === row.id) ? " · Suggested" : ""}</option>)}</select></label>
            <div className="workspace-actions"><button type="button" disabled={!listings.result.meta?.prev_cursor} onClick={() => {setCursor(listings.result?.meta?.prev_cursor ?? null); setListing("");}}>{nl ? "Vorige advertenties" : "Previous listings"}</button><button type="button" disabled={!listings.result.meta?.next_cursor} onClick={() => {setCursor(listings.result?.meta?.next_cursor ?? null); setListing("");}}>{nl ? "Volgende advertenties" : "Next listings"}</button></div>
          </>}</ApiState>
          <label>{nl ? "Naam koper" : "Buyer name"}<input name="buyer_name" required maxLength={120} /></label><label>{nl ? "Geverifieerd e-mailadres koper" : "Verified buyer email"}<input name="buyer_email" type="email" required /></label>
          <label>{nl ? "Aanvraag" : "Inquiry intent"}<select name="intent"><option value="information">{nl ? "Informatie" : "Information"}</option><option value="viewing">{nl ? "Bezichtiging" : "Viewing request"}</option><option value="offer">{nl ? "Bod" : "Offer"}</option></select></label>
          <label>{nl ? "Geverifieerd voorgesteld bedrag (EUR, optioneel)" : "Verified proposed amount (EUR, optional)"}<input name="amount" type="number" min="1" max="999999999.99" step="0.01" /></label>
          <p>{nl ? "Een bedrag blijft een voorstel en vereist afzonderlijke bevestiging." : "An amount remains proposed and requires separate confirmation."}</p>
          <label><input type="checkbox" required /> {nl ? "Ik heb koper, advertentie en bedrag aan de bronnen getoetst." : "I checked the buyer, listing and amount against the evidence."}</label>
        </> : <label>{nl ? "Reden" : "Reason"}<textarea name="reason" maxLength={500} required /></label>}
        <button disabled={busy || (decision === "link" && !listing)}>{nl ? "Beoordeling bevestigen" : "Confirm review"}</button>
      </form>
    </> : <p>{nl ? "Dit bericht staat niet meer in de wachtrij. Vernieuw het gesprek." : "This message is no longer in the review queue. Reload the conversation."}</p>)}</ApiState>
    {!!fault && <ApiState error={fault} retry={() => {setFault(undefined); queue.reload();}} />}
  </section>;
}

function EvidenceFields({value, locale}: {value: unknown; locale: Locale}) {
  if (value === null || value === undefined) return <span>—</span>;
  if (Array.isArray(value)) return <ul>{value.map((item, index) => <li key={index}><EvidenceFields value={item} locale={locale} /></li>)}</ul>;
  if (typeof value === "object") return <dl className="mail-evidence-fields">{Object.entries(value).map(([key, item]) => <div key={key}><dt>{key === "amount_minor" ? locale === "nl" ? "Voorgesteld bedrag" : "Proposed amount" : key.replaceAll("_", " ")}</dt><dd>{key === "amount_minor" && typeof item === "number" ? (item / 100).toLocaleString(locale, {minimumFractionDigits: 2, maximumFractionDigits: 2}) : <EvidenceFields value={item} locale={locale} />}</dd></div>)}</dl>;
  return <span>{String(value)}</span>;
}

export function MailboxHealth({locale}: {locale: Locale}) {
  const {platformAdmin} = useSession();
  const state = useApi<{id: string; address: string; status: string; webhook_configured: boolean; last_health_at: string | null; last_error_code: string | null}[]>(platformAdmin ? "/mailboxes" : null);
  if (!platformAdmin) return null;
  return <details className="workspace-panel"><summary>{locale === "nl" ? "Status van e-mailverbindingen" : "Mail connection health"}</summary><ApiState error={state.error} retry={state.reload}>{state.result && <>
    {!state.result.data.length && <p>{locale === "nl" ? "Geen mailboxen ingesteld." : "No mailboxes configured."}</p>}
    {state.result.data.map(mailbox => <article key={mailbox.id}><strong>{mailbox.address}</strong><p>{mailbox.status} · {mailbox.webhook_configured ? "Webhook configured" : "Webhook pending"} · {mailbox.last_health_at ? new Date(mailbox.last_health_at).toLocaleString(locale) : "Not verified"}</p>{mailbox.last_error_code && <p role="status">{mailbox.last_error_code}</p>}</article>)}
  </>}</ApiState></details>;
}
