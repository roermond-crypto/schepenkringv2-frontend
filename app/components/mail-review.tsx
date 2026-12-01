"use client";

import { Select } from "./ui-select";
import {useEffect, useRef, useState, type FormEvent} from "react";
import type {EvidenceMessage} from "./mail-evidence";
import {api, ApiError} from "../api-client";
import {ApiState, useApi} from "./api-state";
import {useSession} from "./session-workspace";
import {cents} from "./deal-workspace";
import { translator, type Locale } from "../i18n";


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
  const t = translator(locale);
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
  return <section className="inbox-review-panel" aria-label={t({nl: "E-mail beoordelen", en: "Review incoming email", de: "E-Mail prüfen", fr: "Vérifier l’e-mail entrant"})}><h3>{t({nl: "Controleer de suggestie", en: "Review the suggestion", de: "Vorschlag prüfen", fr: "Vérifier la suggestion"})}</h3>
    <ApiState error={queue.error} retry={queue.reload}>{queue.result && (item ? <>
      <p>{t({nl: "Vergelijk de gegevens met het originele bericht en de bijlagen. Een afzender van een marktplaats is niet automatisch de koper.", en: "Compare these fields with the original email and attachments. A marketplace sender is not automatically the buyer.", de: "Vergleichen Sie die Angaben mit der Original-E-Mail und den Anhängen. Ein Marktplatz-Absender ist nicht automatisch der Käufer.", fr: "Comparez ces données avec l’e-mail d’origine et les pièces jointes. Un expéditeur de place de marché n’est pas forcément l’acheteur."})}</p>
      {item.extraction ? <div className="mail-extraction"><p className="mail-confidence">{t({nl: "Betrouwbaarheid", en: "Confidence", de: "Zuverlässigkeit", fr: "Fiabilité"})}: <strong>{item.extraction.confidence === null ? "—" : Math.round(item.extraction.confidence * 100) + "%"}</strong> · {item.extraction.status.replaceAll("_", " ")}</p><h4>{t({nl: "Voorgestelde gegevens", en: "Suggested details", de: "Vorgeschlagene Angaben", fr: "Données proposées"})}</h4><EvidenceFields value={item.extraction.fields} locale={locale} /><h4>{t({nl: "Bronverwijzingen", en: "Source evidence", de: "Quellenbelege", fr: "Sources"})}</h4><EvidenceFields value={item.extraction.evidence} locale={locale} /><details><summary>{t({nl: "Alle extractiegegevens", en: "All extraction details", de: "Alle Extraktionsdaten", fr: "Toutes les données extraites"})}</summary><pre>{JSON.stringify(item.extraction, null, 2)}</pre></details></div> : <p>{t({nl: "Geen extractie beschikbaar. Controleer de bronnen en vul de geverifieerde gegevens in.", en: "No extraction available. Review the sources and enter verified details.", de: "Keine Extraktion verfügbar. Prüfen Sie die Quellen und geben Sie verifizierte Angaben ein.", fr: "Aucune extraction disponible. Vérifiez les sources et saisissez les données vérifiées."})}</p>}
      <form className="deal-form" onSubmit={event => void submit(event)}>
        <label>{t({nl: "Beslissing", en: "Decision", de: "Entscheidung", fr: "Décision"})}<Select value={decision} onChange={event => setDecision(event.target.value)}><option value="link">{t({nl: "Koper en advertentie koppelen", en: "Match buyer and listing", de: "Käufer und Inserat zuordnen", fr: "Associer l’acheteur et l’annonce"})}</option><option value="reject">{t({nl: "Suggestie afwijzen", en: "Reject suggestion", de: "Vorschlag ablehnen", fr: "Rejeter la suggestion"})}</option></Select></label>
        {decision === "link" ? <>
          <ApiState error={listings.error} retry={listings.reload}>{listings.result && <>
            <label>{t({nl: "Jachtadvertentie", en: "Yacht listing", de: "Yachtinserat", fr: "Annonce du yacht"})}<Select value={listing} required onChange={event => setListing(event.target.value)}><option value="">{t({nl: "Kies de geverifieerde advertentie", en: "Choose the verified listing", de: "Verifiziertes Inserat wählen", fr: "Choisir l’annonce vérifiée"})}</option>{listings.result.data.map(row => <option key={row.id} value={row.id}>{row.title} · {row.status}{row.asking_price_minor !== null ? " · " + new Intl.NumberFormat(locale, {style: "currency", currency: row.currency}).format(row.asking_price_minor / 100) : ""}{item.candidates.some(candidate => candidate.entity_type === "listing" && candidate.entity_id === row.id) ? " · " + t({nl: "Voorgesteld", en: "Suggested", de: "Vorgeschlagen", fr: "Suggérée"}) : ""}</option>)}</Select></label>
            <div className="workspace-actions"><button type="button" disabled={!listings.result.meta?.prev_cursor} onClick={() => {setCursor(listings.result?.meta?.prev_cursor ?? null); setListing("");}}>{t({nl: "Vorige advertenties", en: "Previous listings", de: "Vorherige Inserate", fr: "Annonces précédentes"})}</button><button type="button" disabled={!listings.result.meta?.next_cursor} onClick={() => {setCursor(listings.result?.meta?.next_cursor ?? null); setListing("");}}>{t({nl: "Volgende advertenties", en: "Next listings", de: "Weitere Inserate", fr: "Annonces suivantes"})}</button></div>
          </>}</ApiState>
          <label>{t({nl: "Naam koper", en: "Buyer name", de: "Name des Käufers", fr: "Nom de l’acheteur"})}<input name="buyer_name" required maxLength={120} /></label><label>{t({nl: "Geverifieerd e-mailadres koper", en: "Verified buyer email", de: "Verifizierte E-Mail des Käufers", fr: "E-mail vérifié de l’acheteur"})}<input name="buyer_email" type="email" required /></label>
          <label>{t({nl: "Aanvraag", en: "Inquiry intent", de: "Anfrage", fr: "Type de demande"})}<Select name="intent"><option value="information">{t({nl: "Informatie", en: "Information", de: "Information", fr: "Information"})}</option><option value="viewing">{t({nl: "Bezichtiging", en: "Viewing request", de: "Besichtigung", fr: "Demande de visite"})}</option><option value="offer">{t({nl: "Bod", en: "Offer", de: "Angebot", fr: "Offre"})}</option></Select></label>
          <label>{t({nl: "Geverifieerd voorgesteld bedrag (EUR, optioneel)", en: "Verified proposed amount (EUR, optional)", de: "Verifizierter vorgeschlagener Betrag (EUR, optional)", fr: "Montant proposé vérifié (EUR, facultatif)"})}<input name="amount" type="number" min="1" max="999999999.99" step="0.01" /></label>
          <p>{t({nl: "Een bedrag blijft een voorstel en vereist afzonderlijke bevestiging.", en: "An amount remains proposed and requires separate confirmation.", de: "Ein Betrag bleibt ein Vorschlag und erfordert eine gesonderte Bestätigung.", fr: "Un montant reste une proposition et nécessite une confirmation distincte."})}</p>
          <label><input type="checkbox" required /> {t({nl: "Ik heb koper, advertentie en bedrag aan de bronnen getoetst.", en: "I checked the buyer, listing and amount against the evidence.", de: "Ich habe Käufer, Inserat und Betrag anhand der Belege geprüft.", fr: "J’ai vérifié l’acheteur, l’annonce et le montant avec les sources."})}</label>
        </> : <label>{t({nl: "Reden", en: "Reason", de: "Grund", fr: "Motif"})}<textarea name="reason" maxLength={500} required /></label>}
        <button disabled={busy || (decision === "link" && !listing)}>{t({nl: "Beoordeling bevestigen", en: "Confirm review", de: "Prüfung bestätigen", fr: "Confirmer la vérification"})}</button>
      </form>
    </> : <p>{t({nl: "Dit bericht staat niet meer in de wachtrij. Vernieuw het gesprek.", en: "This message is no longer in the review queue. Reload the conversation.", de: "Diese Nachricht ist nicht mehr in der Prüfwarteschlange. Laden Sie das Gespräch neu.", fr: "Ce message n’est plus dans la file de vérification. Rechargez la conversation."})}</p>)}</ApiState>
    {!!fault && <ApiState error={fault} retry={() => {setFault(undefined); queue.reload();}} />}
  </section>;
}

