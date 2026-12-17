"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useState, type FormEvent, type ReactNode } from "react";
import { ApiError, mutation } from "../api-client";
import { AdminEmpty, AdminModule, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { DataValue, datetime, Feedback, Metrics, OfficeLanguage, tr, useOfficeAction, useOfficeLocale, type Locale } from "./ai-office";
import { OfficeRunRecovery } from "./office-run-recovery";
import { ReleaseReview } from "./release-review";
import { useSession } from "./session-workspace";
import { aiTaskName, IncidentList, ScenarioFacts, IntegrationList, OpsOverview, QualitySummary, resultNames, say } from "./ops-readable";

type Row = Record<string, unknown>;
type Receiver = { counts: Row; receipts: Row[] };
type Registry = { task_code: string; executable: boolean; enabled: boolean; proposed_model: string | null; route: Row | null };
type Model = { model_id: string; proposed: boolean; latest_eval: Row | null };
type Route = Row & { version: number; primary_model?: string; proposed_model: string | null; definition: { prompt_version: string } | null };
type Budget = { version: number; limit_usd_minor: number; spent_usd_minor: number; reserved_usd_minor: number; alert_pct: number; action: string };
const groups = {
  overview: ["Overview", "Overzicht"], integrations: ["Integrations", "Integraties"], incidents: ["Incidents", "Incidenten"],
  queues: ["Queues", "Wachtrijen"], webhooks: ["Webhook deliveries", "Webhookleveringen"], quality: ["Quality Center", "Kwaliteitscentrum"],
} as const;
export type OpsView = keyof typeof groups;
const label = (value: string) => value.replaceAll("_", " ");
const providerName = { mollie: "Mollie", moneybird: "Moneybird" } as const;
/** Readable NL/EN/DE names for the operations metrics the API returns as keys. */
const metricNames: Record<string, [string, string, string]> = {
  pending: ["Pending", "In wachtrij", "Ausstehend"],
  by_queue: ["By queue", "Per wachtrij", "Pro Warteschlange"],
  oldest_age_seconds: ["Oldest job (seconds)", "Oudste taak (seconden)", "Ältester Auftrag (Sekunden)"],
  failed_last_24h: ["Failed in the last 24 hours", "Mislukt in de laatste 24 uur", "Fehlgeschlagen in den letzten 24 Stunden"],
  outbox: ["Outbox", "Uitgaande berichten", "Postausgang"],
  health: ["Health", "Gezondheid", "Zustand"],
  incidents: ["Incidents", "Incidenten", "Vorfälle"],
  queues: ["Queues", "Wachtrijen", "Warteschlangen"],
  webhooks: ["Webhooks", "Webhooks", "Webhooks"],
  quality: ["Quality", "Kwaliteit", "Qualität"],
  cases: ["Cases", "Casussen", "Fälle"],
  latest_evaluations: ["Latest evaluations", "Laatste evaluaties", "Neueste Auswertungen"],
  scenarios: ["Scenarios", "Scenario's", "Szenarien"],
  proposals: ["Proposals", "Voorstellen", "Vorschläge"],
};
const metricLabel = (key: string, locale: Locale) => { const names = metricNames[key]; return names ? names[locale === "nl" ? 1 : locale === "de" ? 2 : 0] : label(key); };
const currency = (value: unknown, locale: Locale) => typeof value === "number"
  ? new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(value / 100) : "—";

export function OfficeAdmin({ locale: initialLocale, view }: { locale: Locale; view: "router" | OpsView }) {
  const [locale, setLocale] = useOfficeLocale(initialLocale);
  const { account, platformAdmin, revision } = useSession();
  const t = tr(locale);
  const router = view === "router";
  return <AdminModule title={router ? t("Model Router", "Modelrouter") : t("Operations & Quality", "Beheer en kwaliteit")}
    description={router ? t("Manage AI routes, daily limits and recorded usage.", "Beheer AI-routes, daglimieten en vastgelegd gebruik.") : ""}>
    {router && <OfficeLanguage locale={locale} onChange={setLocale} />}
    {platformAdmin && account.capabilities.includes("integrations.manage")
      ? <div className="office-area" key={revision}>{router ? <RouterPanel locale={locale} /> : <>
        {/* Sub-navigation comes from the Administration Center (one tab row only — client V6 §1). */}
        {view === "quality" ? <QualityPanel locale={locale} /> : <OpsPanel view={view} locale={locale} />}
      </>}</div>
      : <p role="alert">{t("This area requires Super Admin access.", "Dit onderdeel vereist Super Admin-toegang.")}</p>}
  </AdminModule>;
}

function Table({ rows, fields, title, locale, actions }: {
  rows: Row[]; fields: [string, string][]; title: string; locale: Locale; actions?: (row: Row) => ReactNode;
}) {
  const t = tr(locale);
  if (!rows.length) return <AdminEmpty>{t("No records returned.", "Geen records ontvangen.")}</AdminEmpty>;
  return <div className="workspace-table" role="region" tabIndex={0} aria-label={title}>
    <table className="admin-table"><thead><tr>{fields.map(([key, name]) => <th key={key} scope="col">{name}</th>)}
      {actions && <th scope="col">{t("Actions", "Acties")}</th>}</tr></thead>
      <tbody>{rows.map((row, index) => <tr key={String(row.id ?? index)}>{fields.map(([key]) => <td key={key}>{
        key === "status" && typeof row[key] === "string" ? <AdminStatus value={row[key]} />
          : key.endsWith("_at") && typeof row[key] === "string" ? datetime(row[key], locale)
            : key === "accuracy" && typeof row[key] === "number" ? new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(row[key])
              : key === "cost_usd_minor" ? currency(row[key], locale) : <DataValue value={row[key]} />
      }</td>)}{actions && <td>{actions(row)}</td>}</tr>)}</tbody>
    </table>
  </div>;
}

function RecordMetrics({ data, locale }: { data: Row; locale: Locale }) {
  return <Metrics entries={Object.entries(data).map(([key, value]) => [metricLabel(key, locale), <DataValue value={value} />])} />;
}

/** Per-incident recovery actions: take over, retry the real recovery path (probes re-run, failed events requeued), resolve with evidence. */
function IncidentActions({ row, locale, busy, perform, run }: { row: Row; locale: Locale; busy: boolean; perform: (path: string, note: string) => void; run: (fn: () => Promise<unknown>, note: string) => void }) {
  const t = tr(locale);
  const [evidence, setEvidence] = useState("");
  const path = "/admin/ops/incidents/" + encodeURIComponent(String(row.id));
  const retry = () => run(async () => {
    const result = await mutation<{ requeued: number; recovered: boolean; verification: string; events: { sent: number; pending: number; failed: number } | null; checks: { provider: string; capability: string; status: string }[] }>(path + "/retry", "POST", {});
    const r = result.data;
    const n = String(r.requeued), checks = (r.checks ?? []).map(check => check.provider + "/" + check.capability + ": " + check.status).join(", ");
    const outcomes: Record<string, [string, string, string, string]> = {
      events_processed: ["Retry finished: this incident's events were processed (" + n + " requeued). You can now resolve with evidence.", "Opnieuw proberen klaar: de gebeurtenissen van dit incident zijn verwerkt (" + n + " opnieuw in de wachtrij). U kunt nu oplossen met bewijs.", "Wiederholung beendet: die Ereignisse dieses Vorfalls wurden verarbeitet (" + n + " neu eingereiht). Sie können jetzt mit Nachweis lösen.", "Nouvel essai terminé : les événements de cet incident ont été traités (" + n + " remis en file). Vous pouvez résoudre avec preuve."],
      events_pending: ["Retry finished but " + (r.events?.pending ?? 0) + " requeued event(s) of this incident are still pending. Check again later before resolving.", "Opnieuw proberen klaar, maar " + (r.events?.pending ?? 0) + " gebeurtenis(sen) van dit incident staan nog in de wachtrij. Controleer later opnieuw voordat u oplost.", "Wiederholung beendet, aber " + (r.events?.pending ?? 0) + " Ereignis(se) dieses Vorfalls stehen noch aus. Vor dem Lösen später erneut prüfen.", "Nouvel essai terminé mais " + (r.events?.pending ?? 0) + " événement(s) de cet incident sont encore en attente. Vérifiez plus tard avant de résoudre."],
      events_failed: ["Retry finished but events of this incident still fail. Fix the cause, then retry again.", "Opnieuw proberen klaar, maar gebeurtenissen van dit incident mislukken nog. Los de oorzaak op en probeer opnieuw.", "Wiederholung beendet, aber Ereignisse dieses Vorfalls schlagen weiter fehl. Ursache beheben und erneut versuchen.", "Nouvel essai terminé mais des événements de cet incident échouent encore. Corrigez la cause puis réessayez."],
      receipts_processed: ["Retry finished: no webhook deliveries are waiting any more. You can now resolve with evidence.", "Opnieuw proberen klaar: er wachten geen webhookleveringen meer. U kunt nu oplossen met bewijs.", "Wiederholung beendet: keine Webhook-Zustellungen warten mehr. Sie können jetzt mit Nachweis lösen.", "Nouvel essai terminé : plus aucune livraison webhook en attente. Vous pouvez résoudre avec preuve."],
      receipts_pending: ["Retry finished but webhook deliveries are still waiting for a retry. Replay them under Webhook deliveries.", "Opnieuw proberen klaar, maar webhookleveringen wachten nog op een nieuwe poging. Speel ze opnieuw af onder Webhookleveringen.", "Wiederholung beendet, aber Webhook-Zustellungen warten noch. Unter Webhook-Zustellungen erneut abspielen.", "Nouvel essai terminé mais des livraisons webhook attendent encore. Rejouez-les sous Livraisons webhook."],
      health_ok: ["Retry finished: the checks for this incident are healthy (" + checks + "). You can now resolve with evidence.", "Opnieuw proberen klaar: de controles voor dit incident zijn gezond (" + checks + "). U kunt nu oplossen met bewijs.", "Wiederholung beendet: die Prüfungen für diesen Vorfall sind gesund (" + checks + "). Sie können jetzt mit Nachweis lösen.", "Nouvel essai terminé : les contrôles de cet incident sont sains (" + checks + "). Vous pouvez résoudre avec preuve."],
      health_failing: ["Retry finished but the checks for this incident are not healthy (" + checks + "). Fix the cause, then retry again.", "Opnieuw proberen klaar, maar de controles voor dit incident zijn niet gezond (" + checks + "). Los de oorzaak op en probeer opnieuw.", "Wiederholung beendet, aber die Prüfungen für diesen Vorfall sind nicht gesund (" + checks + "). Ursache beheben und erneut versuchen.", "Nouvel essai terminé mais les contrôles de cet incident ne sont pas sains (" + checks + "). Corrigez la cause puis réessayez."],
      not_verifiable: ["Retry finished: this incident has no automatic check. Verify the cause yourself before resolving.", "Opnieuw proberen klaar: voor dit incident bestaat geen automatische controle. Controleer de oorzaak zelf voordat u oplost.", "Wiederholung beendet: für diesen Vorfall gibt es keine automatische Prüfung. Ursache selbst prüfen, bevor Sie lösen.", "Nouvel essai terminé : cet incident n’a pas de contrôle automatique. Vérifiez la cause vous-même avant de résoudre."],
    };
    const text = outcomes[r.verification] ?? outcomes.not_verifiable;
    return t(text[0], text[1], text[2], text[3]);
  }, t("Retry started.", "Opnieuw proberen gestart.", "Wiederholung gestartet.", "Nouvel essai lancé."));
  return <div className="office-toolbar">
    {row.status === "open" && <button type="button" disabled={busy} onClick={() => perform("incidents/" + encodeURIComponent(String(row.id)) + "/acknowledge", t("Incident acknowledged.", "Incident bevestigd.", "Vorfall bestätigt.", "Incident pris en charge."))}>{t("Acknowledge", "In behandeling nemen", "In Bearbeitung nehmen", "Prendre en charge")}</button>}
    {row.status !== "resolved" && <button type="button" disabled={busy} onClick={retry}>{t("Retry recovery check", "Herstel opnieuw proberen", "Wiederherstellung erneut versuchen", "Relancer la récupération")}</button>}
    {row.status !== "resolved" && <>
      <label>{t("Recovery evidence", "Herstelbewijs", "Nachweis der Wiederherstellung", "Preuve de récupération")}<input value={evidence} maxLength={300} onChange={event => setEvidence(event.target.value)} placeholder={t("e.g. retry succeeded, request ID", "bv. retry geslaagd, verzoek-ID", "z. B. Wiederholung erfolgreich, Anfrage-ID", "p. ex. essai réussi, ID de requête")} /></label>
      <button type="button" disabled={busy || evidence.trim().length < 5} onClick={() => run(() => mutation(path + "/resolve", "POST", { note: evidence.trim() }), t("Incident resolved and recorded in the audit trail.", "Incident opgelost en vastgelegd in het auditspoor.", "Vorfall gelöst und im Auditprotokoll erfasst.", "Incident résolu et consigné dans la piste d’audit."))}>{t("Mark resolved", "Markeren als opgelost", "Als gelöst markieren", "Marquer comme résolu")}</button></>}
  </div>;
}

function OpsPanel({ view, locale }: { view: Exclude<OpsView, "quality">; locale: Locale }) {
  const incidentPage = useResourcePage("ops/incidents"), query = useSearchParams();
  // Worklist links still use ?incident=<id>; both forms open the full-page incident record.
  const incidentId = view === "incidents" ? incidentPage.id ?? query.get("incident") ?? undefined : undefined;
  if (incidentId) return <IncidentRecord key={incidentId} id={incidentId} back={incidentPage.href()} locale={locale} />;
  return <OpsList view={view} locale={locale} incidentHref={id => incidentPage.href(id)} />;
}

/** Full-page incident record: recovery checks, evidence and resolution happen here, not inside the list. */
function IncidentRecord({ id, back, locale }: { id: string; back: string; locale: Locale }) {
  const t = tr(locale);
  const state = useApi<Row>("/admin/ops/incidents/" + encodeURIComponent(id));
  const action = useOfficeAction();
  const [message, setMessage] = useState("");
  const row = state.result?.data;
  const missing = state.error instanceof ApiError && state.error.status === 404;
  const run = (fn: () => Promise<unknown>, note: string) => { setMessage(""); let out: unknown; void action.perform(async () => { out = await fn(); }, () => { setMessage(typeof out === "string" ? out : note); state.reload(); }); };
  const perform = (path: string, note: string) => run(() => mutation("/admin/ops/" + path, "POST", {}), note);
  return <ResourcePage title={t("Incident", "Incident", "Vorfall", "Incident") + " " + id.slice(-8)} back={back}>
    {missing ? <AdminEmpty>{t("This incident does not exist in this environment.", "Dit incident bestaat niet in deze omgeving.", "Dieser Vorfall existiert in dieser Umgebung nicht.", "Cet incident n’existe pas dans cet environnement.")}</AdminEmpty>
      : <ApiState error={state.error} retry={state.reload}>{row && <section className="workspace-panel">
        {message && <p role="status">{message}</p>}
        <Feedback fault={action.fault} locale={locale} reload={state.reload} />
        <IncidentList rows={[row]} locale={locale} actions={record => <IncidentActions row={record} locale={locale} busy={action.busy} perform={perform} run={run} />} />
      </section>}</ApiState>}
  </ResourcePage>;
}

function OpsList({ view, locale, incidentHref }: { view: Exclude<OpsView, "quality">; locale: Locale; incidentHref: (id: string) => string }) {
  const t = tr(locale);
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const state = useApi<Row | Row[] | Receiver>("/admin/ops/" + view + (status ? "?status=" + status : ""));
  const action = useOfficeAction();
  const title = t(groups[view][0], groups[view][1]);
  const perform = (path: string, note: string) => {
    setMessage("");
    void action.perform(() => mutation("/admin/ops/" + path, "POST", {}), () => { setMessage(note); state.reload(); });
  };
  /** One read-only call to the provider (W3b), so an unused Mollie/Moneybird connection is no longer only "unknown". */
  const probe = (provider: "mollie" | "moneybird") => {
    setMessage("");
    let summary = "";
    void action.perform(async () => {
      const result = await mutation<{ checks: { connection_ref: string; status: string; error_code: string | null; probed: boolean }[] }>("/admin/ops/provider-probes", "POST", { provider });
      summary = result.data.checks.map(check => (check.connection_ref || providerName[provider]) + ": " + (check.probed ? check.status + (check.error_code ? " (" + check.error_code + ")" : "") : t("not configured", "niet ingesteld", "nicht eingerichtet", "non configuré"))).join(", ");
    }, () => { setMessage(t(providerName[provider] + " tested: ", providerName[provider] + " getest: ", providerName[provider] + " getestet: ", providerName[provider] + " testé : ") + summary); state.reload(); });
  };
  const data = state.result?.data;
  const id = (row: Row) => encodeURIComponent(String(row.id));
  const fields: Record<string, [string, string][]> = {
    integrations: [["provider", t("Provider", "Aanbieder")], ["connection_ref", t("Connection", "Verbinding")], ["capability", t("Capability", "Functie")],
      ["status", t("Status", "Status")], ["stale", t("Stale", "Verouderd")], ["latency_ms", t("Latency (ms)", "Vertraging (ms)")], ["checked_at", t("Checked", "Gecontroleerd")],
      ["last_success_at", t("Last success", "Laatste succes")], ["last_error_at", t("Last error", "Laatste fout")], ["error_code", t("Error code", "Foutcode")]],
    incidents: [["id", "ID"], ["source", t("Source", "Bron")], ["severity", t("Severity", "Ernst")], ["status", t("Status", "Status")],
      ["occurrences", t("Occurrences", "Aantal")], ["owner_id", t("Owner", "Eigenaar")], ["last_seen_at", t("Last seen", "Laatst gezien")]],
    webhooks: [["id", "ID"], ["provider", t("Provider", "Aanbieder")], ["event_type", t("Event", "Gebeurtenis")], ["status", t("Status", "Status")],
      ["attempts", t("Attempts", "Pogingen")], ["updated_at", t("Updated", "Bijgewerkt")]],
  };
  return <section className="workspace-panel">
    <h2>{title}</h2>
    <div className="office-toolbar">
      {view === "integrations" && <button type="button" disabled={action.busy || !data}
        onClick={() => perform("health-checks", t("Health checks updated.", "Gezondheidscontroles bijgewerkt."))}>{t("Check now", "Nu controleren")}</button>}
      {view === "integrations" && (["mollie", "moneybird"] as const).map(provider => <button key={provider} type="button" disabled={action.busy || !data} onClick={() => probe(provider)}>
        {t("Test " + providerName[provider] + " connection", "Verbinding met " + providerName[provider] + " testen", "Verbindung zu " + providerName[provider] + " testen", "Tester la connexion " + providerName[provider])}</button>)}
      {(view === "webhooks" || view === "incidents") && <label>{t("Status", "Status")}<Select value={status} onChange={event => setStatus(event.target.value)}>
        <option value="">{view === "incidents" ? t("Active incidents", "Actieve incidenten") : t("Delivery issues", "Leveringsproblemen")}</option>
        {(view === "incidents" ? ["open", "acknowledged", "resolved"] : ["received", "processing", "processed", "retry", "rejected", "dead_letter"]).map(value =>
          <option key={value} value={value}>{view === "incidents" ? say(locale, ({ open: ["Open", "Open", "Offen", "Ouverts"], acknowledged: ["In behandeling", "Being handled", "In Bearbeitung", "En cours"], resolved: ["Opgelost", "Resolved", "Gelöst", "Résolus"] } as Record<string, [string, string, string, string]>)[value]) : label(value)}</option>)}
      </Select></label>}
      <button type="button" onClick={state.reload}>{t("Refresh", "Vernieuwen")}</button>
    </div>
    {message && <p role="status">{message}</p>}
    <Feedback fault={action.fault} locale={locale} reload={state.reload} />
    <ApiState error={state.error} retry={state.reload}>{data && (
      view === "webhooks" ? <Table rows={(data as Receiver).receipts} fields={fields.webhooks} title={title} locale={locale}
        actions={row => ["dead_letter", "retry"].includes(String(row.status)) && <button type="button" disabled={action.busy}
          onClick={() => perform("webhook-receipts/" + id(row) + "/replay", t("Replay accepted by the server.", "Opnieuw afspelen geaccepteerd door de server."))}>{t("Replay receipt", "Ontvangst opnieuw afspelen")}</button>}
      /> : view === "incidents" && Array.isArray(data) ? <IncidentList rows={data} locale={locale} actions={row => <Link className="ns-button" href={incidentHref(String(row.id))}>{row.status === "resolved" ? t("Open incident", "Incident openen", "Vorfall öffnen", "Ouvrir l’incident") : t("Open incident to recover", "Incident openen voor herstel", "Vorfall zur Wiederherstellung öffnen", "Ouvrir l’incident pour le rétablir")}</Link>} />
      : view === "integrations" && Array.isArray(data) ? <IntegrationList rows={data} locale={locale} />
      : Array.isArray(data) ? <Table rows={data} fields={fields[view]} title={title} locale={locale} />
      : view === "overview" ? <OpsOverview data={data as Row} locale={locale} />
      : <RecordMetrics data={data as Row} locale={locale} />
    )}</ApiState>
  </section>;
}

function RouterPanel({ locale }: { locale: Locale }) {
  const t = tr(locale);
  const registry = useApi<Registry[]>("/admin/ai/task-registry");
  const models = useApi<Model[]>("/admin/ai/models");
  const taskPage=useResourcePage("ai/routes"),budgetPage=useResourcePage("ai/budgets");
  const task=taskPage.id??"";
  const setTask=(value:string)=>taskPage.open(value||undefined);
  const [scope, setScope] = useState("");
  const [recoveryId, setRecoveryId] = useState<string>();
  const [from, setFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [to, setTo] = useState("");
  const params = new URLSearchParams();
  if (task) params.set("task_code", task);
  if (from) params.set("from", from);
  if (from && to && from <= to) params.set("to", to);
  const usage = useApi<Row[]>(params.size ? "/admin/ai/usage?" + params : null);
  const recovery = usage.result?.data.find(run => run.id === recoveryId);
  const selected = registry.result?.data.find(entry => entry.task_code === task);
  if(taskPage.id)return <ResourcePage title={aiTaskName(locale, taskPage.id)} back={taskPage.href().replace(/\/routes(?=\?|$)/,"")} edit={!taskPage.editing?taskPage.href(taskPage.id,true):undefined}><ApiState error={registry.error??models.error} retry={()=>{registry.reload();models.reload();}}>{registry.result&&models.result&&(selected?<TaskRoute entry={selected} models={models.result.data} locale={locale} readOnly={!taskPage.editing} onSave={()=>{registry.reload();taskPage.saved(taskPage.id!);}}/>:<p role="alert">{t("Task not found.","Taak niet gevonden.")}</p>)}</ApiState></ResourcePage>;
  if(budgetPage.id)return <ResourcePage title={t("Daily budget (UTC)","Dagbudget (UTC)")} back={taskPage.href().replace(/\/routes(?=\?|$)/,"")} edit={!budgetPage.editing?budgetPage.href(budgetPage.id,true):undefined}><BudgetPanel task={budgetPage.id==="deployment"?"":budgetPage.id} locale={locale} readOnly={!budgetPage.editing} saved={()=>budgetPage.saved(budgetPage.id!)}/></ResourcePage>;
  return <>
    <section className="workspace-panel">
      <h2>{t("Task routing", "Taakroutering")}</h2>
      <ApiState error={registry.error} retry={registry.reload}>{registry.result && <div className="office-fields">
        <label>{t("AI task", "AI-taak")}<Select value={task} onChange={event => setTask(event.target.value)}>
          <option value="">{t("Choose a task", "Kies een taak")}</option>
          {registry.result.data.map(item => <option key={item.task_code} value={item.task_code}>{aiTaskName(locale, item.task_code)}</option>)}
        </Select></label>
        {selected && <p>{selected.enabled ? t("Enabled", "Ingeschakeld") : t("Disabled", "Uitgeschakeld")} · {selected.executable ? t("Executable", "Uitvoerbaar") : t("Registry only", "Alleen geregistreerd")}</p>}
      </div>}</ApiState>
      {task && <ApiState error={models.error} retry={models.reload}>{models.result && selected &&
        <TaskRoute key={task} entry={selected} models={models.result.data} locale={locale} onSave={registry.reload} />}</ApiState>}
    </section>
    <section className="workspace-panel">
      <h2>{t("Daily budget (UTC)", "Dagbudget (UTC)")}</h2>
      <label className="office-fields">{t("Scope", "Bereik")}<Select value={scope} onChange={event => setScope(event.target.value)}>
        <option value="">{t("Deployment", "Omgeving")}</option>
        {registry.result?.data.map(item => <option key={item.task_code} value={item.task_code}>{aiTaskName(locale, item.task_code)}</option>)}
      </Select></label>
      <Link className="ns-button" href={budgetPage.href(scope||"deployment")}>{t("View budget","Budget bekijken")}</Link>
    </section>
    <section className="workspace-panel">
      <h2>{t("Recorded AI runs", "Vastgelegde AI-runs")}</h2>
      <FilterPanel><div className="office-toolbar"><label>{t("From (UTC)", "Vanaf (UTC)")}<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label>{t("Through (UTC)", "Tot en met (UTC)")}<input type="date" min={from} value={to} onChange={event => setTo(event.target.value)} /></label></div></FilterPanel>
      {params.size > 0 && <ApiState error={usage.error} retry={usage.reload}>{usage.result && <Table rows={usage.result.data} title={t("Recent runs", "Recente runs")} locale={locale}
        fields={[["task_code", t("Task", "Taak")], ["model_id", t("Model", "Model")], ["prompt_version", "Prompt"], ["status", "Status"],
          ["input_tokens", "Input"], ["output_tokens", "Output"], ["cached_tokens", "Cache"], ["cost_usd_minor", t("Recorded cost", "Vastgelegde kosten")], ["duration_ms", "ms"]]}
        actions={row => ["uncertain", "not_accepted", "charged_no_output"].includes(String(row.status)) && <button type="button" aria-expanded={row.id === recoveryId}
          onClick={() => setRecoveryId(row.id === recoveryId ? undefined : String(row.id))}>{t("Review recovery", "Herstel beoordelen")}</button>} />}</ApiState>}
      {recovery && <section className="office-detail office-run-review" aria-label={t("Run recovery", "Runherstel")}>
        <h3>{t("Run recovery", "Runherstel")}: {aiTaskName(locale, String(recovery.task_code))}</h3>
        <OfficeRunRecovery key={String(recovery.id) + String(recovery.status) + String(recovery.attempts)} run={recovery} locale={locale} reload={usage.reload} />
      </section>}
    </section>
  </>;
}

const routeNumbers: [string, string, string, number, number][] = [
  ["max_output_tokens", "Output tokens", "Uitvoertokens", 256, 16000], ["max_input_bytes", "Input bytes", "Invoerbytes", 4096, 16777216],
  ["timeout_seconds", "Timeout (s)", "Time-out (s)", 1, 25], ["reserve_usd_minor", "Reserve (US cents)", "Reservering (USD-cent)", 1, 10000],
  ["input_usd_minor_per_million", "Input rate per million (US cents)", "Invoertarief per miljoen (USD-cent)", 0, 10000000],
  ["output_usd_minor_per_million", "Output rate per million (US cents)", "Uitvoertarief per miljoen (USD-cent)", 0, 10000000],
  ["retries", "Retries", "Nieuwe pogingen", 0, 2],
];

function TaskRoute({ entry, models, locale, onSave, readOnly=false }: { entry: Registry; models: Model[]; locale: Locale; onSave: () => void; readOnly?:boolean }) {
  const t = tr(locale);
  const path = "/admin/ai/tasks/" + encodeURIComponent(entry.task_code);
  const state = useApi<Route>(path);
  const action = useOfficeAction();
  const [message, setMessage] = useState("");
  const route = state.result?.data;
  const [dirty,setDirty]=useState(false);useUnsavedChanges(dirty);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!route) return;
    const fields = new FormData(event.currentTarget);
    setMessage("");
    void action.perform(() => mutation(path, "PATCH", {
      primary_model: fields.get("primary_model"), fallback_model: fields.get("fallback_model") || null,
      prompt_version: fields.get("prompt_version"), enabled: fields.has("enabled"),
      effort: fields.get("effort") || null, review_threshold: Number(fields.get("review_threshold")),
      ...Object.fromEntries(routeNumbers.map(([name]) => [name, Number(fields.get(name))])),
    }, route.version), () => { setDirty(false);setMessage(t("Route saved.", "Route opgeslagen.")); state.reload(); onSave(); });
  };
  return <>
    <ApiState error={state.error} retry={state.reload}>{route && <form key={route.version} className="office-fields" onChange={()=>setDirty(true)} onSubmit={submit}><fieldset disabled={readOnly||action.busy}>
      <div className="office-columns">
        <label>{t("Primary model", "Primair model")}<Select name="primary_model" required defaultValue={route.primary_model ?? route.proposed_model ?? ""}>
          <option value="">{t("Choose a model", "Kies een model")}</option>{models.map(model => <option key={model.model_id}>{model.model_id}</option>)}
        </Select></label>
        <label>{t("Fallback model", "Reservemodel")}<Select name="fallback_model" defaultValue={String(route.fallback_model ?? "")}>
          <option value="">{t("None", "Geen")}</option>{models.map(model => <option key={model.model_id}>{model.model_id}</option>)}
        </Select></label>
        <label>{t("Prompt version", "Promptversie")}<input name="prompt_version" required maxLength={64} defaultValue={String(route.prompt_version ?? route.definition?.prompt_version ?? "")} /></label>
        <label>{t("Reasoning effort", "Redeneerniveau")}<Select name="effort" defaultValue={String(route.effort ?? "")}>
          <option value="">{t("Provider default", "Standaard van aanbieder")}</option>{["minimal", "low", "medium", "high"].map(value => <option key={value}>{value}</option>)}
        </Select></label>
        {routeNumbers.map(([key, en, nl, min, max]) => <label key={key}>{t(en, nl)}
          <input name={key} type="number" required min={min} max={max} defaultValue={String(route[key] ?? (key === "retries" ? 0 : ""))} />
        </label>)}
        <label>{t("Review threshold (0–1)", "Beoordelingsdrempel (0–1)")}
          <input name="review_threshold" type="number" required min={0} max={1} step="any" defaultValue={String(route.review_threshold ?? 0.8)} />
        </label>
      </div>
      <label className="office-check"><input name="enabled" type="checkbox" disabled={!entry.executable} defaultChecked={entry.executable && Boolean(route.enabled)} />{t("Enable this route", "Deze route inschakelen")}</label>
      <p>{t("Proposed models require provider access and evaluation. Saving approves this route for the deployment.", "Voorgestelde modellen vereisen toegang en evaluatie. Opslaan keurt deze route goed voor de omgeving.")}</p>
      {!readOnly&&<button disabled={action.busy}>{t("Save route", "Route opslaan")}</button>}</fieldset>
    </form>}</ApiState>
    {message && <p role="status">{message}</p>}
    <Feedback fault={action.fault} locale={locale} reload={state.reload} />
  </>;
}

