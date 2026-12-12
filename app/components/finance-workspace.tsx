"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import {useEffect, useRef, useState} from "react";
import {useSearchParams} from "next/navigation";
import {api, ApiError, signedApiPath} from "../api-client";
import {amountMinor, checkoutUrl, financeStatus, financeText, money, type FinanceLocale, type ChargebackResolution, type Invoice, type Intent, type Payment, type Refund} from "../finance";
import {ApiState, useApi} from "./api-state";
import {LookupSelect} from "./lookup-select";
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

type FinanceFilters = Partial<Record<"location_id" | "yacht_id" | "case_id" | "invoice_id" | "payer_id" | "from" | "to", string>>;
function readFilters(data: FormData, keys: (keyof FinanceFilters)[]): FinanceFilters {
  return Object.fromEntries(keys.map(key => [key, String(data.get(key) ?? "").trim()]).filter(([, value]) => value));
}
/** Location filter for finance staff: the server lists only locations in the user's own scope. */
export function LocationFilter({locale, value, onChange}: {locale: FinanceLocale; value?: string; onChange?: (value: string) => void}) {
  const {account} = useSession();
  const locations = useApi<{id: string; name: string}[]>(account.capabilities.includes("finance.view") || account.capabilities.includes("locations.view") ? "/locations" : null);
  const label = financeText(locale, "Location", "Locatie", "Standort");
  const all = financeText(locale, "All locations", "Alle locaties", "Alle Standorte");
  const options = locations.result?.data ?? [];
  return <label>{label}<Select name="location_id" {...(onChange ? {value: value ?? "", onChange: e => onChange(e.target.value)} : {defaultValue: ""})}><option value="">{all}</option>{options.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}</Select></label>;
}

/** Payer filter for finance staff: payers are user accounts, identified by their numeric user ID. */
function PayerFilter({locale}: {locale: FinanceLocale}) {
  const [payer, setPayer] = useState("");
  return <LookupSelect name="payer_id" label={financeText(locale, "Payer", "Betaler", "Zahlungspflichtiger")} path="/users" value={payer} onChange={setPayer} toOption={(user: {id: number; name: string; email?: string | null}) => ({ value: String(user.id), label: user.email ? `${user.name} · ${user.email}` : user.name })} placeholder={financeText(locale, "All payers", "Alle betalers", "Alle Zahlungspflichtigen")} />;
}

