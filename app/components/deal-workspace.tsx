"use client";
import {FilterPanel} from "./filter-panel";

import { useSectionRouter as useRouter } from "./parent-section";
import { useRef, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { AdminStatus } from "./admin-module";
import { useSession } from "./session-workspace";
import { ReferenceMetrics } from "./reference-dashboard";
import "../deals.css";
import { SalesSummary } from "./sales-insights";
import type { Locale } from "../i18n";


export type Deal = { id: string; listing_id: string; stage: string; status: string; priority: string; version: number; buyer_id: string | number | null; seller_id: string | number | null; broker_id: string | number | null; last_activity_at: string | null };
export type Offer = { id: string; status: string; amount_minor: number; currency: string; version: number; terms: Record<string, unknown>; expires_at: string | null; created_at?: string | null };
type Revision = { revision: number; action: string; amount_minor: number; currency: string; occurred_at: string; terms: Record<string, unknown> };
const stages = ["new", "qualified", "viewing_requested", "viewed", "offer_pending", "negotiating", "agreed", "contract_pending", "completed", "closed_lost"];
const money = (amount: number, currency: string, locale: Locale) => new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount / 100);

export function cents(value: FormDataEntryValue | null) {
  const text = String(value ?? "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) throw new Error("Enter an amount with at most two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(result) || result < 100 || result > 99999999999) throw new Error("Enter an amount between €1 and €999,999,999.99.");
  return result;
}