function BudgetPanel({ task, locale, readOnly=false, saved }: { task: string; locale: Locale; readOnly?:boolean; saved?:()=>void }) {
  const t = tr(locale);
  const path = "/admin/ai/budgets";
  const state = useApi<Budget>(path + (task ? "?task_scope=" + encodeURIComponent(task) : ""));
  const action = useOfficeAction();
  const [message, setMessage] = useState("");
  const budget = state.result?.data;
  const [dirty,setDirty]=useState(false);useUnsavedChanges(dirty);
  const missing = state.error instanceof ApiError && state.error.status === 404;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setMessage("");
    void action.perform(() => mutation(path, "PATCH", {
      ...(task ? { task_scope: task } : {}), limit_usd_minor: Number(data.get("limit")),
      alert_pct: Number(data.get("alert")), action: data.get("action"),
    }, budget?.version ?? 0), () => { setDirty(false);saved?.();setMessage(t("Budget saved.", "Budget opgeslagen.")); state.reload(); });
  };
  return <>
    <ApiState error={missing ? undefined : state.error} retry={state.reload}>{(budget || missing) && <>
      {missing ? <p>{t("No budget exists for today in this scope.", "Er is vandaag geen budget voor dit bereik.")}</p> : <Metrics entries={[
        [t("Recorded spend", "Vastgelegde uitgaven"), currency(budget?.spent_usd_minor, locale)],
        [t("Reserved", "Gereserveerd"), currency(budget?.reserved_usd_minor, locale)],
      ]} />}
      <form key={budget?.version ?? 0} className="office-fields" onChange={()=>setDirty(true)} onSubmit={submit}><fieldset disabled={readOnly||action.busy}>
        <label>{t("Limit (US cents)", "Limiet (USD-cent)")}<input name="limit" type="number" required min={0} max={100000000} defaultValue={budget?.limit_usd_minor} /></label>
        <label>{t("Alert at (%)", "Melding bij (%)")}<input name="alert" type="number" required min={1} max={100} defaultValue={budget?.alert_pct ?? 80} /></label>
        <label>{t("When limit is reached", "Als de limiet is bereikt")}<Select name="action" defaultValue={budget?.action ?? "pause"}>
          <option value="pause">{t("Pause", "Pauzeren")}</option><option value="throttle">{t("Throttle", "Vertragen")}</option>
        </Select></label>
        {!readOnly&&<button disabled={action.busy}>{t("Save budget", "Budget opslaan")}</button>}</fieldset>
      </form>
    </>}</ApiState>
    {message && <p role="status">{message}</p>}
    <Feedback fault={action.fault} locale={locale} reload={state.reload} />
  </>;
}