export function FinanceWorkspace({locale: initialLocale = "en", personal = false}: {locale?: FinanceLocale; personal?: boolean}) {
  const [locale, setLocale] = useState(initialLocale);
  useEffect(() => setLocale(initialLocale), [initialLocale]);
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
      <label>{t("Language", "Taal", "Sprache")}<Select aria-label="Finance language" value={locale} onChange={e => setLocale(e.target.value as FinanceLocale)}><option value="en">English</option><option value="nl">Nederlands</option><option value="de">Deutsch</option><option value="fr">Français</option></Select></label></header>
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
  const [filters, setFilters] = useState<FinanceFilters>({});
  const initial = search.get("invoice");
  const route=useResourcePage("finance/invoices"),legacyRoute=useResourcePage("finance");
  const legacyId=legacyRoute.id&&/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(legacyRoute.id)?legacyRoute.id:undefined;
  const [localSelected,setLocalSelected]=useState(initial && /^[0-9a-hjkmnp-tv-z]{26}$/i.test(initial) ? initial : "");
  const selected=personal ? localSelected : route.id ?? legacyId ?? localSelected;
  const setSelected=(value:string)=>{if(personal)setLocalSelected(value);else route.open(value);};
  const [dirty,setDirty]=useState(false);
  useUnsavedChanges(dirty,locale==="nl");
  const params = new URLSearchParams(); if (status) params.set("status", status); if (caseId) params.set("case_id", caseId); if (cursor) params.set("cursor", cursor);
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  const state = useApi<Invoice[]>("/invoices?" + params);
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  if(!personal && (route.creating||legacyRoute.creating)) return <ResourcePage title={t("Prepare invoice","Factuur voorbereiden","Rechnung vorbereiten")} back={route.href()}>{account.capabilities.includes("invoices.issue") ? <section className="workspace-panel"><form className="workspace-actions" onChange={()=>setDirty(true)} onSubmit={e => {e.preventDefault(); const data = new FormData(e.currentTarget); void draftAction.run(async () => {const {data: created} = await draftAction.post<Invoice>("/cases/" + String(data.get("case")) + "/invoices", {fee_rule_codes: String(data.get("codes")).split(",").map(s => s.trim()).filter(Boolean)}); setDirty(false);route.saved(created.id); state.reload();});}}><label>{t("Case ID", "Dossier-ID", "Fall-ID")}<input name="case" required pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label><label>{t("Approved fee codes (comma separated)", "Goedgekeurde tariefcodes (komma-gescheiden)", "Freigegebene Gebührencodes (kommagetrennt)")}<input name="codes" required maxLength={650} /></label><button disabled={draftAction.busy}>{t("Prepare draft", "Concept voorbereiden", "Entwurf vorbereiten")}</button></form>{draftAction.error != null && <ApiState error={draftAction.error} />}</section> : <p role="alert">No permission to prepare invoices.</p>}</ResourcePage>;
  if(!personal && selected) return <ResourcePage title={t("Invoice details","Factuurdetails","Rechnungsdetails")} back={route.href()}><InvoiceDetail key={selected} id={selected} locale={locale} onChange={state.reload}/></ResourcePage>;
  return <><section className="workspace-panel">
    {!personal && account.capabilities.includes("invoices.issue") && <Link className="ns-button ns-primary" href={route.href("new")}>{t("Prepare invoice","Factuur voorbereiden","Rechnung vorbereiten")}</Link>}
    <FilterPanel><form className="workspace-actions" onSubmit={e => {e.preventDefault(); const data = new FormData(e.currentTarget); setCaseId(String(data.get("case_id") ?? "").trim()); setStatus(String(data.get("status"))); setFilters(readFilters(data, ["location_id", "yacht_id", "payer_id", "from", "to"])); setCursor(null);}}>
    <label>{t("Status", "Status", "Status")}<Select name="status"><option value="">{t("All statuses", "Alle statussen", "Alle Status")}</option>{["draft", "issued", "part_paid", "paid", "overdue", "credited", "void"].map(s => <option key={s} value={s}>{financeStatus(s, locale)}</option>)}</Select></label>
    {!personal && <label>{t("Case ID", "Dossier-ID", "Fall-ID")}<input name="case_id" pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label>}
    {!personal && <><LocationFilter locale={locale} /><label>{t("Yacht ID", "Jacht-ID", "Yacht-ID")}<input name="yacht_id" pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label><PayerFilter locale={locale} /></>}
    <label>{t("Invoice date from", "Factuurdatum vanaf", "Rechnungsdatum ab")}<input type="date" name="from" /></label><label>{t("Invoice date to", "Factuurdatum tot en met", "Rechnungsdatum bis")}<input type="date" name="to" /></label>
    <button>{t("Filter", "Filteren", "Filtern")}</button></form></FilterPanel>
    <ApiState error={state.error} retry={state.reload}>{state.result && <>{state.result.data.length ? <div className="workspace-table" role="region" aria-label={t("Invoices", "Facturen", "Rechnungen")} tabIndex={0}><table className="admin-table"><thead><tr>{[t("Invoice", "Factuur", "Rechnung"), "Status", t("Due date", "Vervaldatum", "Fällig am"), t("Total incl. VAT", "Totaal incl. btw", "Gesamt inkl. MwSt."), t("Outstanding", "Openstaand", "Offen")].map(s => <th key={s}>{s}</th>)}</tr></thead><tbody>{state.result.data.map(row => <tr key={row.id}><td><button className="admin-row-link" aria-pressed={selected === row.id} onClick={() => setSelected(row.id)}>{row.number ?? row.id}</button></td><td><FinanceStatus value={row.status} locale={locale} /></td><td>{personal ? longDate(row.due_date, locale) : row.due_date ?? "—"}</td><td>{money(row.gross_minor, row.currency, locale)}</td><td>{money(row.outstanding_minor, row.currency, locale)}</td></tr>)}</tbody></table></div> : <p>{t("No invoices match these filters.", "Geen facturen gevonden met deze filters.", "Keine Rechnungen für diese Filter.")}</p>}
    <div className="workspace-actions"><button disabled={!cursor} onClick={() => setCursor(null)}>{t("First page", "Eerste pagina", "Erste Seite")}</button><button disabled={!state.result.meta?.next_cursor} onClick={() => setCursor(state.result?.meta?.next_cursor ?? null)}>{t("Next page", "Volgende pagina", "Nächste Seite")}</button></div></>}</ApiState></section>
    {selected && <InvoiceDetail key={selected} id={selected} locale={locale} onChange={state.reload} personal={personal} />}</>;
}

