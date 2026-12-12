"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import {financeText, money, type FinanceLocale, type FeeRule} from "../finance";
import {ApiState, useApi} from "./api-state";
import {FinanceStatus, LocationFilter, useFinanceAction} from "./finance-workspace";
import {useSession} from "./session-workspace";

function usePeriod(locale: FinanceLocale) {
  const today = new Date().toLocaleDateString("en-CA");
  const [from, setFrom] = useState(today.slice(0, 8) + "01"); const [to, setTo] = useState(today);
  return {from, to, fields: <><label>{financeText(locale, "From", "Vanaf", "Von")}<input type="date" required value={from} max={to} onChange={e => setFrom(e.target.value)} /></label><label>{financeText(locale, "To", "Tot", "Bis")}<input type="date" required value={to} min={from} onChange={e => setTo(e.target.value)} /></label></>};
}

type Summary = {currency: string; settlement_basis?: string; overdue_count: number | null; unmatched_count: number | null;
  reporting?: {status: string; last_run_at: string | null; coverage: Record<string, string> | null; bank_receipt_verified: boolean}; [key: string]: unknown};

export function FinanceOverview({locale}: {locale: FinanceLocale}) {
  const period = usePeriod(locale); const [location, setLocation] = useState("");
  const params = new URLSearchParams({from: period.from, to: period.to}); if (location) params.set("location_id", location);
  const state = useApi<Summary>("/finance/summary?" + params);
  const mollie = useApi<{status: string; connection_ref: string; checked_at: string | null}[]>("/integrations/mollie/health");
  const moneybird = useApi<{status: string; connection_ref: string; checked_at: string | null}[]>("/integrations/moneybird/health");
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  const cards = [["invoiced_gross_minor", t("Invoiced", "Gefactureerd", "In Rechnung gestellt")], ["receivables_minor", t("Receivables", "Openstaande facturen", "Forderungen")], ["vat_minor", t("VAT", "Btw", "MwSt.")], ["received_minor", t("Received", "Ontvangen", "Eingegangen")], ["provider_fees_minor", t("Provider fees", "Providerkosten", "Anbietergebühren")], ["unclassified_deductions_minor", t("Unclassified provider deductions", "Niet-ingedeelde providerinhoudingen", "Nicht zugeordnete Anbieterabzüge")], ["refunds_minor", t("Refunds", "Terugbetalingen", "Erstattungen")], ["chargebacks_minor", t("Chargebacks", "Terugboekingen", "Rückbuchungen")], ["credit_notes_minor", t("Credit notes", "Creditnota’s", "Gutschriften")], ["net_settlement_minor", t("Net settlement reported", "Gerapporteerde netto-afrekening", "Gemeldete Nettoabrechnung")]];
  const data = state.result?.data;
  const locationOnly = data?.settlement_basis === "unavailable_location_attribution";
  // The server returns null for figures it cannot attribute (e.g. provider fees and payouts per location): never show those as €0.
  const unavailable = (key: string) => locationOnly && ["provider_fees_minor", "unclassified_deductions_minor", "net_settlement_minor"].includes(key)
    ? t("Not available per location: provider fees and payouts are only reported for the whole account.", "Niet beschikbaar per locatie: providerkosten en uitbetalingen worden alleen voor het hele account gerapporteerd.", "Pro Standort nicht verfügbar: Anbietergebühren und Auszahlungen werden nur für das gesamte Konto gemeldet.")
    : t("Not available: the last reconciliation did not compare these provider records.", "Niet beschikbaar: de laatste reconciliatie heeft deze providergegevens niet vergeleken.", "Nicht verfügbar: Der letzte Abgleich hat diese Anbieterdaten nicht verglichen.");
  return <section className="workspace-panel"><FilterPanel><div className="workspace-actions">{period.fields}<LocationFilter locale={locale} value={location} onChange={setLocation} /></div></FilterPanel>
    <ApiState error={state.error} retry={state.reload}>{data && <><div className="finance-metrics">{cards.map(([key, label]) => {const value = data[key]; return <article key={key} data-unavailable={value == null ? "true" : undefined}><span>{label}</span>{typeof value === "number" ? <strong>{money(value, data.currency, locale)}</strong> : <><strong>{t("Not available", "Niet beschikbaar", "Nicht verfügbar")}</strong><small>{unavailable(key)}</small></>}</article>;})}</div>
      <p>{t("Overdue", "Achterstallig", "Überfällig")}: {data.overdue_count ?? "—"} · {t("Unmatched exceptions", "Niet-gematchte afwijkingen", "Offene Abweichungen")}: {data.unmatched_count == null ? t("Not available per location", "Niet beschikbaar per locatie", "Pro Standort nicht verfügbar") : data.unmatched_count}</p>
      {data.reporting && <p>{t("Provider reporting", "Providerrapportage", "Anbieterberichte")}: <FinanceStatus value={data.reporting.status} locale={locale} />{data.reporting.last_run_at ? " · " + new Date(data.reporting.last_run_at).toLocaleString(locale) : ""}{data.reporting.coverage ? " · " + Object.entries(data.reporting.coverage).map(([source, coverage]) => source.replaceAll("_", " ") + ": " + coverage.replaceAll("_", " ")).join(", ") : ""}</p>}
      <p>{t("A customer payment does not confirm a bank payout.", "Een klantbetaling bevestigt geen bankuitbetaling.", "Eine Kundenzahlung bestätigt keine Bankauszahlung.")}</p></>}</ApiState>
    <h2>{t("Provider health", "Providerstatus", "Anbieterstatus")}</h2>{[["Mollie", mollie], ["Moneybird", moneybird]].map(([name, raw]) => {const provider = raw as typeof mollie; return <section key={name as string}><h3>{name as string}</h3><ApiState error={provider.error} retry={provider.reload}>{provider.result && (provider.result.data.length ? <ul>{provider.result.data.map((row, i) => <li key={i}>{row.connection_ref} · <FinanceStatus value={row.status} locale={locale} /> · {row.checked_at ?? "—"}</li>)}</ul> : <p>{t("No health observation recorded.", "Geen statuscontrole vastgelegd.", "Keine Statusbeobachtung erfasst.")}</p>)}</ApiState></section>;})}
  </section>;
}

