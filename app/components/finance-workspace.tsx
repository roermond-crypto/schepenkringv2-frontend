"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import {useRef, useState} from "react";
import {useSearchParams} from "next/navigation";
import {api, ApiError, signedApiPath} from "../api-client";
import {checkoutUrl, financeStatus, financeText, money, type FinanceLocale, type Invoice, type Intent, type Payment, type Refund} from "../finance";
import {ApiState, useApi} from "./api-state";
import {useSession} from "./session-workspace";
import {FinanceOverview, FinanceReconciliation, FinanceRules} from "./finance-admin";
import "../finance.css";

export function FinanceStatus({value, locale}: {value: string; locale: FinanceLocale}) {return <span className="finance-status" data-status={value}>{financeStatus(value, locale)}</span>;}
export function useFinanceAction() {
  const lock = useRef(false);
  const keys = useRef(new Map<string, string>());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(undefined);
    try {await work();} catch (failure) {setError(failure);} finally {lock.current = false; setBusy(false);}
  }
  function post<T>(path: string, body: unknown = {}, version?: number) {
    const identity = JSON.stringify([path, body, version]);
    if (!keys.current.has(identity)) keys.current.set(identity, crypto.randomUUID());
    return api<T>(path, {method: "POST", body, version, idempotencyKey: keys.current.get(identity)});
  }
  return {busy, error, run, post};
}

export function FinanceWorkspace({locale: initialLocale = "en", personal = false}: {locale?: FinanceLocale; personal?: boolean}) {
  const [locale, setLocale] = useState(initialLocale);
  const {account, revision} = useSession();
  const admin = !personal && account.capabilities.includes("finance.view");
  const resource=useResourcePage("finance");
  const linkedCase = useSearchParams().get("case");
  const requestedTab=useSearchParams().get("finance_tab");
  const [localTab, setTab] = useState(requestedTab??((!personal && (resource.id || resource.creating)) ? "invoices" : linkedCase && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(linkedCase) ? "invoices" : admin ? "overview" : "invoices"));
  const tab = ["invoices","payments","refunds","reconciliation","rules"].includes(resource.id ?? "") ? resource.id! : localTab;
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  const tabs = admin ? ["overview", "invoices", "payments", "refunds", "reconciliation", "rules"] : ["invoices", "payments"];
  const labels: Record<string, string> = {overview: t("Overview", "Overzicht", "Übersicht"), invoices: t("Invoices", "Facturen", "Rechnungen"), payments: t("Payments", "Betalingen", "Zahlungen"), refunds: t("Refunds", "Terugbetalingen", "Erstattungen"), reconciliation: t("Reconciliation", "Reconciliatie", "Abgleich"), rules: t("Fee Rules", "Tariefregels", "Gebührenregeln")};
  return <div className="finance-workspace" lang={locale} key={account.active_context.scope_type + ":" + account.active_context.scope_id + ":" + revision}>
    <header className="finance-heading"><div><p className="finance-eyebrow">{t("FINANCE", "FINANCIËN", "FINANZEN")}</p><h1>{admin ? t("Financial control", "Financieel overzicht", "Finanzübersicht") : t("My invoices & payments", "Mijn facturen en betalingen", "Meine Rechnungen und Zahlungen")}</h1><p>{t("Invoices, secure payments and a clear financial record.", "Facturen, veilig betalen en een helder financieel overzicht.", "Rechnungen, sichere Zahlungen und klare Finanzunterlagen.")}</p></div>
      <label>{t("Language", "Taal", "Sprache")}<Select aria-label="Finance language" value={locale} onChange={e => setLocale(e.target.value as FinanceLocale)}><option value="en">English</option><option value="nl">Nederlands</option><option value="de">Deutsch</option></Select></label></header>
    <nav className="finance-tabs" aria-label={t("Finance sections", "Financiële onderdelen", "Finanzbereiche")}>{tabs.map(key => <button data-leave-form key={key} aria-current={tab === key ? "page" : undefined} onClick={() => {if(!personal && ["invoices","payments","refunds","reconciliation","rules"].includes(key))resource.open(key);else if(!personal && resource.id)resource.open(undefined,false,{finance_tab:key});else setTab(key);}}>{labels[key]}</button>)}</nav>
    {tab === "overview" && admin && <FinanceOverview locale={locale} />}
    {tab === "invoices" && <FinanceInvoices locale={locale} personal={personal} />}
    {["payments", "refunds"].includes(tab) && <FinancePayments key={tab} locale={locale} refundsOnly={tab === "refunds"} personal={personal} />}
    {tab === "reconciliation" && admin && <FinanceReconciliation locale={locale} />}
    {tab === "rules" && admin && <FinanceRules locale={locale} />}
  </div>;
}