function EvidenceFields({value, locale}: {value: unknown; locale: Locale}) {
  const t = translator(locale);
  if (value === null || value === undefined) return <span>—</span>;
  if (Array.isArray(value)) return <ul>{value.map((item, index) => <li key={index}><EvidenceFields value={item} locale={locale} /></li>)}</ul>;
  if (typeof value === "object") return <dl className="mail-evidence-fields">{Object.entries(value).map(([key, item]) => <div key={key}><dt>{key === "amount_minor" ? t({nl: "Voorgesteld bedrag", en: "Proposed amount", de: "Vorgeschlagener Betrag", fr: "Montant proposé"}) : key.replaceAll("_", " ")}</dt><dd>{key === "amount_minor" && typeof item === "number" ? (item / 100).toLocaleString(locale, {minimumFractionDigits: 2, maximumFractionDigits: 2}) : <EvidenceFields value={item} locale={locale} />}</dd></div>)}</dl>;
  return <span>{String(value)}</span>;
}

export function MailboxHealth({locale}: {locale: Locale}) {
  const t = translator(locale);
  const {platformAdmin} = useSession();
  const state = useApi<{id: string; address: string; status: string; webhook_configured: boolean; last_health_at: string | null; last_error_code: string | null}[]>(platformAdmin ? "/mailboxes" : null);
  if (!platformAdmin) return null;
  return <details className="inbox-mailbox-health"><summary>{t({nl: "Status van e-mailverbindingen", en: "Mail connection health", de: "Status der E-Mail-Verbindungen", fr: "État des connexions e-mail"})}</summary><ApiState error={state.error} retry={state.reload}>{state.result && <>
    {!state.result.data.length && <p>{t({nl: "Geen mailboxen ingesteld.", en: "No mailboxes configured.", de: "Keine Postfächer eingerichtet.", fr: "Aucune boîte mail configurée."})}</p>}
    {state.result.data.map(mailbox => <article key={mailbox.id}><strong>{mailbox.address}</strong><p>{mailbox.status} · {mailbox.webhook_configured ? t({nl: "Webhook ingesteld", en: "Webhook configured", de: "Webhook eingerichtet", fr: "Webhook configuré"}) : t({nl: "Webhook nog niet ingesteld", en: "Webhook pending", de: "Webhook ausstehend", fr: "Webhook en attente"})} · {mailbox.last_health_at ? new Date(mailbox.last_health_at).toLocaleString(locale) : t({nl: "Niet gecontroleerd", en: "Not verified", de: "Nicht geprüft", fr: "Non vérifié"})}</p>{mailbox.last_error_code && <p role="status">{mailbox.last_error_code}</p>}</article>)}
  </>}</ApiState></details>;
}