type Run = {id: string; connection_ref: string; period_from: string; period_to: string; status: string; exception_count: number};
type Exception = {id: string; kind: string; ref_id: string; provider_ref: string | null; expected_minor: number | null; actual_minor: number | null; status: string};
export function FinanceReconciliation({locale}: {locale: FinanceLocale}) {
  const period = usePeriod(locale); const runs = useApi<Run[]>("/reconciliations"); const connections = useApi<{ref: string; mode: string; status: string}[]>("/payment-connections");
  const [connection, setConnection] = useState("");
  const route=useResourcePage("finance/reconciliation"),selected=route.id;
  const setSelected=(value:string)=>route.open(value);
  const [dirty,setDirty]=useState(false);useUnsavedChanges(dirty);
  const action = useFinanceAction();
  const exceptions = useApi<Exception[]>(selected ? "/reconciliations/" + selected + "/exceptions" : null);
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  return <section className="workspace-panel"><h2>{t("Reconciliation", "Reconciliatie", "Abgleich")}</h2><div className="ns-form-actions">{(selected||route.creating)?<Link className="ns-button" href={route.href()}>{t("Back to runs","Terug naar uitvoeringen","Zurück")}</Link>:<Link className="ns-button ns-primary" href={route.href("new")}>{t("New reconciliation","Nieuwe reconciliatie","Neuer Abgleich")}</Link>}</div>
    {route.creating && <ApiState error={connections.error} retry={connections.reload}>{connections.result && <form onChange={()=>setDirty(true)} className="workspace-actions" onSubmit={e => {e.preventDefault(); void action.run(async () => {const {data} = await action.post<Run>("/reconciliations", {connection_ref: connection, from: period.from, to: period.to}); setDirty(false);route.saved(data.id); runs.reload();});}}>{period.fields}<label>{t("Account", "Account", "Konto")}<Select required value={connection} onChange={e => setConnection(e.target.value)}><option value="">{t("Select account", "Selecteer account", "Konto auswählen")}</option>{connections.result.data.filter(c => c.status === "active").map(c => <option key={c.ref} value={c.ref}>{c.ref} · {c.mode}</option>)}</Select></label><button disabled={action.busy || !connection}>{t("Run reconciliation", "Reconciliatie starten", "Abgleich starten")}</button></form>}</ApiState>}
    {action.error != null && <ApiState error={action.error} />}
    {!selected&&!route.creating&&<ApiState error={runs.error} retry={runs.reload}>{runs.result && (runs.result.data.length ? <ul className="finance-records">{runs.result.data.map(run => <li key={run.id}><button aria-pressed={selected === run.id} onClick={() => setSelected(run.id)}><span>{run.connection_ref} · {run.period_from} — {run.period_to}</span><FinanceStatus value={run.status} locale={locale} /><strong>{run.exception_count}</strong></button></li>)}</ul> : <p>{t("No reconciliation runs yet.", "Nog geen reconciliaties uitgevoerd.", "Noch keine Abgleiche vorhanden.")}</p>)}</ApiState>}
    {selected && <><ApiState error={runs.error} retry={runs.reload}>{runs.result&&(()=>{const run=runs.result.data.find(row=>row.id===selected);return run?<p>{run.connection_ref} · {run.period_from} — {run.period_to} · <FinanceStatus value={run.status} locale={locale}/></p>:<p role="alert">{t("Run not found.","Uitvoering niet gevonden.","Abgleich nicht gefunden.")}</p>;})()}</ApiState><h3>{t("Exceptions", "Afwijkingen", "Abweichungen")}</h3><button disabled={action.busy} onClick={() => void action.run(async () => {const {data} = await action.post<Run>("/reconciliations/" + selected + "/retry"); setSelected(data.id); runs.reload();})}>{t("Retry as a new run", "Opnieuw uitvoeren", "Als neuen Abgleich wiederholen")}</button><ApiState error={exceptions.error} retry={exceptions.reload}>{exceptions.result && (exceptions.result.data.length ? <ul>{exceptions.result.data.map(row => <li key={row.id}><strong>{row.kind.replaceAll("_", " ")}</strong><p>{row.ref_id} · {row.provider_ref} · {row.status}</p><p>{t("Expected / actual (cents)", "Verwacht / werkelijk (centen)", "Erwartet / tatsächlich (Cent)")}: {row.expected_minor ?? "—"} / {row.actual_minor ?? "—"}</p></li>)}</ul> : <p>{t("No exceptions recorded.", "Geen afwijkingen vastgelegd.", "Keine Abweichungen erfasst.")}</p>)}</ApiState></>}
  </section>;
}