function FinanceInvoices({locale,personal=false}: {locale: FinanceLocale; personal?: boolean}) {
  const {account} = useSession(); const draftAction = useFinanceAction();
  const search = useSearchParams();
  const linkedCase = search.get("case");
  const [status, setStatus] = useState(""); const [caseId, setCaseId] = useState(linkedCase && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(linkedCase) ? linkedCase : ""); const [cursor, setCursor] = useState<string | null>(null);
  const initial = search.get("invoice");
  const route=useResourcePage("finance/invoices"),legacyRoute=useResourcePage("finance");
  const legacyId=legacyRoute.id&&/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(legacyRoute.id)?legacyRoute.id:undefined;
  const [localSelected,setLocalSelected]=useState(initial && /^[0-9a-hjkmnp-tv-z]{26}$/i.test(initial) ? initial : "");
  const selected=personal ? localSelected : route.id ?? legacyId ?? localSelected;
  const setSelected=(value:string)=>{if(personal)setLocalSelected(value);else route.open(value);};
  const [dirty,setDirty]=useState(false);
  useUnsavedChanges(dirty,locale==="nl");
  const params = new URLSearchParams(); if (status) params.set("status", status); if (caseId) params.set("case_id", caseId); if (cursor) params.set("cursor", cursor);
  const state = useApi<Invoice[]>("/invoices?" + params);
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  if(!personal && (route.creating||legacyRoute.creating)) return <ResourcePage title={t("Prepare invoice","Factuur voorbereiden","Rechnung vorbereiten")} back={route.href()}>{account.capabilities.includes("invoices.issue") ? <section className="workspace-panel"><form className="workspace-actions" onChange={()=>setDirty(true)} onSubmit={e => {e.preventDefault(); const data = new FormData(e.currentTarget); void draftAction.run(async () => {const {data: created} = await draftAction.post<Invoice>("/cases/" + String(data.get("case")) + "/invoices", {fee_rule_codes: String(data.get("codes")).split(",").map(s => s.trim()).filter(Boolean)}); setDirty(false);route.saved(created.id); state.reload();});}}><label>{t("Case ID", "Dossier-ID", "Fall-ID")}<input name="case" required pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label><label>{t("Approved fee codes (comma separated)", "Goedgekeurde tariefcodes (komma-gescheiden)", "Freigegebene Gebührencodes (kommagetrennt)")}<input name="codes" required maxLength={650} /></label><button disabled={draftAction.busy}>{t("Prepare draft", "Concept voorbereiden", "Entwurf vorbereiten")}</button></form>{draftAction.error != null && <ApiState error={draftAction.error} />}</section> : <p role="alert">No permission to prepare invoices.</p>}</ResourcePage>;
  if(!personal && selected) return <ResourcePage title={t("Invoice details","Factuurdetails","Rechnungsdetails")} back={route.href()}><InvoiceDetail key={selected} id={selected} locale={locale} onChange={state.reload}/></ResourcePage>;
  return <><section className="workspace-panel">
    {!personal && account.capabilities.includes("invoices.issue") && <Link className="ns-button ns-primary" href={route.href("new")}>{t("Prepare invoice","Factuur voorbereiden","Rechnung vorbereiten")}</Link>}
    <FilterPanel><form className="workspace-actions" onSubmit={e => {e.preventDefault(); const data = new FormData(e.currentTarget); setCaseId(String(data.get("case_id")).trim()); setStatus(String(data.get("status"))); setCursor(null);}}>
    <label>{t("Status", "Status", "Status")}<Select name="status"><option value="">{t("All statuses", "Alle statussen", "Alle Status")}</option>{["draft", "issued", "part_paid", "paid", "overdue", "credited", "void"].map(s => <option key={s} value={s}>{financeStatus(s, locale)}</option>)}</Select></label>
    <label>{t("Case ID", "Dossier-ID", "Fall-ID")}<input name="case_id" pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label><button>{t("Filter", "Filteren", "Filtern")}</button></form></FilterPanel>
    <ApiState error={state.error} retry={state.reload}>{state.result && <>{state.result.data.length ? <div className="workspace-table" role="region" aria-label={t("Invoices", "Facturen", "Rechnungen")} tabIndex={0}><table className="admin-table"><thead><tr>{[t("Invoice", "Factuur", "Rechnung"), "Status", t("Due date", "Vervaldatum", "Fällig am"), t("Total incl. VAT", "Totaal incl. btw", "Gesamt inkl. MwSt."), t("Outstanding", "Openstaand", "Offen")].map(s => <th key={s}>{s}</th>)}</tr></thead><tbody>{state.result.data.map(row => <tr key={row.id}><td><button className="admin-row-link" aria-pressed={selected === row.id} onClick={() => setSelected(row.id)}>{row.number ?? row.id}</button></td><td><FinanceStatus value={row.status} locale={locale} /></td><td>{row.due_date ?? "—"}</td><td>{money(row.gross_minor, row.currency, locale)}</td><td>{money(row.outstanding_minor, row.currency, locale)}</td></tr>)}</tbody></table></div> : <p>{t("No invoices match these filters.", "Geen facturen gevonden met deze filters.", "Keine Rechnungen für diese Filter.")}</p>}
    <div className="workspace-actions"><button disabled={!cursor} onClick={() => setCursor(null)}>{t("First page", "Eerste pagina", "Erste Seite")}</button><button disabled={!state.result.meta?.next_cursor} onClick={() => setCursor(state.result?.meta?.next_cursor ?? null)}>{t("Next page", "Volgende pagina", "Nächste Seite")}</button></div></>}</ApiState></section>
    {selected && <InvoiceDetail key={selected} id={selected} locale={locale} onChange={state.reload} />}</>;
}

