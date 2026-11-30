"use client";

import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api, errorMessage } from "../api-client";
import { useSession } from "./session-workspace";
import { ApiState, useApi } from "./api-state";
import "../analytics.css";
import type { Locale } from "../i18n";

type Row = Record<string, unknown>;
type Report = { period?: { from: string; to: string; timezone: string; currency: string; branch_scope?: string[] | null }; freshness?: Record<string, { status: string; stale: boolean; last_success_at: string | null }>; [key: string]: unknown };
const views = [["summary", "Overview", "Overzicht"], ["funnel", "Buyer & seller funnel", "Kopers- & verkoperstrechter"], ["geography", "Visitors & geography", "Bezoekers & geografie"], ["yachts", "Yacht performance", "Jachtprestaties"], ["search", "Search intelligence", "Zoekinzichten"], ["roi", "Channels & ROI", "Kanalen & ROI"], ["branches", "Branch performance", "Vestigingsprestaties"], ["data-quality", "Data quality", "Datakwaliteit"]];
const endpoint: Record<string, string> = { yachts: "listings", roi: "channels" };
const label = (value: string) => value.replace(/_minor$/, "").replaceAll("_", " ").replace(/\b\w/g, x => x.toUpperCase());
const rows = (value: unknown): Row[] => Array.isArray(value) ? value as Row[] : [];
const object = (value: unknown): Row => value && typeof value === "object" && !Array.isArray(value) ? value as Row : {};
function display(value: unknown, key = "", currency = "EUR", locale = "en"): string {
  if (value == null) return "N/A";
  if (Array.isArray(value)) return value.map(item => display(item, key, currency, locale)).join(", ");
  if (typeof value === "number") {
    if (key.endsWith("_minor")) return new Intl.NumberFormat(locale, { style: "currency", currency }).format(value / 100);
    if (key === "ctr") return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(value);
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value) + (key.endsWith("_pct") ? "%" : "");
  }
  if (typeof value === "object") return Object.entries(object(value)).map(([k, v]) => `${label(k)}: ${display(v, k, currency, locale)}`).join(" · ");
  return String(value);
}
function Table({ title, value, columns, action, currency, locale }: { title: string; value: unknown; columns: string[]; action?: (row: Row) => ReactNode; currency: string; locale: string }) {
  const data = rows(value);
  return <section className="analytics-panel"><h2>{title}</h2>{!Array.isArray(value) ? <p className="analytics-notice">{display(value ?? "INSUFFICIENT_DATA")}</p> : !data.length ? <p>{locale === "nl" ? "Geen resultaten voor deze filters." : "No results for these filters."}</p> : <div className="analytics-table" role="region" tabIndex={0} aria-label={title}><table><thead><tr>{columns.map(key => <th key={key} scope="col">{label(key)}</th>)}{action && <th scope="col">{locale === "nl" ? "Details" : "Details"}</th>}</tr></thead><tbody>{data.map((row, index) => <tr key={String(row.listing_id ?? row.branch_id ?? index)}>{columns.map(key => <td key={key}>{display(row[key], key, currency, locale)}</td>)}{action && <td>{action(row)}</td>}</tr>)}</tbody></table></div>}</section>;
}