function QualityPanel({ locale }: { locale: Locale }) {
  const t = tr(locale);
  const route=useResourcePage("ops/quality"),query=useSearchParams();
  const view=route.id==="scenarios"?"scenarios":query.get("quality_view")??"summary";
  const setView=(value:string)=>{if(value==="scenarios")route.open("scenarios");else route.open(undefined,false,{quality_view:value});};
  return <section className="workspace-panel">
    <h2>{t("Quality Center", "Kwaliteitscentrum")}</h2>
    <div className="office-toolbar" role="group" aria-label={t("Quality records", "Kwaliteitsgegevens")}>
      {([["summary", "Summary", "Overzicht"], ["release", "Release review", "Releasebeoordeling"], ["findings", "Findings", "Bevindingen"], ["runs", "Test runs", "Testruns"], ["operations", "API audit", "API-audit"], ["evaluations", "Evaluations", "Evaluaties"], ["cases", "Labeled cases", "Gelabelde voorbeelden"], ["scenarios", "QA scenarios", "QA-scenario’s"]] as const)
        .map(([key, en, nl]) => <button data-leave-form key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>{t(en, nl)}</button>)}
    </div>
    {view === "release" ? <ReleaseReview locale={locale} /> : <QualityRecords key={view} view={view} locale={locale} />}
  </section>;
}