function InvoiceDetail({id, locale, onChange}: {id: string; locale: FinanceLocale; onChange: () => void}) {
  const state = useApi<Invoice>("/invoices/" + id); const {account} = useSession(); const action = useFinanceAction();
  const [reason, setReason] = useState(""); const intentRef = useRef<string | null>(null);
  const invoice = state.result?.data; const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  const can = (cap: string) => account.capabilities.includes(cap);
  async function pay() {if (!invoice) return; await action.run(async () => {
    if (!intentRef.current) {
      try {intentRef.current = (await action.post<Intent>("/payment-intents", {invoice_id: id, payment_method: "ideal", expected_invoice_version: invoice.version})).data.id;}
      catch (error) {
        const details = error instanceof ApiError ? error.details as {intent_id?: string[]} : undefined;
        if (error instanceof ApiError && error.code === "DUPLICATE_INTENT" && details?.intent_id?.[0]) intentRef.current = details.intent_id[0]; else throw error;
      }
    }
    const result = await action.post<{checkout_url: string}>("/payment-intents/" + intentRef.current + "/checkout");
    window.location.assign(checkoutUrl(result.data.checkout_url));
  });}
  async function change(kind: string) {if (!invoice) return; await action.run(async () => {await action.post("/invoices/" + id + "/" + kind, kind === "credit" ? {reason} : {}, invoice.version); state.reload(); onChange();});}
  return <section className="workspace-panel finance-detail" aria-label={t("Invoice details", "Factuurdetails", "Rechnungsdetails")}><ApiState error={state.error} retry={state.reload}>{invoice && <>
    <div className="finance-heading"><h2>{invoice.number ?? t("Draft invoice", "Conceptfactuur", "Rechnungsentwurf")}</h2><FinanceStatus value={invoice.status} locale={locale} /></div>
    <dl className="finance-references"><dt>{t("Case", "Dossier", "Fall")}</dt><dd>{invoice.case_id}</dd><dt>{t("Contract", "Contract", "Vertrag")}</dt><dd>{invoice.contract_id ?? "—"}</dd><dt>{t("Issuer", "Uitgever", "Aussteller")}</dt><dd>{invoice.accounting_provider} {invoice.provider_invoice_id}</dd><dt>{t("Invoice date / due date", "Factuurdatum / vervaldatum", "Rechnungsdatum / Fälligkeit")}</dt><dd>{invoice.issue_date ?? "—"} / {invoice.due_date ?? "—"}</dd></dl>
    <ul className="finance-lines">{invoice.lines.map(line => <li key={line.id}><span>{line.quantity} × {line.description}</span><strong>{money(line.gross_minor, invoice.currency, locale)}</strong></li>)}</ul>
    <dl className="finance-totals">{[[t("Net", "Netto", "Netto"), invoice.net_minor], [t("VAT", "Btw", "MwSt."), invoice.tax_minor], [t("Total", "Totaal", "Gesamt"), invoice.gross_minor], [t("Paid", "Betaald", "Bezahlt"), invoice.paid_minor], [t("Outstanding", "Openstaand", "Offen"), invoice.outstanding_minor]].map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{money(amount as number, invoice.currency, locale)}</dd></div>)}</dl>
    {action.error != null && <ApiState error={action.error} />}
    <div className="workspace-actions">
      {invoice.pdf_available && <button disabled={action.busy} onClick={() => void action.run(async () => {const {data} = await api<{download_url: string}>("/invoices/" + id + "/pdf"); window.location.assign(signedApiPath(data.download_url, "/invoices/" + id + "/pdf/download"));})}>{t("Download PDF", "PDF downloaden", "PDF herunterladen")}</button>}
      {String(invoice.payer_id) === String(account.id) && ["issued", "part_paid", "overdue"].includes(invoice.status) && invoice.outstanding_minor > 0 && <button className="finance-primary" disabled={action.busy} onClick={() => void pay()}>{t("Pay securely with iDEAL", "Veilig betalen met iDEAL", "Sicher mit iDEAL bezahlen")}</button>}
      {can("invoices.issue") && invoice.status === "draft" && <button disabled={action.busy} onClick={() => void change("issue")}>{t("Issue invoice", "Factuur uitgeven", "Rechnung ausstellen")}</button>}
      {can("invoices.issue") && ["issued", "part_paid", "overdue"].includes(invoice.status) && <button disabled={action.busy} onClick={() => void change("send")}>{t("Send invoice", "Factuur versturen", "Rechnung senden")}</button>}
    </div>
    {can("invoices.issue") && ["issued", "overdue"].includes(invoice.status) && invoice.paid_minor === 0 && <form className="workspace-actions" onSubmit={e => {e.preventDefault(); void change("credit");}}><label>{t("Credit reason", "Reden voor creditnota", "Grund der Gutschrift")}<input required minLength={5} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button disabled={action.busy || reason.trim().length < 5}>{t("Issue credit note", "Creditnota uitgeven", "Gutschrift ausstellen")}</button></form>}
    {invoice.credit_notes.length > 0 && <><h3>{t("Linked credit notes", "Gekoppelde creditnota’s", "Verknüpfte Gutschriften")}</h3><ul>{invoice.credit_notes.map(note => <li key={note.id}>{note.number} · {money(note.gross_minor, invoice.currency, locale)} · {note.reason}</li>)}</ul></>}
  </>}</ApiState></section>;
}