export function FinanceRules({locale}: {locale: FinanceLocale}) {
  const {account} = useSession(); const allowed = account.capabilities.includes("fees.manage"); const state = useApi<FeeRule[]>(allowed ? "/fee-rules" : null); const action = useFinanceAction();
  const route=useResourcePage("finance/rules");
  const edit=state.result?.data.find(rule=>rule.id===route.id)??null;
  const [basis,setBasis]=useState("fixed"),[dirty,setDirty]=useState(false);
  const formKey=edit?edit.id+":"+edit.version:"new";
  useUnsavedChanges(dirty);
  useEffect(()=>{setBasis(edit?.versions[0]?.basis??"fixed");},[edit]);
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  if (!allowed) return <p>{t("Fee management is not available in this role.", "Tariefbeheer is niet beschikbaar voor deze rol.", "Gebührenverwaltung ist für diese Rolle nicht verfügbar.")}</p>;
  const version = edit?.versions[0];
  return <section className="workspace-panel"><h2>{t("Approved fee rules", "Goedgekeurde tariefregels", "Freigegebene Gebührenregeln")}</h2><div className="ns-form-actions">{(route.id||route.creating)?<Link className="ns-button" href={route.href()}>{t("Back to rules","Terug naar tariefregels","Zurück")}</Link>:<Link className="ns-button ns-primary" href={route.href("new")}>{t("New fee rule","Nieuwe tariefregel","Neue Gebührenregel")}</Link>}</div>
    {action.error != null && <ApiState error={action.error} />}
    {!route.creating&&!route.editing&&<ApiState error={state.error} retry={state.reload}>{state.result && (state.result.data.length ? <ul className="finance-rules">{state.result.data.filter(rule=>!route.id||rule.id===route.id).map(rule => <li key={rule.id}><h3><Link href={route.href(rule.id)}>{rule.name}</Link> <small>{rule.code}</small></h3>{rule.versions.map(v => <div key={v.id}><p>V{v.version_number} · <FinanceStatus value={v.status} locale={locale} /> · {v.basis === "fixed" ? money(v.amount_minor!, v.currency, locale) : `${v.rate_bps! / 100}%`} · {v.tax_code} · {v.payer_role} · {v.trigger}</p>{v.example && <p>{t("Breakdown", "Uitsplitsing", "Aufschlüsselung")}: {money(v.example.net_minor, v.currency, locale)} + {money(v.example.tax_minor, v.currency, locale)} = {money(v.example.gross_minor, v.currency, locale)}</p>}{v.status === "draft" && account.capabilities.includes("fees.approve") && String(v.created_by) !== String(account.id) && <button disabled={action.busy} onClick={() => void action.run(async () => {await action.post("/fee-rules/" + rule.id + "/approve", {}, rule.version); state.reload();})}>{t("Approve independently", "Onafhankelijk goedkeuren", "Unabhängig freigeben")}</button>}</div>)}<button onClick={() => route.open(rule.id,true)}>{t("Revise as draft", "Herzien als concept", "Als Entwurf überarbeiten")}</button></li>)}</ul> : <p>{t("No fee rules configured. Prices require owner approval.", "Geen tariefregels ingesteld. Prijzen vereisen goedkeuring van de eigenaar.", "Keine Gebührenregeln eingerichtet. Preise benötigen die Freigabe des Eigentümers.")}</p>)}</ApiState>}
    {(route.creating||route.editing)&&(!route.id||edit)&&<><h3>{edit ? t("Revise fee rule", "Tariefregel herzien", "Gebührenregel überarbeiten") : t("New fee rule", "Nieuwe tariefregel", "Neue Gebührenregel")}</h3>
    <form onChange={()=>setDirty(true)} key={formKey} className="finance-form" onSubmit={e => {e.preventDefault(); const data = new FormData(e.currentTarget); const body = {code: data.get("code"), name: data.get("name"), basis, trigger: data.get("trigger"), tax_code: data.get("tax_code"), payer_role: data.get("payer_role"), due_days: Number(data.get("due_days")), currency: "EUR", ...(basis === "fixed" ? {amount_minor: Number(data.get("amount"))} : {rate_bps: Number(data.get("amount"))})}; void action.run(async () => {if (edit) {const {api} = await import("../api-client"); await api("/fee-rules/" + edit.id, {method: "PATCH", body, version: edit.version, idempotencyKey: crypto.randomUUID()});} else {const {data:created}=await action.post<FeeRule>("/fee-rules",body);setDirty(false);route.saved(created.id);} state.reload();setDirty(false);if(edit)route.saved(edit.id);});}}>
      <label>{t("Code", "Code", "Code")}<input name="code" required pattern="[a-z0-9_.-]+" maxLength={64} defaultValue={edit?.code} readOnly={!!edit} /></label><label>{t("Name", "Naam", "Name")}<input name="name" required maxLength={191} defaultValue={edit?.name} /></label>
      <label>{t("Basis", "Basis", "Basis")}<Select value={basis} onChange={e => setBasis(e.target.value)}><option value="fixed">{t("Fixed", "Vast", "Fest")}</option><option value="percentage">{t("Percentage of accepted offer", "Percentage van geaccepteerd bod", "Prozentsatz des angenommenen Angebots")}</option></Select></label>
      <label>{basis === "fixed" ? t("Net amount (cents)", "Nettobedrag (centen)", "Nettobetrag (Cent)") : t("Rate (basis points)", "Tarief (basispunten)", "Satz (Basispunkte)")}<input key={basis} type="number" name="amount" required min={1} step={1} max={basis === "fixed" ? 100000000 : 10000} defaultValue={basis === "fixed" ? version?.amount_minor ?? "" : version?.rate_bps ?? ""} /></label>
      <label>{t("Trigger", "Trigger", "Auslöser")}<Select name="trigger" defaultValue={version?.trigger ?? "manual"}>{["workflow", "listing", "contract", "manual"].map(v => <option key={v}>{v}</option>)}</Select></label><label>{t("Approved tax code", "Goedgekeurde belastingcode", "Freigegebener Steuercode")}<input required name="tax_code" maxLength={64} defaultValue={version?.tax_code} /></label>
      <label>{t("Payer", "Betaler", "Zahlungspflichtiger")}<Select name="payer_role" defaultValue={version?.payer_role ?? "seller"}><option value="seller">{t("Seller", "Verkoper", "Verkäufer")}</option><option value="buyer">{t("Buyer", "Koper", "Käufer")}</option></Select></label><label>{t("Due in days", "Betaaltermijn in dagen", "Zahlungsziel in Tagen")}<input name="due_days" type="number" required min={0} max={90} step={1} defaultValue={version?.due_days ?? 14} /></label>
      <button disabled={action.busy}>{t("Save draft for approval", "Concept opslaan voor goedkeuring", "Entwurf zur Freigabe speichern")}</button><Link className="ns-button" href={edit?route.href(edit.id):route.href()}>{t("Cancel","Annuleren","Abbrechen")}</Link>
    </form></>}
    {route.editing&&!state.result&&<ApiState error={state.error} retry={state.reload}/>}
    {route.id&&state.result&&!edit&&<p role="alert">{t("Fee rule not found.","Tariefregel niet gevonden.","Gebührenregel nicht gefunden.")}</p>}
  </section>;
}