export function AnalyticsWorkspace({ locale = "en" }: { locale?: Locale }) {
  const { account, revision } = useSession();
  const nl = locale === "nl", params = useSearchParams(), path = usePathname(), router = useRouter();
  const t = (en: string, dutch: string) => nl ? dutch : en;
  const requested = params.get("view") ?? "summary";
  const view = [...views.map(item => item[0]), "analyst"].includes(requested) ? requested : "summary";
  const allowed = account.capabilities.includes("analytics.view");
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
  const start = new Date(today + "T12:00:00Z"); start.setUTCDate(start.getUTCDate() - 29);
  const filters = new URLSearchParams();
  filters.set("from", params.get("from") || start.toISOString().slice(0, 10)); filters.set("to", params.get("to") || today);
  for (const key of ["branch_id", "listing_id", "broker_id", "connection_id"]) { const value = params.get(key); if (value) filters.set(key, value); }
  if (!filters.has("branch_id") && account.active_context.scope_type === "location" && account.active_context.scope_id) filters.set("branch_id", account.active_context.scope_id);
  const filterKey = filters.toString();
  const from = filters.get("from")!, to = filters.get("to")!;
  const validDates = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to && (Date.parse(to) - Date.parse(from)) / 86400000 < 400;
  const offset = Math.max(0, Number(params.get("offset")) || 0), limit = 25;
  const reportQuery = new URLSearchParams(filters);
  if (view === "yachts" || view === "branches") { reportQuery.set("limit", String(limit)); reportQuery.set("offset", String(offset)); }
  if (view === "yachts" && params.get("q")) reportQuery.set("q", params.get("q")!.slice(0, 80));
  const detail = view === "yachts" ? params.get("detail") : null;
  const detailValid = detail && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(detail);
  const state = useApi<Report>(allowed && validDates && view !== "analyst" ? `/admin/analytics/${detailValid ? "listings/" + detail : endpoint[view] ?? view}?${reportQuery}` : null);
  const sales = useApi<Report>(allowed && validDates && view === "summary" ? "/admin/analytics/sales?" + filterKey : null);
  const definitions = useApi<Report>(allowed && view === "data-quality" ? "/admin/analytics/definitions" : null);
  const status = useApi<Report>(allowed && view === "data-quality" ? "/admin/analytics/sync-status?" + filterKey : null);
  const [exporting, setExporting] = useState(false), [failure, setFailure] = useState("");
  const data = state.result?.data, currency = data?.period?.currency ?? "EUR";
  function href(change: Record<string, string | null>) { const next = new URLSearchParams(params); for (const [key, value] of Object.entries(change)) { if (value === null || value === "") next.delete(key); else next.set(key, value); } return path + "?" + next; }
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget), next: Record<string, string | null> = { offset: null, detail: null };
    for (const key of ["from", "to", "branch_id", "listing_id", "broker_id", "connection_id", "q"]) next[key] = String(form.get(key) ?? "");
    router.replace(href(next), { scroll: false });
  }
  async function exportCsv() {
    setExporting(true); setFailure("");
    try {
      const response = await fetch("/api/v1/admin/analytics/export?" + filterKey, { credentials: "same-origin", cache: "no-store", headers: { Accept: "text/csv" } });
      if (!response.ok || !response.headers.get("content-type")?.includes("text/csv")) throw new Error(t("CSV export failed. Refresh your session and retry.", "CSV-export mislukt. Vernieuw je sessie en probeer opnieuw."));
      const url = URL.createObjectURL(await response.blob()), anchor = document.createElement("a"); anchor.href = url; anchor.download = `yacht-performance-${from}-${to}.csv`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { setFailure(error instanceof Error ? error.message : errorMessage(error)); } finally { setExporting(false); }
  }
  const table = (title: string, value: unknown, columns: string[], action?: (row: Row) => ReactNode) => <Table {...{ title, value, columns, action, currency, locale }} />;
  if (!allowed) return <p role="alert">{t("Analytics is unavailable in your current role.", "Analytics is niet beschikbaar in je huidige rol.")}</p>;
  return <div className="analytics-workspace">
    <header className="analytics-heading"><div><p className="dashboard-eyebrow">{t("MARKETING & SALES INTELLIGENCE", "MARKETING- & VERKOOPINZICHTEN")}</p><h1>{t("Analytics & AI insights", "Analytics & AI-inzichten")}</h1><p>{t("From yacht discovery to completed sales.", "Van jachtinteresse tot afgeronde verkoop.")}</p></div><div className="analytics-actions"><button onClick={state.reload} disabled={view === "analyst"}>{t("Refresh report", "Rapport vernieuwen")}</button><button onClick={() => void exportCsv()} disabled={!validDates || exporting}>{exporting ? t("Exporting…", "Exporteren…") : t("Yacht CSV", "Jachten CSV")}</button><button onClick={() => window.print()} disabled={!data}>{t("Print / save PDF", "Afdrukken / PDF opslaan")}</button></div></header>
    <FilterPanel><form className="analytics-filters" onSubmit={apply} key={filterKey + ":" + (params.get("q") ?? "") + ":" + revision}>
      <label>{t("From", "Van")}<input name="from" type="date" required defaultValue={from} /></label><label>{t("To", "Tot")}<input name="to" type="date" required defaultValue={to} /></label>
      {[["branch_id", t("Branch ID", "Vestigings-ID")], ["listing_id", t("Listing ID", "Advertentie-ID")], ["broker_id", t("Broker ID", "Makelaar-ID")], ["connection_id", t("Connection ID", "Verbindings-ID")]].map(([key, title]) => <label key={key}>{title}<input name={key} defaultValue={filters.get(key) ?? ""} inputMode={key === "broker_id" ? "numeric" : "text"} pattern={key === "broker_id" ? "[0-9]+" : "[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}"} placeholder={t("All permitted", "Alle toegestane")} /></label>)}
      {view === "yachts" && <label>{t("Search yachts", "Jachten zoeken")}<input name="q" type="search" maxLength={80} defaultValue={params.get("q") ?? ""} /></label>}
      <button type="submit">{t("Apply filters", "Filters toepassen")}</button><Link href={href({ from: null, to: null, branch_id: null, listing_id: null, broker_id: null, connection_id: null, offset: null, detail: null, q: null })}>{t("Reset", "Herstellen")}</Link>
    </form></FilterPanel>
    <nav className="analytics-tabs" aria-label={t("Analytics views", "Analytics-weergaven")}>{[...views, ["analyst", "AI analyst", "AI-analist"]].map(([key, en, dutch]) => <Link key={key} href={href({ view: key, offset: null, detail: null, q: null })} aria-current={view === key ? "page" : undefined} scroll={false}>{nl ? dutch : en}</Link>)}</nav>
    <p className="analytics-period">{from} – {to} · {data?.period?.timezone ?? "Europe/Amsterdam"} · {currency} · {t("Server-enforced access scope", "Toegangsscope gecontroleerd door server")}</p>
    {!validDates ? <p role="alert">{t("Choose a valid date range of at most 400 days.", "Kies een geldig datumbereik van maximaal 400 dagen.")}</p> : view === "analyst" ? <Analyst key={filterKey + revision} query={filterKey} href={href} locale={locale} /> : <ApiState error={state.error} retry={state.reload}>{data && <div className="analytics-report">
      {view === "summary" && <>
        <section className="analytics-cards">{Object.entries(object(data.counts)).filter(([key]) => ["unique_new_leads", "booked_viewings", "closed_sales", "commission_minor", "eligible_website_visitors"].includes(key)).map(([key, value]) => <div className="analytics-panel" key={key}><span>{label(key)}</span><strong>{display(value, key, currency, locale)}</strong><small>{t("Lead-created cohort", "Cohort op leadaanmaak")}</small></div>)}</section>
        {table(t("Conversion & marketing KPIs", "Conversie- & marketing-KPI’s"), Object.entries(object(data.kpis)).map(([key, value]) => { const ratio = object(value); return { ...ratio, metric: label(key), value: ratio.value == null ? ratio.display ?? "N/A" : display(ratio.value, key.startsWith("cost_per_") ? key + "_minor" : key, currency, locale) }; }), ["metric", "value", "numerator", "denominator", "numerator_name", "denominator_name", "cohort", "sources", "assumption"])}
        <section className="analytics-panel"><h2>{t("Sales completed in period", "Verkopen afgerond in periode")}</h2><ApiState error={sales.error} retry={sales.reload}>{sales.result && <><p><strong>{display(sales.result.data.closed_sales)} {t("completed sales", "afgeronde verkopen")}</strong> · {display(sales.result.data.commission_minor, "commission_minor", currency, locale)} {t("paid commission", "betaalde commissie")}</p><p>{String(sales.result.data.limitations ?? "")}</p><small>{String(sales.result.data.cohort ?? "sale_completed_at")}</small></>}</ApiState></section>
        <section className="analytics-panel"><h2>{t("Traffic", "Verkeer")}</h2><dl className="analytics-details">{Object.entries(object(data.traffic)).map(([key, value]) => <div key={key}><dt>{label(key)}</dt><dd>{display(value, key, currency, locale)}</dd></div>)}</dl></section>
      </>}
      {view === "funnel" && <>{table(t("Buyer funnel · lead-created cohort", "Koperstrechter · cohort op leadaanmaak"), data.buyer, ["stage", "count", "conversion_from_previous_pct", "source"])}{table(t("Seller acquisition", "Verkoperswerving"), data.seller, ["stage", "count", "source"])}<p>{t("No-show viewings", "Niet verschenen bij bezichtiging")}: {display(data.no_show_viewings)} · {t("Closed lost", "Verloren dossiers")}: {display(data.closed_lost)}</p></>}
      {view === "geography" && <>{table(t("Countries", "Landen"), data.countries, ["key", "activeUsers", "sessions", "engagedSessions"])}{table(t("Devices", "Apparaten"), data.devices, ["key", "activeUsers", "sessions"])}</>}
      {view === "yachts" && <>{detail && <Link href={href({ detail: null })}>{t("Back to yacht performance", "Terug naar jachtprestaties")}</Link>}{table(t("Listing episodes", "Advertentieperiodes"), data.rows, ["title", "status", "detail_views", "unique_leads", "viewings_booked", "viewings_attended", "sea_trials_completed", "offers", "days_listed", "commission_minor"], row => <Link href={href({ detail: String(row.listing_id) })}>{t("Inspect yacht", "Jacht bekijken")}</Link>)}{data.funnel != null && table(t("Yacht buyer funnel", "Koperstrechter van jacht"), data.funnel, ["stage", "count", "conversion_from_previous_pct", "source"])}{typeof data.dossier_link === "string" && /^\/admin\/yachts\/[0-9A-HJKMNP-TV-Z]{26}$/i.test(data.dossier_link) && <Link href={data.dossier_link.replace("/admin/yachts/", `/${locale}/dashboard/yachts/`)}>{t("Open yacht dossier", "Jachtdossier openen")}</Link>}</>}
      {view === "search" && <>{table(t("Internal site searches · GA4", "Interne zoekopdrachten · GA4"), data.internal_search, ["key", "eventCount"])}{table(t("Searches without results", "Zoekopdrachten zonder resultaten"), data.zero_result_searches, ["key", "eventCount"])}{table(t("Google organic queries · Search Console", "Organische Google-zoekopdrachten · Search Console"), data.organic_search, ["key", "clicks", "impressions", "ctr", "position"])}{table(t("Demand without inventory", "Vraag zonder aanbod"), data.demand_without_inventory, ["key", "eventCount"])}</>}
      {view === "roi" && <>{table(t("First-touch attribution", "First-touch-attributie"), data.first_touch, ["source", "medium", "campaign", "leads", "closed_sales"])}{table(t("Last-touch attribution", "Last-touch-attributie"), data.last_touch, ["source", "medium", "campaign", "leads", "closed_sales"])}{table(t("Advertising spend", "Advertentie-uitgaven"), data.ad_spend, ["key", "cost_minor", "clicks", "conversions"])}<p>{t("Cost per sale and ROI require verified spend and commission. Assisted attribution is not supplied by this API.", "Kosten per verkoop en ROI vereisen geverifieerde uitgaven en commissie. De API levert geen ondersteunde attributie.")}</p></>}
      {view === "branches" && table(t("Branch comparison · lead-created cohort", "Vestigingsvergelijking · cohort op leadaanmaak"), data.branches, ["name", "active_listings", "unique_new_leads", "viewings_booked", "closed_sales", "commission_minor"], row => <Link href={href({ branch_id: String(row.branch_id), view: "summary", offset: null })}>{t("Inspect branch", "Vestiging bekijken")}</Link>)}
      {view === "data-quality" && <>{table(t("Reporting issues", "Rapportageproblemen"), data.issues, ["severity", "code", "source", "detail"])}<ApiState error={status.error} retry={status.reload}>{status.result && <>{table(t("Provider connections", "Providerverbindingen"), status.result.data.connections, ["id", "provider", "external_ref", "status", "last_verified_at", "last_error_code"])}{table(t("Recent sync runs", "Recente synchronisaties"), status.result.data.recent_runs, ["report", "period_from", "period_to", "status", "rows", "error_code", "finished_at"])}</>}</ApiState><section className="analytics-panel"><h2>{t("Metric definitions", "Metriekdefinities")}</h2><ApiState error={definitions.error} retry={definitions.reload}>{definitions.result && <><p>{String(definitions.result.data.lead_definition ?? "")}</p>{table(t("Definitions", "Definities"), Object.entries(object(definitions.result.data.metrics)).map(([key, value]) => ({ metric: label(key), ...object(value) })), ["metric", "numerator", "denominator", "scale", "cohort", "sources", "assumption"])}</>}</ApiState></section></>}
      {(view === "branches" || view === "yachts") && !detail && <nav className="analytics-actions" aria-label={t("Report pagination", "Rapportpaginering")}><button disabled={!offset} onClick={() => router.replace(href({ offset: String(Math.max(0, offset - limit)) }), { scroll: false })}>{t("Previous", "Vorige")}</button><span>{display(data.total)} {t("total", "totaal")} · {t("Page", "Pagina")} {Math.floor(offset / limit) + 1}</span><button disabled={offset + limit >= Number(data.total ?? 0)} onClick={() => router.replace(href({ offset: String(offset + limit) }), { scroll: false })}>{t("Next", "Volgende")}</button></nav>}
      {data.note != null && <p className="analytics-notice">{String(data.note)}</p>}{data.limitations != null && <p className="analytics-notice">{String(data.limitations)}</p>}
      {data.freshness && <section className="analytics-panel"><h2>{t("Sources & freshness", "Bronnen & actualiteit")}</h2><ul>{Object.entries(data.freshness).map(([key, value]) => <li key={key}>{label(key)} · {value.status} · {value.stale ? t("Stale", "Verouderd") : t("Current", "Actueel")} · {value.last_success_at ?? t("Never synchronized", "Nooit gesynchroniseerd")}</li>)}</ul></section>}
    </div>}</ApiState>}
    {failure && <p role="alert">{failure}</p>}<p className="analytics-footnote">{t("N/A means unavailable or an undefined ratio. CSV exports the API’s listing performance report (up to 1,000 rows); PDF prints the currently loaded view and page.", "N/A betekent niet beschikbaar of een ongedefinieerde verhouding. CSV exporteert het advertentieprestatierapport (maximaal 1.000 rijen); PDF drukt de geladen weergave en pagina af.")}</p>
  </div>;
}