function FinancePayments({locale, refundsOnly, personal=false}: {locale: FinanceLocale; refundsOnly: boolean; personal?:boolean}) {
  const {account}=useSession();
  const [status, setStatus] = useState("");
  const route=useResourcePage("finance/"+(refundsOnly?"refunds":"payments"));
  const [localSelected,setLocalSelected]=useState<string>();
  const selected=personal?localSelected:route.id;
  const setSelected=(value:string)=>{if(personal)setLocalSelected(value);else route.open(value);};
  const state = useApi<Payment[]>("/payments" + (status ? "?status=" + status : ""));
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  if(selected&&!personal)return <ResourcePage title={t("Payment details","Betalingsdetails","Zahlungsdetails")} back={route.href()} edit={!route.editing&&account.capabilities.includes("payments.refund")?route.href(selected,true):undefined}><PaymentDetail id={selected} locale={locale} editing={route.editing}/></ResourcePage>;
  return <><section className="workspace-panel"><FilterPanel><label>Status <Select value={status} onChange={e => setStatus(e.target.value)}><option value="">{t("All statuses", "Alle statussen", "Alle Status")}</option>{["open", "pending", "authorized", "paid", "failed", "canceled", "expired"].map(s => <option key={s} value={s}>{financeStatus(s, locale)}</option>)}</Select></label></FilterPanel>
    {refundsOnly && <p>{t("Select a payment to review or request refunds.", "Selecteer een betaling om terugbetalingen te bekijken of aan te vragen.", "Wählen Sie eine Zahlung, um Erstattungen zu prüfen oder anzufordern.")}</p>}
    <ApiState error={state.error} retry={state.reload}>{state.result && <>{state.result.data.length ? <ul className="finance-records">{state.result.data.map(row => <li key={row.id}><button onClick={() => setSelected(row.id)}><span>{row.payment_id ?? row.id}</span><FinanceStatus value={row.status} locale={locale} /><strong>{money(row.amount_minor, row.currency, locale)}</strong></button></li>)}</ul> : <p>{t("No payments found.", "Geen betalingen gevonden.", "Keine Zahlungen gefunden.")}</p>}</>}</ApiState></section>
    {selected && <PaymentDetail key={selected} id={selected} locale={locale} editing={personal} />}</>;
}