export function DealWorkspace({ locale = "en" }: { locale?: Locale }) {
  const router = useRouter();
  const { account, activeRole } = useSession();
  const [stage, setStage] = useState("");
  const [view, setView] = useState(activeRole?.key === "broker" ? "board" : "list");
  const [cursor, setCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState<string>();
  const params = new URLSearchParams({ limit: "25" });
  const { scope_type, scope_id } = account.active_context;
  if (scope_type === "location" && scope_id) params.set("location_id", scope_id);
  if (scope_type === "organization" && scope_id) params.set("organization_id", scope_id);
  if (stage) params.set("stage", stage);
  if (cursor) params.set("cursor", cursor);
  const state = useApi<Deal[]>(account.capabilities.includes("cases.view") ? "/cases?" + params : null);
  const nl = locale === "nl";
  if (!account.capabilities.includes("cases.view")) return <p>{nl ? "Geen toegang tot dossiers." : "No case access in this context."}</p>;
  return <div className="deal-workspace">
    {state.result && <ReferenceMetrics items={[
      {label:nl ? "Dossiers op deze pagina" : "Cases on this page",value:state.result.data.length},
      {label:nl ? "In onderhandeling" : "Negotiating",value:state.result.data.filter(item=>item.stage === "negotiating").length},
      {label:nl ? "Akkoord" : "Agreed",value:state.result.data.filter(item=>item.stage === "agreed").length},
      {label:nl ? "Afgerond" : "Completed",value:state.result.data.filter(item=>item.stage === "completed").length},
    ]}/>}
    <section className="workspace-panel"><h2>{nl ? "Gedeelde verkoopdossiers" : "Shared deals"}</h2>
      <p>{activeRole?.key === "buyer" ? nl ? "Volg je aanvragen, biedingen en berichten." : "Track your inquiries, offers and messages." : activeRole?.key === "seller" ? nl ? "Bekijk aanvragen en biedingen voor je jachten." : "Review inquiries and offers for your yachts." : ["location_staff", "location_manager", "harbour"].includes(activeRole?.key || "") ? nl ? "Dossiers en bezichtigingsaanvragen op jouw locatie." : "Cases and viewing requests at your location." : nl ? "Beoordeel nieuwe aanvragen en volg de onderhandelingen." : "Triage new inquiries and follow negotiations."}</p>
      <div className="workspace-actions" role="group" aria-label={nl ? "Dossierweergave" : "Case view"}>{[["list", nl ? "Lijst" : "List"], ["board", "Kanban"], ["triage", "Triage"]].map(([key, label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>{label}</button>)}</div>
      <FilterPanel locale={locale}><label>{nl ? "Fase" : "Stage"}<select value={stage} onChange={event => {setStage(event.target.value); setCursor(null); setSelected(undefined);}}>
        <option value="">{nl ? "Alle fasen" : "All stages"}</option>{stages.map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
      </select></label></FilterPanel>
      <ApiState error={state.error} retry={state.reload}>{state.result && <>
        <p className="mail-safety-note">{nl ? "Deze weergave toont de huidige pagina met toegankelijke dossiers. Open een dossier om de volgende stap te bevestigen." : "This view shows the current page of accessible cases. Open a case to confirm its next step."}</p>
        {view === "list" ? <div className="deal-cards">{state.result.data.map(item => <button type="button" key={item.id} aria-pressed={selected === item.id} onClick={() => router.push(`/${locale}/dashboard/sales/dossiers/${item.id}`)}>
          <strong>{nl ? "Dossier" : "Case"} {item.id.slice(-8)}</strong><AdminStatus value={item.stage} /><span>{item.priority} · {item.last_activity_at ? new Date(item.last_activity_at).toLocaleString(locale) : "—"}</span>
        </button>)}</div> : <div className={view === "board" ? "deal-kanban" : "deal-triage"}>{(view === "board" ? stages.map(value => ({ label: value.replaceAll("_", " "), items: state.result!.data.filter(item => item.stage === value) })) : [
          {label: nl ? "Niet toegewezen" : "Unassigned", items: state.result.data.filter(item => !item.broker_id)},
          {label: nl ? "Hoge prioriteit" : "High priority", items: state.result.data.filter(item => ["high", "urgent"].includes(item.priority))},
          {label: nl ? "Nieuwe aanvragen" : "New inquiries", items: state.result.data.filter(item => ["new", "qualified"].includes(item.stage))},
          {label: nl ? "Biedingen beoordelen" : "Offers to review", items: state.result.data.filter(item => ["offer_pending", "negotiating"].includes(item.stage))},
        ]).map(column => <section className="deal-board-column" key={column.label}><h3>{column.label} <span>{column.items.length}</span></h3><div className="deal-cards">{column.items.map(item => <button type="button" key={item.id} onClick={() => router.push(`/${locale}/dashboard/sales/dossiers/${item.id}`)}><strong>{nl ? "Dossier" : "Case"} {item.id.slice(-8)}</strong><AdminStatus value={item.stage} /><span>{item.priority} · {item.broker_id ? `${nl ? "Makelaar" : "Broker"} ${item.broker_id}` : nl ? "Niet toegewezen" : "Unassigned"}</span><span>{item.last_activity_at ? new Date(item.last_activity_at).toLocaleString(locale) : "—"}</span></button>)}</div>{!column.items.length && <p>{nl ? "Geen dossiers op deze pagina" : "No cases on this page"}</p>}</section>)}</div>}
        {!state.result.data.length && <p>{nl ? "Geen dossiers gevonden." : "No cases match this filter."}</p>}
        <div className="workspace-actions"><button disabled={!state.result.meta?.prev_cursor} onClick={() => setCursor(state.result?.meta?.prev_cursor ?? null)}>{nl ? "Vorige" : "Previous"}</button><button disabled={!state.result.meta?.next_cursor} onClick={() => setCursor(state.result?.meta?.next_cursor ?? null)}>{nl ? "Volgende" : "Next"}</button></div>
      </>}</ApiState>
    </section>
    {selected && <CaseOffers key={selected} caseId={selected} locale={locale} />}
  </div>;
}

export function DealSummary({ locale }: { locale: Locale }) {
  const { account } = useSession();
  const params = new URLSearchParams();
  if (["location", "organization"].includes(account.active_context.scope_type) && account.active_context.scope_id) params.set(account.active_context.scope_type + "_id", account.active_context.scope_id);
  const state = useApi<{open_cases: number; open_offers: number; proposed_offers_needing_review: number}>("/dashboard/cases?" + params);
  return <section className="workspace-panel"><h2>{locale === "nl" ? "Mijn verkoopdossiers" : "My deal overview"}</h2><ApiState error={state.error} retry={state.reload}>{state.result && <dl className="deal-metrics">
    {([["Open cases", "Open dossiers", state.result.data.open_cases], ["Open offers", "Open biedingen", state.result.data.open_offers], ["Offers to review", "Biedingen te beoordelen", state.result.data.proposed_offers_needing_review]] as const).map(([en, nl, total]) => <div key={en}><dt>{locale === "nl" ? nl : en}</dt><dd>{total}</dd></div>)}
  </dl>}</ApiState></section>;
}

export function CaseOffers({ caseId, locale, pageMode = false }: { caseId: string; locale: Locale; pageMode?: boolean }) {
  const { account, platformAdmin } = useSession();
  const record = useApi<Deal>("/cases/" + encodeURIComponent(caseId));
  const offers = useApi<Offer[]>(account.capabilities.includes("offers.view") ? "/cases/" + encodeURIComponent(caseId) + "/offers" : null);
  const [fault, setFault] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const pending = useRef<{payload: string; key: string} | null>(null);
  const deal = record.result?.data;
  const nl = locale === "nl";
  async function act(path: string, body: unknown, version?: number) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setFault(undefined);
    const payload = JSON.stringify({path, body, version});
    if (pending.current?.payload !== payload) pending.current = {payload, key: crypto.randomUUID()};
    try { await api(path, {method: "POST", body, version, idempotencyKey: pending.current.key}); pending.current = null; record.reload(); offers.reload(); }
    catch (error) { setFault(error); if (error instanceof ApiError && error.status < 500) pending.current = null; }
    finally { lock.current = false; setBusy(false); }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!deal) return;
    try { const data = new FormData(event.currentTarget); const expiry = String(data.get("expires_at") ?? "");
      void act("/cases/" + deal.id + "/offers", {amount_minor: cents(data.get("amount")), currency: "EUR", expected_case_version: deal.version, conditions: {subject_to_survey: data.get("survey") === "on"}, ...(expiry ? {expires_at: new Date(expiry).toISOString()} : {})}, deal.version);
    } catch (error) {setFault(error);}
  }
  return <>{pageMode&&offers.result&&<SalesSummary offers={offers.result.data} locale={locale}/>}<section className="workspace-panel deal-details" aria-label={nl ? "Dossier en biedingen" : "Case and offers"}>
    <ApiState error={record.error} retry={record.reload}>{deal && <>
      <h2>{nl ? "Dossier" : "Case"} {deal.id.slice(-8)}</h2><AdminStatus value={deal.stage} />
      <dl><dt>{nl ? "Advertentie" : "Listing"}</dt><dd>{deal.listing_id}</dd><dt>{nl ? "Prioriteit" : "Priority"}</dt><dd>{deal.priority}</dd></dl>
      <p>{nl ? "Een akkoord vereist menselijke bevestiging. Contract en betaling volgen afzonderlijk." : "Agreement requires human confirmation. Contract and payment follow separately."}</p>
      {account.capabilities.includes("offers.view") && <ApiState error={offers.error} retry={offers.reload}>{offers.result && <>
        <h3>{nl ? "Biedingen en tegenbiedingen" : "Offers and counters"}</h3>
        {!offers.result.data.length && <p>{nl ? "Nog geen biedingen." : "No offers recorded."}</p>}
        {offers.result.data.map(offer => {
          const buyer = String(deal.buyer_id) === String(account.id);
          const seller = !buyer && (platformAdmin || [deal.seller_id, deal.broker_id].some(id => id !== null && String(id) === String(account.id)) || account.capabilities.includes("offers.accept") || account.capabilities.includes("cases.advance"));
          const open = ["proposed", "submitted", "countered"].includes(offer.status) && (!offer.expires_at || new Date(offer.expires_at).getTime() > Date.now());
          const actions = !open ? [] : offer.status === "proposed" ? seller ? ["confirm", "reject"] : [] : buyer ? offer.status === "countered" ? ["accept", "reject", "counter", "withdraw"] : ["withdraw"] : seller && offer.status !== "countered" ? ["accept", "reject", "counter"] : [];
          return <OfferCard key={offer.id + ":" + offer.version} offer={offer} actions={pageMode ? [] : actions} busy={busy} locale={locale} respond={(action, amount) => void act("/offers/" + offer.id + "/respond", {action, expected_version: offer.version, ...(amount !== undefined ? {amount_minor: amount} : {})})} invalid={setFault} />;
        })}
        {!pageMode && account.capabilities.includes("offers.submit") && (platformAdmin || String(deal.buyer_id) === String(account.id)) && !offers.result.data.some(offer => ["proposed", "submitted", "countered"].includes(offer.status) && (!offer.expires_at || new Date(offer.expires_at).getTime() > Date.now())) && <form className="deal-form" onSubmit={submit}>
          <h3>{nl ? "Bod indienen" : "Submit an offer"}</h3><label>{nl ? "Bedrag (EUR)" : "Amount (EUR)"}<input name="amount" type="number" min="1" max="999999999.99" step="0.01" required /></label>
          <label>{nl ? "Geldig tot (lokale tijd)" : "Valid until (local time)"}<input name="expires_at" type="datetime-local" /></label>
          <label><input name="survey" type="checkbox" /> {nl ? "Onder voorbehoud van keuring" : "Subject to survey"}</label><button disabled={busy}>{nl ? "Bod indienen" : "Submit offer"}</button>
        </form>}
      </>}</ApiState>}
    </>}</ApiState>
    {!!fault && <div role="alert">{fault instanceof Error && !(fault instanceof ApiError) ? fault.message : errorMessage(fault)}<button type="button" onClick={() => {record.reload(); offers.reload(); setFault(undefined);}}>{nl ? "Laatste versie laden" : "Reload latest version"}</button></div>}
  </section></>;
}

export function OfferCard({ offer, actions, locale, busy, respond, invalid }: {offer: Offer; actions: string[]; locale: Locale; busy: boolean; respond: (action: string, amount?: number) => void; invalid: (error: unknown) => void}) {
  const [review, setReview] = useState("");
  const [history, setHistory] = useState(false);
  const versions = useApi<Revision[]>(history ? "/offers/" + offer.id + "/versions" : null);
  const labels: Record<string, string> = locale === "nl" ? {accept: "Akkoord bevestigen", reject: "Afwijzen", counter: "Tegenbod", withdraw: "Intrekken", confirm: "Voorgesteld bod bevestigen"} : {accept: "Confirm agreement", reject: "Reject", counter: "Counter", withdraw: "Withdraw", confirm: "Confirm proposed offer"};
  return <article className="deal-offer"><strong>{money(offer.amount_minor, offer.currency, locale)}</strong> <AdminStatus value={offer.status} />
    {offer.expires_at && <p>{locale === "nl" ? "Geldig tot" : "Valid until"} {new Date(offer.expires_at).toLocaleString(locale)}</p>}
    {Object.keys(offer.terms).length > 0 && <details><summary>{locale === "nl" ? "Voorwaarden" : "Conditions"}</summary><pre>{JSON.stringify(offer.terms, null, 2)}</pre></details>}
    <div className="workspace-actions">{actions.map(action => <button type="button" key={action} disabled={busy} onClick={() => setReview(action)}>{labels[action]}</button>)}</div>
    {review && <form className="deal-form" onSubmit={event => {event.preventDefault(); try {respond(review, review === "counter" ? cents(new FormData(event.currentTarget).get("amount")) : undefined); setReview("");} catch (error) {invalid(error);}}}>
      <p>{labels[review]} · {money(offer.amount_minor, offer.currency, locale)}</p>
      {review === "counter" && <label>{locale === "nl" ? "Nieuw bedrag (EUR)" : "Counter amount (EUR)"}<input name="amount" type="number" min="1" max="999999999.99" step="0.01" required /></label>}
      <button disabled={busy}>{locale === "nl" ? "Bevestigen" : "Confirm action"}</button><button type="button" onClick={() => setReview("")}>{locale === "nl" ? "Annuleren" : "Cancel"}</button>
    </form>}
    <button type="button" aria-expanded={history} onClick={() => setHistory(!history)}>{locale === "nl" ? "Onderhandelingshistorie" : "Negotiation history"}</button>
    {history && <ApiState error={versions.error} retry={versions.reload}>{versions.result && <ol>{versions.result.data.map(version => <li key={version.revision}>{version.action} · {money(version.amount_minor, version.currency, locale)} · {new Date(version.occurred_at).toLocaleString(locale)}{Object.keys(version.terms).length > 0 && <pre>{JSON.stringify(version.terms, null, 2)}</pre>}</li>)}</ol>}</ApiState>}
  </article>;
}