function QualityRecords({ view, locale }: { view: string; locale: Locale }) {
  const t = tr(locale);
  const route=useResourcePage("ops/quality/scenarios");
  const [evaluationSelection,setEvaluationSelection]=useState<Row>();
  const [dirty,setDirty]=useState(false);
  useUnsavedChanges(dirty);
  const setSelected=(value:Row|undefined)=>{if(view==="scenarios")route.open(value?String(value.id):undefined);else setEvaluationSelection(value);};
  const [filter, setFilter] = useState("");
  const [message, setMessage] = useState("");
  const paths: Record<string, string> = { summary: "/admin/ops/quality", evaluations: "/admin/ai/evaluations", cases: "/admin/ai/quality-cases", scenarios: "/admin/qa/scenarios", findings: "/admin/qa/findings", runs: "/admin/qa/test-runs", operations: "/admin/qa/api-operations" };
  const state = useApi<Row | Row[]>(paths[view] + (filter ? "?status=" + filter : ""));
  const selected=view==="scenarios"&&Array.isArray(state.result?.data)?state.result.data.find(row=>String(row.id)===route.id):evaluationSelection;
  const action = useOfficeAction();
  const registry = useApi<Registry[]>(view === "evaluations" ? "/admin/ai/task-registry" : null);
  const models = useApi<Model[]>(view === "evaluations" ? "/admin/ai/models" : null);
  const evaluation = useApi<Row>(view === "evaluations" && selected ? "/admin/ai/evaluations/" + encodeURIComponent(String(selected.id)) : null);
  const fields: Record<string, [string, string][]> = {
    findings: [["task_ref", t("Task", "Taak")], ["title", t("Finding", "Bevinding")], ["severity", t("Severity", "Ernst")], ["status", "Status"], ["deployment_key", t("Brand", "Merk")], ["role", t("Role", "Rol")], ["build_sha", "Build"], ["owner", t("Owner", "Eigenaar")], ["evidence_ref", t("Evidence", "Bewijs")], ["retest_status", t("Retest", "Hertest")]],
    runs: [["suite", "Suite"], ["status", "Status"], ["deployment_key", t("Brand", "Merk")], ["build_sha", "Build"], ["tool", "Tool"], ["environment", t("Environment", "Omgeving")], ["tests", "Tests"], ["failures", t("Failures", "Fouten")], ["skipped", t("Skipped", "Overgeslagen")], ["report_ref", t("Report", "Rapport")]],
    operations: [["operation_key", t("Operation", "Operatie")], ["module", "Module"], ["permission", t("Permission", "Recht")], ["documented", t("Documented", "Gedocumenteerd")], ["status", t("Audit status", "Auditstatus")], ["test_status", t("Test status", "Teststatus")], ["problems_json", t("Evidence gaps", "Bewijstekorten")], ["last_build_sha", "Build"]],
    evaluations: [["task_code", t("Task", "Taak")], ["model_id", "Model"], ["status", "Status"], ["case_count", t("Cases", "Voorbeelden")],
      ["accuracy", t("Accuracy", "Nauwkeurigheid")], ["regression", t("Regression", "Regressie")], ["cost_usd_minor", t("Recorded cost", "Vastgelegde kosten")]],
    cases: [["task_code", t("Task", "Taak")], ["title", t("Title", "Titel")], ["source", t("Source", "Bron")], ["expected_json", t("Expected result", "Verwachte uitkomst")]],
    scenarios: [["code", t("Code", "Code")], ["title", t("Title", "Titel")], ["portal_group", t("Portal", "Portaal")], ["status", "Status"],
      ["owner", t("Owner", "Eigenaar")], ["build_ref", "Build"], ["evidence_ref", t("Evidence", "Bewijs")], ["last_run_at", t("Last execution", "Laatste uitvoering", "Letzte Ausführung", "Dernière exécution")]],
  };
  const data = state.result?.data;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage("");
    void action.perform(() => view === "evaluations"
      ? mutation("/admin/ai/tasks/" + encodeURIComponent(String(form.get("task"))) + "/evaluate", "POST", {
        ...(form.get("model") ? { model_id: form.get("model") } : {}),
      }) : mutation(paths.scenarios + "/" + encodeURIComponent(String(selected?.id)), "PATCH", {
        status: form.get("status"), owner: form.get("owner") || null, build_ref: form.get("build_ref") || null, evidence_ref: form.get("evidence_ref") || null,
      }, Number(selected?.version)), () => {
      setDirty(false);
      if(view==="scenarios"&&route.id)route.saved(route.id);else setSelected(undefined);
      setMessage(view === "evaluations" ? t("Evaluation queued.", "Evaluatie ingepland.") : t("Scenario result recorded.", "Scenarioresultaat vastgelegd."));
      state.reload();
    });
  };
  if (view === "summary") return <QualityOverview locale={locale} />;
  if(view==="scenarios"&&route.id)return <ResourcePage title={String(selected?.title??t("QA scenario","QA-scenario"))} back={route.href()} edit={!route.editing?route.href(route.id,true):undefined}><ApiState error={state.error} retry={state.reload}>{state.result&&(selected?<section className="workspace-panel"><ScenarioFacts row={selected} locale={locale}/>{route.editing&&<form className="office-fields" onChange={()=>setDirty(true)} onSubmit={submit}><label>{t("Result","Resultaat")}<Select name="status" defaultValue={String(selected.status)}>{["NOT_RUN","PASS","FAIL","BLOCKED"].map(value=><option key={value} value={value}>{say(locale,resultNames[value])}</option>)}</Select></label><label>{t("Owner","Eigenaar")}<input name="owner" maxLength={64} defaultValue={String(selected.owner??"")}/></label><label>{t("Build reference","Buildverwijzing")}<input name="build_ref" maxLength={64} defaultValue={String(selected.build_ref??"")}/></label><label>{t("Evidence reference","Bewijsverwijzing")}<input name="evidence_ref" maxLength={255} defaultValue={String(selected.evidence_ref??"")}/></label><button disabled={action.busy}>{t("Save result","Resultaat opslaan")}</button></form>}<Feedback fault={action.fault} locale={locale} reload={state.reload}/>{message&&<p role="status">{message}</p>}</section>:<p role="alert">{t("Scenario not found.","Scenario niet gevonden.")}</p>)}</ApiState></ResourcePage>;
  return <>
    {view === "evaluations" && <ApiState error={registry.error ?? models.error} retry={() => { registry.reload(); models.reload(); }}>
      {registry.result && models.result && <form className="office-toolbar" onSubmit={submit}>
        <label>{t("Task", "Taak")}<Select name="task" required><option value="">{t("Choose a task", "Kies een taak")}</option>
          {registry.result.data.filter(entry => entry.enabled && entry.executable).map(entry => <option key={entry.task_code}>{entry.task_code}</option>)}</Select></label>
        <label>{t("Model", "Model")}<Select name="model"><option value="">{t("Approved primary model", "Goedgekeurd primair model")}</option>
          {models.result.data.map(model => <option key={model.model_id}>{model.model_id}</option>)}</Select></label>
        <button disabled={action.busy}>{t("Queue evaluation", "Evaluatie inplannen")}</button>
      </form>}
    </ApiState>}
    {view === "scenarios" && <FilterPanel><div className="office-toolbar"><label>{t("Result", "Resultaat")}<Select value={filter} onChange={event => { setFilter(event.target.value); setSelected(undefined); }}>
      <option value="">{t("All", "Alles")}</option>{["NOT_RUN", "PASS", "FAIL", "BLOCKED"].map(value => <option key={value} value={value}>{say(locale, resultNames[value])}</option>)}
    </Select></label></div></FilterPanel>}
    {message && <p role="status">{message}</p>}
    <Feedback fault={action.fault} locale={locale} reload={() => { setSelected(undefined); state.reload(); }} />
    {selected && view === "scenarios" && <form key={String(selected.id)} className="office-fields" onSubmit={submit}>
      <h3>{t("Record result", "Resultaat vastleggen")}: {String(selected.code)}</h3>
      <label>{t("Result", "Resultaat")}<Select name="status" defaultValue={String(selected.status)}>{["NOT_RUN", "PASS", "FAIL", "BLOCKED"].map(value => <option key={value} value={value}>{say(locale, resultNames[value])}</option>)}</Select></label>
      <label>{t("Owner", "Eigenaar")}<input name="owner" maxLength={64} defaultValue={String(selected.owner ?? "")} /></label>
      <label>{t("Build reference", "Buildverwijzing")}<input name="build_ref" maxLength={64} defaultValue={String(selected.build_ref ?? "")} /></label>
      <label>{t("Evidence reference", "Bewijsverwijzing")}<input name="evidence_ref" maxLength={255} defaultValue={String(selected.evidence_ref ?? "")} /></label>
      <button disabled={action.busy}>{t("Save result", "Resultaat opslaan")}</button>
    </form>}
    {selected && view === "evaluations" && <ApiState error={evaluation.error} retry={evaluation.reload}>
      {evaluation.result && <RecordMetrics data={evaluation.result.data} locale={locale} />}</ApiState>}
    <ApiState error={state.error} retry={state.reload}>{data && (Array.isArray(data) ? <Table rows={data} fields={fields[view]} locale={locale}
      title={t("Quality records", "Kwaliteitsgegevens")} actions={["evaluations", "scenarios"].includes(view) ? row =>
        <button type="button" aria-pressed={selected?.id === row.id} onClick={() => setSelected(selected?.id === row.id ? undefined : row)}>{t("Select", "Selecteren")}</button> : undefined}
      /> : <RecordMetrics data={data} locale={locale} />)}</ApiState>
  </>;
}

function QualityOverview({ locale }: { locale: Locale }) {
  const scenarios = useApi<Row[]>("/admin/qa/scenarios");
  const runs = useApi<Row[]>("/admin/qa/test-runs");
  const route = useResourcePage("ops/quality");
  return <ApiState error={scenarios.error ?? runs.error} retry={() => { scenarios.reload(); runs.reload(); }}>
    {scenarios.result && runs.result && <QualitySummary scenarios={scenarios.result.data} runs={runs.result.data} locale={locale} open={() => route.open("scenarios")} />}
  </ApiState>;
}