function PaymentDetail({id, locale, editing=false}: {id: string; locale: FinanceLocale; editing?: boolean}) {
  const state = useApi<Payment>("/payments/" + id); const refunds = useApi<Refund[]>("/payments/" + id + "/refunds"); const {account} = useSession(); const action = useFinanceAction();
  const [amount, setAmount] = useState(""); const [reason, setReason] = useState(""); const payment = state.result?.data;
  useUnsavedChanges(editing && (!!amount || !!reason));
  const invoiceRoute=useResourcePage("finance/invoices");
  const intent = useApi<Intent>(payment ? "/payment-intents/" + payment.intent_id : null);
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  return <section className="workspace-panel finance-detail" aria-label={t("Payment details", "Betalingsdetails", "Zahlungsdetails")}><ApiState error={state.error} retry={state.reload}>{payment && <><h2>{payment.payment_id ?? payment.id}</h2><FinanceStatus value={payment.status} locale={locale} />
    <p>{t("Payment intent", "Betaalintentie", "Zahlungsauftrag")}: {payment.intent_id}</p>
    <ApiState error={intent.error} retry={intent.reload}>{intent.result && <p>{t("Invoice", "Factuur", "Rechnung")}: <Link href={invoiceRoute.href(intent.result.data.invoice_id)}>{intent.result.data.invoice_id}</Link></p>}</ApiState>
    <p>{t("Payment amount", "Betaalbedrag", "Zahlungsbetrag")}: {money(payment.amount_minor, payment.currency, locale)} · {t("Settlement amount", "Af te rekenen bedrag", "Abrechnungsbetrag")}: {payment.settlement_minor === null ? t("Not confirmed", "Niet bevestigd", "Nicht bestätigt") : money(payment.settlement_minor, payment.currency, locale)}</p>
    <ApiState error={refunds.error} retry={refunds.reload}>{refunds.result && <><h3>{t("Refunds", "Terugbetalingen", "Erstattungen")}</h3>{refunds.result.data.length ? <ul className="finance-lines">{refunds.result.data.map(refund => <li key={refund.id}><span>{money(refund.amount_minor, refund.currency, locale)} · {refund.reason}</span><FinanceStatus value={refund.display_status ?? (["queued", "pending"].includes(refund.status) ? "processing" : refund.status)} locale={locale} />{refund.status === "awaiting_approval" && String(refund.requested_by) !== String(account.id) && account.capabilities.includes("payments.refund") && <button disabled={action.busy} onClick={() => void action.run(async () => {await action.post("/refunds/" + refund.id + "/approve"); refunds.reload();})}>{t("Approve refund", "Terugbetaling goedkeuren", "Erstattung freigeben")}</button>}</li>)}</ul> : <p>{t("No refunds recorded.", "Geen terugbetalingen vastgelegd.", "Keine Erstattungen erfasst.")}</p>}</>}</ApiState>
    {action.error != null && <ApiState error={action.error} />}
    {editing && payment.status === "paid" && account.capabilities.includes("payments.refund") && <form className="workspace-actions" onSubmit={e => {e.preventDefault(); void action.run(async () => {await action.post("/payments/" + id + "/refunds", {amount_minor: Number(amount), reason}); refunds.reload(); state.reload(); setReason(""); setAmount("");});}}><label>{t("Refund amount (cents)", "Terug te betalen bedrag (centen)", "Erstattungsbetrag (Cent)")}<input required inputMode="numeric" type="number" min={1} step={1} value={amount} onChange={e => setAmount(e.target.value)} /></label><label>{t("Reason", "Reden", "Grund")}<input required minLength={5} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button disabled={action.busy}>{t("Request refund", "Terugbetaling aanvragen", "Erstattung anfordern")}</button><p>{t("Fresh MFA and any required second approval are checked before processing.", "Recente MFA en eventuele tweede goedkeuring worden gecontroleerd vóór verwerking.", "Aktuelle MFA und erforderliche zweite Freigaben werden vor der Bearbeitung geprüft.")}</p></form>}
  </>}</ApiState></section>;
}