type Answer = { ai_status: string; answer: { answer: string; insufficient_data: boolean; findings: { statement: string; evidence_refs: string[] }[]; suggestions: string[] } | null; evidence: Record<string, Report> };
const evidenceViews: Record<string, string> = { analytics_summary: "summary", get_sales_funnel: "funnel", get_listing_performance: "yachts", get_channel_attribution: "roi", get_search_opportunities: "search", get_data_quality_issues: "data-quality" };
function Analyst({ query, href, locale }: { query: string; href: (change: Record<string, string | null>) => string; locale: string }) {
  const [question, setQuestion] = useState(""), [answer, setAnswer] = useState<Answer>(), [busy, setBusy] = useState(false), [failure, setFailure] = useState<unknown>();
  const request = useRef<AbortController | null>(null), lock = useRef(false);
  useEffect(() => () => request.current?.abort(), []);
  const nl = locale === "nl";
  async function ask(event: FormEvent) {
    event.preventDefault(); if (lock.current) return;
    const redacted = question.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted]").replace(/https?:\/\/\S+/gi, "[redacted]").replace(/\+?\d[\d ()-]{7,}\d/g, "[redacted]");
    lock.current = true; setBusy(true); setFailure(undefined); setAnswer(undefined);
    const controller = new AbortController(); request.current = controller;
    try { const result = await api<Answer>("/admin/analytics/ask?" + query, { method: "POST", body: { question: redacted }, signal: controller.signal }); if (!controller.signal.aborted) setAnswer(result.data); }
    catch (error) { if (!controller.signal.aborted) setFailure(error); } finally { lock.current = false; if (!controller.signal.aborted) setBusy(false); }
  }
  return <section className="analytics-panel analytics-analyst"><h2>{nl ? "Vraag de AI-analist" : "Ask the AI analyst"}</h2><p>{nl ? "Stel een vraag over de gefilterde rapporten. De analist kan geen gegevens wijzigen. Deel geen namen, contactgegevens of vertrouwelijke dossiers." : "Ask about the filtered reports. The analyst cannot change records. Keep names, contact details and confidential case information out of your question."}</p><form onSubmit={ask}><label>{nl ? "Je vraag" : "Your question"}<textarea value={question} onChange={event => setQuestion(event.target.value)} required minLength={5} maxLength={500} rows={4} placeholder={nl ? "Waar verliezen we potentiële kopers?" : "Where are we losing prospective buyers?"} /></label><button type="submit" disabled={busy || question.trim().length < 5}>{busy ? (nl ? "Analyseren…" : "Analyzing…") : (nl ? "Rapporten analyseren" : "Analyze reports")}</button></form>{busy && <p role="status">{nl ? "De gefilterde rapporten worden gecontroleerd…" : "Checking the filtered report evidence…"}</p>}{failure != null && <ApiState error={failure} />}{answer && <div aria-live="polite"><p>{answer.ai_status}</p>{answer.answer ? <><h3>{answer.answer.insufficient_data ? (nl ? "Onvoldoende gegevens" : "Insufficient data") : (nl ? "Analyse" : "Analysis")}</h3><p>{answer.answer.answer}</p>{answer.answer.findings.map((finding, index) => <div key={index}><p>{finding.statement}</p><div className="analytics-actions">{finding.evidence_refs.filter(ref => evidenceViews[ref]).map(ref => <Link key={ref} href={href({ view: evidenceViews[ref] })}>{label(ref)} · {answer.evidence[ref]?.period?.from} – {answer.evidence[ref]?.period?.to}</Link>)}</div></div>)}<h3>{nl ? "Suggesties" : "Suggestions"}</h3><ul>{answer.answer.suggestions.map((item, index) => <li key={index}>{item}</li>)}</ul></> : <p>{nl ? "Er is geen gevalideerd AI-antwoord beschikbaar. De rapporten blijven beschikbaar." : "No validated AI answer is available. You can still inspect the reports."}</p>}</div>}</section>;
}