/** "17 december 2026" for customers instead of the ISO date. */
function longDate(value: string | null | undefined, locale: FinanceLocale) {
  if (!value) return "—";
  const date = new Date(value.length === 10 ? value + "T12:00:00" : value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(locale === "nl" ? "nl-NL" : locale === "de" ? "de-DE" : locale === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function InvoiceDetail({id, locale, onChange, personal = false}: {id: string; locale: FinanceLocale; onChange: () => void; personal?: boolean}) {
  const state = useApi<Invoice>("/invoices/" + id); const {account} = useSession(); const action = useFinanceAction();
  const [reason, setReason] = useState(""); const [partial, setPartial] = useState("");
  const invoice = state.result?.data; const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  const can = (cap: string) => account.capabilities.includes(cap);
  const t4 = (en: string, nl: string, de: string, fr: string) => locale === "fr" ? fr : t(en, nl, de);
  const policy = invoice?.partial_payments;
  const payable = !!invoice && String(invoice.payer_id) === String(account.id) && ["issued", "part_paid", "overdue"].includes(invoice.status) && invoice.outstanding_minor > 0 && !invoice.disputed;
  const partialAllowed = payable && !!policy?.enabled && invoice!.outstanding_minor > policy.minimum_minor;
  async function pay() {if (!invoice) return; await action.run(async () => {
    const amount = partialAllowed && partial.trim() ? amountMinor(partial) : invoice.outstanding_minor;
    if (!Number.isFinite(amount) || amount < 1 || amount > invoice.outstanding_minor || (amount < invoice.outstanding_minor && amount < (policy?.minimum_minor ?? 1)))
      throw new ApiError(422, "PARTIAL_PAYMENT_NOT_ALLOWED", t4(`Enter an amount between ${money(policy?.minimum_minor ?? 1, invoice.currency, locale)} and ${money(invoice.outstanding_minor, invoice.currency, locale)}.`, `Vul een bedrag in tussen ${money(policy?.minimum_minor ?? 1, invoice.currency, locale)} en ${money(invoice.outstanding_minor, invoice.currency, locale)}.`, `Geben Sie einen Betrag zwischen ${money(policy?.minimum_minor ?? 1, invoice.currency, locale)} und ${money(invoice.outstanding_minor, invoice.currency, locale)} ein.`, `Saisissez un montant entre ${money(policy?.minimum_minor ?? 1, invoice.currency, locale)} et ${money(invoice.outstanding_minor, invoice.currency, locale)}.`));
    // No method is forced: Mollie's hosted checkout offers whichever methods are active on the account (iDEAL, card, …).
    let intentId: string;
    try {intentId = (await action.post<Intent>("/payment-intents", {invoice_id: id, expected_invoice_version: invoice.version, ...(amount < invoice.outstanding_minor ? {amount_minor: amount} : {})})).data.id;}
    catch (error) {
      const details = error instanceof ApiError ? error.details as {intent_id?: string[]} : undefined;
      if (!(error instanceof ApiError && error.code === "DUPLICATE_INTENT" && details?.intent_id?.[0])) throw error;
      // A payment is already in progress: continue it only when it is for the amount the payer chose now.
      const active = (await api<Intent>("/payment-intents/" + details.intent_id[0])).data;
      if (active.amount_minor !== amount) throw new ApiError(409, "DUPLICATE_INTENT", t4(`A payment of ${money(active.amount_minor, active.currency, locale)} is already in progress. Complete it, or wait until it expires before paying another amount.`, `Er loopt al een betaling van ${money(active.amount_minor, active.currency, locale)}. Rond die af of wacht tot die verloopt voordat je een ander bedrag betaalt.`, `Eine Zahlung über ${money(active.amount_minor, active.currency, locale)} läuft bereits. Schließen Sie sie ab oder warten Sie, bis sie abläuft, bevor Sie einen anderen Betrag zahlen.`, `Un paiement de ${money(active.amount_minor, active.currency, locale)} est déjà en cours. Finalisez-le ou attendez son expiration avant de payer un autre montant.`));
      intentId = active.id;
    }
    const result = await action.post<{checkout_url: string}>("/payment-intents/" + intentId + "/checkout");
    window.location.assign(checkoutUrl(result.data.checkout_url));
  });}
  async function change(kind: string) {if (!invoice) return; await action.run(async () => {await action.post("/invoices/" + id + "/" + kind, kind === "credit" ? {reason} : {}, invoice.version); state.reload(); onChange();});}
  return <section className="workspace-panel finance-detail" aria-label={t("Invoice details", "Factuurdetails", "Rechnungsdetails")}><ApiState error={state.error} retry={state.reload}>{invoice && <>
    <div className="finance-heading"><h2>{invoice.number ?? t("Draft invoice", "Conceptfactuur", "Rechnungsentwurf")}</h2><FinanceStatus value={invoice.status} locale={locale} /></div>
    {personal ? <dl className="finance-references"><dt>{t("Invoice date", "Factuurdatum", "Rechnungsdatum")}</dt><dd>{longDate(invoice.issue_date, locale)}</dd><dt>{t("Due date", "Te betalen vóór", "Fällig bis")}</dt><dd>{longDate(invoice.due_date, locale)}</dd></dl>
    : <dl className="finance-references"><dt>{t("Case", "Dossier", "Fall")}</dt><dd>{invoice.case_id}</dd><dt>{t("Contract", "Contract", "Vertrag")}</dt><dd>{invoice.contract_id ?? "—"}</dd><dt>{t("Issuer", "Uitgever", "Aussteller")}</dt><dd>{invoice.accounting_provider} {invoice.provider_invoice_id}</dd><dt>{t("Invoice date / due date", "Factuurdatum / vervaldatum", "Rechnungsdatum / Fälligkeit")}</dt><dd>{invoice.issue_date ?? "—"} / {invoice.due_date ?? "—"}</dd></dl>}
    <ul className="finance-lines">{invoice.lines.map(line => <li key={line.id}><span>{line.quantity} × {line.description}</span><strong>{money(line.gross_minor, invoice.currency, locale)}</strong></li>)}</ul>
    <dl className="finance-totals">{[[t("Net", "Netto", "Netto"), invoice.net_minor], [t("VAT", "Btw", "MwSt."), invoice.tax_minor], [t("Total", "Totaal", "Gesamt"), invoice.gross_minor], [t("Paid", "Betaald", "Bezahlt"), invoice.paid_minor], [t("Outstanding", "Openstaand", "Offen"), invoice.outstanding_minor]].map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{money(amount as number, invoice.currency, locale)}</dd></div>)}</dl>
    {action.error != null && <ApiState error={action.error} />}
    <div className="workspace-actions">
      {invoice.pdf_available && <button disabled={action.busy} onClick={() => void action.run(async () => {const {data} = await api<{download_url: string}>("/invoices/" + id + "/pdf"); window.location.assign(signedApiPath(data.download_url, "/invoices/" + id + "/pdf/download"));})}>{t("Download PDF", "PDF downloaden", "PDF herunterladen")}</button>}
      {payable && partialAllowed && <label>{t("Amount to pay now", "Nu te betalen bedrag", "Jetzt zu zahlender Betrag")} ({invoice.currency})<input inputMode="decimal" pattern="[0-9.,\s]+" placeholder={(invoice.outstanding_minor / 100).toFixed(2)} value={partial} onChange={e => setPartial(e.target.value)} aria-describedby={"partial-" + id} /><small id={"partial-" + id}>{t4(`Leave empty to pay the full balance. Minimum ${money(policy!.minimum_minor, invoice.currency, locale)}.`, `Laat leeg om het volledige saldo te betalen. Minimaal ${money(policy!.minimum_minor, invoice.currency, locale)}.`, `Leer lassen, um den vollen Betrag zu zahlen. Mindestens ${money(policy!.minimum_minor, invoice.currency, locale)}.`, `Laissez vide pour payer le solde complet. Minimum ${money(policy!.minimum_minor, invoice.currency, locale)}.`)}</small></label>}
      {payable && <button className="finance-primary" disabled={action.busy} onClick={() => void pay()}>{partialAllowed && partial.trim() ? t("Pay this amount securely", "Dit bedrag veilig betalen", "Diesen Betrag sicher bezahlen") : t("Pay securely online", "Veilig online betalen", "Sicher online bezahlen")}</button>}
      {invoice.disputed && <p role="status">{t("Finance is reviewing a disputed payment on this invoice. Paying again is not possible until that review is finished.", "Financiën beoordeelt een betwiste betaling op deze factuur. Opnieuw betalen kan pas als die beoordeling klaar is.", "Die Finanzabteilung prüft eine strittige Zahlung zu dieser Rechnung. Eine erneute Zahlung ist erst nach dieser Prüfung möglich.")}</p>}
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
  const [filters, setFilters] = useState<FinanceFilters>({});
  const route=useResourcePage("finance/"+(refundsOnly?"refunds":"payments"));
  const [localSelected,setLocalSelected]=useState<string>();
  const selected=personal?localSelected:route.id;
  const setSelected=(value:string)=>{if(personal)setLocalSelected(value);else route.open(value);};
  const query = new URLSearchParams(); if (status) query.set("status", status);
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  const state = useApi<Payment[]>("/payments" + (query.size ? "?" + query : ""));
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  if(selected&&!personal)return <ResourcePage title={t("Payment details","Betalingsdetails","Zahlungsdetails")} back={route.href()} edit={!route.editing&&account.capabilities.includes("payments.refund")?route.href(selected,true):undefined}><PaymentDetail id={selected} locale={locale} editing={route.editing}/></ResourcePage>;
  return <><section className="workspace-panel"><FilterPanel><form className="workspace-actions" onSubmit={e => {e.preventDefault(); setFilters(readFilters(new FormData(e.currentTarget), ["case_id", "invoice_id", "location_id", "payer_id", "from", "to"]));}}><label>Status <Select value={status} onChange={e => setStatus(e.target.value)}><option value="">{t("All statuses", "Alle statussen", "Alle Status")}</option>{["open", "pending", "authorized", "paid", "failed", "canceled", "expired"].map(s => <option key={s} value={s}>{financeStatus(s, locale)}</option>)}</Select></label>
    {!personal && <><label>{t("Case ID", "Dossier-ID", "Fall-ID")}<input name="case_id" pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label><label>{t("Invoice ID", "Factuur-ID", "Rechnungs-ID")}<input name="invoice_id" pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label><LocationFilter locale={locale} /><PayerFilter locale={locale} /></>}
    <label>{t("Created from", "Aangemaakt vanaf", "Erstellt ab")}<input type="date" name="from" /></label><label>{t("Created to", "Aangemaakt tot en met", "Erstellt bis")}<input type="date" name="to" /></label>
    <button>{t("Filter", "Filteren", "Filtern")}</button></form></FilterPanel>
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
  const invoiceId = intent.result?.data.invoice_id; const invoice = useApi<{ number?: string | null }>(invoiceId ? "/invoices/" + invoiceId : null);
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  return <section className="workspace-panel finance-detail" aria-label={t("Payment details", "Betalingsdetails", "Zahlungsdetails")}><ApiState error={state.error} retry={state.reload}>{payment && <><h2>{payment.payment_id ?? payment.id}</h2><FinanceStatus value={payment.status} locale={locale} />
    <p>{t("Payment intent", "Betaalintentie", "Zahlungsauftrag")}: {payment.intent_id}</p>
    <ApiState error={intent.error} retry={intent.reload}>{intent.result && <p>{t("Invoice", "Factuur", "Rechnung")}: <Link href={invoiceRoute.href(intent.result.data.invoice_id)}>{invoice.result?.data.number ?? intent.result.data.invoice_id}</Link></p>}</ApiState>
    <p>{t("Payment amount", "Betaalbedrag", "Zahlungsbetrag")}: {money(payment.amount_minor, payment.currency, locale)} · {t("Settlement amount", "Af te rekenen bedrag", "Abrechnungsbetrag")}: {payment.settlement_minor === null ? t("Not confirmed", "Niet bevestigd", "Nicht bestätigt") : money(payment.settlement_minor, payment.currency, locale)}</p>
    {payment.charged_back_minor > 0 && <Chargebacks payment={payment} locale={locale} onChange={state.reload} />}
    <ApiState error={refunds.error} retry={refunds.reload}>{refunds.result && <><h3>{t("Refunds", "Terugbetalingen", "Erstattungen")}</h3>{refunds.result.data.length ? <ul className="finance-lines">{refunds.result.data.map(refund => <li key={refund.id}><span>{money(refund.amount_minor, refund.currency, locale)} · {refund.reason}</span><FinanceStatus value={refund.display_status ?? (["queued", "pending"].includes(refund.status) ? "processing" : refund.status)} locale={locale} />{refund.status === "awaiting_approval" && String(refund.requested_by) !== String(account.id) && account.capabilities.includes("payments.refund") && <button disabled={action.busy} onClick={() => void action.run(async () => {await action.post("/refunds/" + refund.id + "/approve"); refunds.reload();})}>{t("Approve refund", "Terugbetaling goedkeuren", "Erstattung freigeben")}</button>}</li>)}</ul> : <p>{t("No refunds recorded.", "Geen terugbetalingen vastgelegd.", "Keine Erstattungen erfasst.")}</p>}</>}</ApiState>
    {action.error != null && <ApiState error={action.error} />}
    {editing && payment.status === "paid" && account.capabilities.includes("payments.refund") && <form className="workspace-actions" onSubmit={e => {e.preventDefault(); void action.run(async () => {await action.post("/payments/" + id + "/refunds", {amount_minor: amountMinor(amount), reason}); refunds.reload(); state.reload(); setReason(""); setAmount("");});}}><label>{t("Refund amount", "Terug te betalen bedrag", "Erstattungsbetrag")} ({payment.currency})<input required inputMode="decimal" pattern="[0-9.,\s]+" placeholder="1.000,00" value={amount} onChange={e => setAmount(e.target.value)} /></label><label>{t("Reason", "Reden", "Grund")}<input required minLength={5} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button disabled={action.busy}>{t("Request refund", "Terugbetaling aanvragen", "Erstattung anfordern")}</button><p>{t("Fresh MFA and any required second approval are checked before processing.", "Recente MFA en eventuele tweede goedkeuring worden gecontroleerd vóór verwerking.", "Aktuelle MFA und erforderliche zweite Freigaben werden vor der Bearbeitung geprüft.")}</p></form>}
  </>}</ApiState></section>;
}

/** W2h: chargeback hold, its append-only resolution history and (Finance) recording a verified resolution. */
function Chargebacks({payment, locale, onChange}: {payment: Payment; locale: FinanceLocale; onChange: () => void}) {
  const {account} = useSession(); const action = useFinanceAction();
  const history = useApi<ChargebackResolution[]>("/payments/" + payment.id + "/chargeback-resolutions");
  const [outcome, setOutcome] = useState<"reversed" | "recovered">("reversed"); const [evidence, setEvidence] = useState(""); const [note, setNote] = useState("");
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  const outcomes = {reversed: t("Reversed", "Teruggedraaid door provider", "Vom Anbieter storniert"), recovered: t("Recovered", "Teruggehaald", "Wiedereingezogen")};
  return <section aria-label={t("Chargeback resolutions", "Afhandeling terugboekingen", "Klärung von Rückbuchungen")}>
    <p>{t("Charged back", "Teruggeboekt", "Zurückgebucht")}: {money(payment.charged_back_minor, payment.currency, locale)}</p>
    {payment.disputed && <p role="alert">{t("Unresolved chargeback: payments and sale completion stay on hold until Finance records a verified resolution.", "Onopgeloste terugboeking: betalingen en de afronding van de verkoop blijven geblokkeerd tot Financiën een geverifieerde afhandeling vastlegt.", "Ungeklärte Rückbuchung: Zahlungen und der Verkaufsabschluss bleiben gesperrt, bis die Finanzabteilung eine geprüfte Klärung erfasst.")}</p>}
    <h3>{t("Chargeback resolutions", "Afhandeling terugboekingen", "Klärung von Rückbuchungen")}</h3>
    <ApiState error={history.error} retry={history.reload}>{history.result && (history.result.data.length ? <ul className="finance-lines">{history.result.data.map(row => <li key={row.id}><span>{outcomes[row.outcome]} · {money(row.charged_back_minor, row.currency, locale)} · {row.evidence_reference}{row.note ? " · " + row.note : ""}</span><small>{row.resolved_by_name ?? row.resolved_by} · {longDate(row.created_at, locale)}</small></li>)}</ul> : <p>{t("No resolution recorded yet.", "Nog geen afhandeling vastgelegd.", "Noch keine Klärung erfasst.")}</p>)}</ApiState>
    {payment.disputed && account.capabilities.includes("payments.refund") && <form className="workspace-actions" onSubmit={e => {e.preventDefault(); void action.run(async () => {await action.post("/payments/" + payment.id + "/chargeback-resolutions", {outcome, evidence_reference: evidence.trim(), note: note.trim() || null, expected_charged_back_minor: payment.charged_back_minor}); setEvidence(""); setNote(""); history.reload(); onChange();});}}>
      <label>{t("Resolution", "Afhandeling", "Klärung")}<Select value={outcome} onChange={e => setOutcome(e.target.value as "reversed" | "recovered")}><option value="reversed">{t("Provider reversed the chargeback", "Provider heeft de terugboeking teruggedraaid", "Anbieter hat die Rückbuchung storniert")}</option><option value="recovered">{t("Amount re-collected and verified", "Bedrag opnieuw geïnd en gecontroleerd", "Betrag erneut eingezogen und geprüft")}</option></Select></label>
      <label>{t("Evidence reference", "Referentie bewijsstuk", "Nachweisreferenz")}<input required minLength={3} maxLength={191} value={evidence} onChange={e => setEvidence(e.target.value)} /></label>
      <label>{t("Note (optional)", "Notitie (optioneel)", "Notiz (optional)")}<input maxLength={2000} value={note} onChange={e => setNote(e.target.value)} /></label>
      <button disabled={action.busy || evidence.trim().length < 3}>{t("Record verified resolution", "Geverifieerde afhandeling vastleggen", "Geprüfte Klärung erfassen")}</button>
    </form>}
    {action.error != null && <ApiState error={action.error} />}
  </section>;
}
