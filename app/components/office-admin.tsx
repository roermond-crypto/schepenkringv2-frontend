"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { ApiError, mutation } from "../api-client";
import { AdminEmpty, AdminModule, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { DataValue, datetime, Feedback, Metrics, tr, useOfficeAction, type Locale } from "./ai-office";
import { useSession } from "./session-workspace";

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
const currency = (value: unknown, locale: Locale) => typeof value === "number"
  ? new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(value / 100) : "—";

export function OfficeAdmin({ locale, view }: { locale: Locale; view: "router" | OpsView }) {
  const { account, platformAdmin, revision } = useSession();
  const t = tr(locale);
  const router = view === "router";
  return <AdminModule title={router ? t("Model Router", "Modelrouter") : t("Operations & Quality", "Beheer en kwaliteit")}
    description={router ? t("Manage AI routes, daily limits and recorded usage.", "Beheer AI-routes, daglimieten en vastgelegd gebruik.")
      : t("Check live system records and review quality evidence.", "Bekijk systeemgegevens en kwaliteitsbewijs.")}>
    {platformAdmin && account.capabilities.includes("integrations.manage")
      ? <div className="office-area" key={revision}>{router ? <RouterPanel locale={locale} /> : <>
        <nav className="office-toolbar office-nav" aria-label={t("Operations sections", "Beheeronderdelen")}>
          {Object.entries(groups).map(([key, title]) => <Link key={key} aria-current={view === key ? "page" : undefined}
            href={"/" + locale + "/dashboard/admin/ops" + (key === "overview" ? "" : "/" + key)}>{t(title[0], title[1])}</Link>)}
        </nav>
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

function RecordMetrics({ data }: { data: Row }) {
  return <Metrics entries={Object.entries(data).map(([key, value]) => [label(key), <DataValue value={value} />])} />;
}

function OpsPanel({ view, locale }: { view: Exclude<OpsView, "quality">; locale: Locale }) {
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
      {(view === "webhooks" || view === "incidents") && <label>{t("Status", "Status")}<select value={status} onChange={event => setStatus(event.target.value)}>
        <option value="">{view === "incidents" ? t("Active incidents", "Actieve incidenten") : t("Delivery issues", "Leveringsproblemen")}</option>
        {(view === "incidents" ? ["open", "acknowledged", "resolved"] : ["received", "processing", "processed", "retry", "rejected", "dead_letter"]).map(value =>
          <option key={value} value={value}>{label(value)}</option>)}
      </select></label>}
      <button type="button" onClick={state.reload}>{t("Refresh", "Vernieuwen")}</button>
    </div>
    {message && <p role="status">{message}</p>}
    <Feedback fault={action.fault} locale={locale} reload={state.reload} />
    <ApiState error={state.error} retry={state.reload}>{data && (
      view === "webhooks" ? <Table rows={(data as Receiver).receipts} fields={fields.webhooks} title={title} locale={locale}
        actions={row => ["dead_letter", "retry"].includes(String(row.status)) && <button type="button" disabled={action.busy}
          onClick={() => perform("webhook-receipts/" + id(row) + "/replay", t("Replay accepted by the server.", "Opnieuw afspelen geaccepteerd door de server."))}>{t("Replay receipt", "Ontvangst opnieuw afspelen")}</button>}
      /> : Array.isArray(data) ? <Table rows={data.map(row => view === "integrations" && row.stale ? { ...row, status: "stale" } : row)}
        fields={fields[view]} title={title} locale={locale} actions={view === "incidents" ? row => <div className="office-toolbar">
          {row.status === "open" && <button type="button" disabled={action.busy} onClick={() => perform("incidents/" + id(row) + "/acknowledge", t("Incident acknowledged.", "Incident bevestigd."))}>{t("Acknowledge", "Bevestigen")}</button>}
          {row.status !== "resolved" && <button type="button" disabled={action.busy} onClick={() => perform("incidents/" + id(row) + "/resolve", t("Incident marked resolved.", "Incident als opgelost gemarkeerd."))}>{t("Resolve", "Oplossen")}</button>}
        </div> : undefined}
      /> : <RecordMetrics data={data as Row} />
    )}</ApiState>
  </section>;
}

function RouterPanel({ locale }: { locale: Locale }) {
  const t = tr(locale);
  const registry = useApi<Registry[]>("/admin/ai/task-registry");
  const models = useApi<Model[]>("/admin/ai/models");
  const [task, setTask] = useState("");
  const [scope, setScope] = useState("");
  const [from, setFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [to, setTo] = useState("");
  const params = new URLSearchParams();
  if (task) params.set("task_code", task);
  if (from) params.set("from", from);
  if (from && to && from <= to) params.set("to", to);
  const usage = useApi<Row[]>(params.size ? "/admin/ai/usage?" + params : null);
  const selected = registry.result?.data.find(entry => entry.task_code === task);
  return <>
    <section className="workspace-panel">
      <h2>{t("Task routing", "Taakroutering")}</h2>
      <ApiState error={registry.error} retry={registry.reload}>{registry.result && <div className="office-fields">
        <label>{t("AI task", "AI-taak")}<select value={task} onChange={event => setTask(event.target.value)}>
          <option value="">{t("Choose a task", "Kies een taak")}</option>
          {registry.result.data.map(item => <option key={item.task_code} value={item.task_code}>{item.task_code}</option>)}
        </select></label>
        {selected && <p>{selected.enabled ? t("Enabled", "Ingeschakeld") : t("Disabled", "Uitgeschakeld")} · {selected.executable ? t("Executable", "Uitvoerbaar") : t("Registry only", "Alleen geregistreerd")}</p>}
      </div>}</ApiState>
      {task && <ApiState error={models.error} retry={models.reload}>{models.result && selected &&
        <TaskRoute key={task} entry={selected} models={models.result.data} locale={locale} onSave={registry.reload} />}</ApiState>}
    </section>
    <section className="workspace-panel">
      <h2>{t("Daily budget (UTC)", "Dagbudget (UTC)")}</h2>
      <label className="office-fields">{t("Scope", "Bereik")}<select value={scope} onChange={event => setScope(event.target.value)}>
        <option value="">{t("Deployment", "Omgeving")}</option>
        {registry.result?.data.map(item => <option key={item.task_code} value={item.task_code}>{item.task_code}</option>)}
      </select></label>
      <BudgetPanel key={scope} task={scope} locale={locale} />
    </section>
    <section className="workspace-panel">
      <h2>{t("Recorded AI runs", "Vastgelegde AI-runs")}</h2>
      <div className="office-toolbar"><label>{t("From (UTC)", "Vanaf (UTC)")}<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label>{t("Through (UTC)", "Tot en met (UTC)")}<input type="date" min={from} value={to} onChange={event => setTo(event.target.value)} /></label></div>
      {params.size > 0 && <ApiState error={usage.error} retry={usage.reload}>{usage.result && <Table rows={usage.result.data} title={t("Recent runs", "Recente runs")} locale={locale}
        fields={[["task_code", t("Task", "Taak")], ["model_id", t("Model", "Model")], ["prompt_version", "Prompt"], ["status", "Status"],
          ["input_tokens", "Input"], ["output_tokens", "Output"], ["cached_tokens", "Cache"], ["cost_usd_minor", t("Recorded cost", "Vastgelegde kosten")], ["duration_ms", "ms"]]} />}</ApiState>}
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

function TaskRoute({ entry, models, locale, onSave }: { entry: Registry; models: Model[]; locale: Locale; onSave: () => void }) {
  const t = tr(locale);
  const path = "/admin/ai/tasks/" + encodeURIComponent(entry.task_code);
  const state = useApi<Route>(path);
  const action = useOfficeAction();
  const [message, setMessage] = useState("");
  const route = state.result?.data;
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
    }, route.version), () => { setMessage(t("Route saved.", "Route opgeslagen.")); state.reload(); onSave(); });
  };
  return <>
    <ApiState error={state.error} retry={state.reload}>{route && <form key={route.version} className="office-fields" onSubmit={submit}>
      <div className="office-columns">
        <label>{t("Primary model", "Primair model")}<select name="primary_model" required defaultValue={route.primary_model ?? route.proposed_model ?? ""}>
          <option value="">{t("Choose a model", "Kies een model")}</option>{models.map(model => <option key={model.model_id}>{model.model_id}</option>)}
        </select></label>
        <label>{t("Fallback model", "Reservemodel")}<select name="fallback_model" defaultValue={String(route.fallback_model ?? "")}>
          <option value="">{t("None", "Geen")}</option>{models.map(model => <option key={model.model_id}>{model.model_id}</option>)}
        </select></label>
        <label>{t("Prompt version", "Promptversie")}<input name="prompt_version" required maxLength={64} defaultValue={String(route.prompt_version ?? route.definition?.prompt_version ?? "")} /></label>
        <label>{t("Reasoning effort", "Redeneerniveau")}<select name="effort" defaultValue={String(route.effort ?? "")}>
          <option value="">{t("Provider default", "Standaard van aanbieder")}</option>{["minimal", "low", "medium", "high"].map(value => <option key={value}>{value}</option>)}
        </select></label>
        {routeNumbers.map(([key, en, nl, min, max]) => <label key={key}>{t(en, nl)}
          <input name={key} type="number" required min={min} max={max} defaultValue={String(route[key] ?? (key === "retries" ? 0 : ""))} />
        </label>)}
        <label>{t("Review threshold (0–1)", "Beoordelingsdrempel (0–1)")}
          <input name="review_threshold" type="number" required min={0} max={1} step="any" defaultValue={String(route.review_threshold ?? 0.8)} />
        </label>
      </div>
      <label className="office-check"><input name="enabled" type="checkbox" disabled={!entry.executable} defaultChecked={entry.executable && Boolean(route.enabled)} />{t("Enable this route", "Deze route inschakelen")}</label>
      <p>{t("Proposed models require provider access and evaluation. Saving approves this route for the deployment.", "Voorgestelde modellen vereisen toegang en evaluatie. Opslaan keurt deze route goed voor de omgeving.")}</p>
      <button disabled={action.busy}>{t("Save route", "Route opslaan")}</button>
    </form>}</ApiState>
    {message && <p role="status">{message}</p>}
    <Feedback fault={action.fault} locale={locale} reload={state.reload} />
  </>;
}

function BudgetPanel({ task, locale }: { task: string; locale: Locale }) {
  const t = tr(locale);
  const path = "/admin/ai/budgets";
  const state = useApi<Budget>(path + (task ? "?task_scope=" + encodeURIComponent(task) : ""));
  const action = useOfficeAction();
  const [message, setMessage] = useState("");
  const budget = state.result?.data;
  const missing = state.error instanceof ApiError && state.error.status === 404;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setMessage("");
    void action.perform(() => mutation(path, "PATCH", {
      ...(task ? { task_scope: task } : {}), limit_usd_minor: Number(data.get("limit")),
      alert_pct: Number(data.get("alert")), action: data.get("action"),
    }, budget?.version ?? 0), () => { setMessage(t("Budget saved.", "Budget opgeslagen.")); state.reload(); });
  };
  return <>
    <ApiState error={missing ? undefined : state.error} retry={state.reload}>{(budget || missing) && <>
      {missing ? <p>{t("No budget exists for today in this scope.", "Er is vandaag geen budget voor dit bereik.")}</p> : <Metrics entries={[
        [t("Recorded spend", "Vastgelegde uitgaven"), currency(budget?.spent_usd_minor, locale)],
        [t("Reserved", "Gereserveerd"), currency(budget?.reserved_usd_minor, locale)],
      ]} />}
      <form key={budget?.version ?? 0} className="office-fields" onSubmit={submit}>
        <label>{t("Limit (US cents)", "Limiet (USD-cent)")}<input name="limit" type="number" required min={0} max={100000000} defaultValue={budget?.limit_usd_minor} /></label>
        <label>{t("Alert at (%)", "Melding bij (%)")}<input name="alert" type="number" required min={1} max={100} defaultValue={budget?.alert_pct ?? 80} /></label>
        <label>{t("When limit is reached", "Als de limiet is bereikt")}<select name="action" defaultValue={budget?.action ?? "pause"}>
          <option value="pause">{t("Pause", "Pauzeren")}</option><option value="throttle">{t("Throttle", "Vertragen")}</option>
        </select></label>
        <button disabled={action.busy}>{t("Save budget", "Budget opslaan")}</button>
      </form>
    </>}</ApiState>
    {message && <p role="status">{message}</p>}
    <Feedback fault={action.fault} locale={locale} reload={state.reload} />
  </>;
}

function QualityPanel({ locale }: { locale: Locale }) {
  const t = tr(locale);
  const [view, setView] = useState("summary");
  return <section className="workspace-panel">
    <h2>{t("Quality Center", "Kwaliteitscentrum")}</h2>
    <div className="office-toolbar" role="group" aria-label={t("Quality records", "Kwaliteitsgegevens")}>
      {([["summary", "Summary", "Overzicht"], ["evaluations", "Evaluations", "Evaluaties"], ["cases", "Labeled cases", "Gelabelde voorbeelden"], ["scenarios", "QA scenarios", "QA-scenario’s"]] as const)
        .map(([key, en, nl]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>{t(en, nl)}</button>)}
    </div>
    <QualityRecords key={view} view={view} locale={locale} />
  </section>;
}

function QualityRecords({ view, locale }: { view: string; locale: Locale }) {
  const t = tr(locale);
  const [selected, setSelected] = useState<Row>();
  const [filter, setFilter] = useState("");
  const [message, setMessage] = useState("");
  const paths: Record<string, string> = { summary: "/admin/ops/quality", evaluations: "/admin/ai/evaluations", cases: "/admin/ai/quality-cases", scenarios: "/admin/qa/scenarios" };
  const state = useApi<Row | Row[]>(paths[view] + (filter ? "?status=" + filter : ""));
  const action = useOfficeAction();
  const registry = useApi<Registry[]>(view === "evaluations" ? "/admin/ai/task-registry" : null);
  const models = useApi<Model[]>(view === "evaluations" ? "/admin/ai/models" : null);
  const evaluation = useApi<Row>(view === "evaluations" && selected ? "/admin/ai/evaluations/" + encodeURIComponent(String(selected.id)) : null);
  const fields: Record<string, [string, string][]> = {
    evaluations: [["task_code", t("Task", "Taak")], ["model_id", "Model"], ["status", "Status"], ["case_count", t("Cases", "Voorbeelden")],
      ["accuracy", t("Accuracy", "Nauwkeurigheid")], ["regression", t("Regression", "Regressie")], ["cost_usd_minor", t("Recorded cost", "Vastgelegde kosten")]],
    cases: [["task_code", t("Task", "Taak")], ["title", t("Title", "Titel")], ["source", t("Source", "Bron")], ["expected_json", t("Expected result", "Verwachte uitkomst")]],
    scenarios: [["code", t("Code", "Code")], ["title", t("Title", "Titel")], ["portal_group", t("Portal", "Portaal")], ["status", "Status"],
      ["owner", t("Owner", "Eigenaar")], ["build_ref", "Build"], ["evidence_ref", t("Evidence", "Bewijs")]],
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
      setSelected(undefined);
      setMessage(view === "evaluations" ? t("Evaluation queued.", "Evaluatie ingepland.") : t("Scenario result recorded.", "Scenarioresultaat vastgelegd."));
      state.reload();
    });
  };
  return <>
    {view === "evaluations" && <ApiState error={registry.error ?? models.error} retry={() => { registry.reload(); models.reload(); }}>
      {registry.result && models.result && <form className="office-toolbar" onSubmit={submit}>
        <label>{t("Task", "Taak")}<select name="task" required><option value="">{t("Choose a task", "Kies een taak")}</option>
          {registry.result.data.filter(entry => entry.enabled && entry.executable).map(entry => <option key={entry.task_code}>{entry.task_code}</option>)}</select></label>
        <label>{t("Model", "Model")}<select name="model"><option value="">{t("Approved primary model", "Goedgekeurd primair model")}</option>
          {models.result.data.map(model => <option key={model.model_id}>{model.model_id}</option>)}</select></label>
        <button disabled={action.busy}>{t("Queue evaluation", "Evaluatie inplannen")}</button>
      </form>}
    </ApiState>}
    {view === "scenarios" && <div className="office-toolbar"><label>{t("Result", "Resultaat")}<select value={filter} onChange={event => { setFilter(event.target.value); setSelected(undefined); }}>
      <option value="">{t("All", "Alles")}</option>{["NOT_RUN", "PASS", "FAIL", "BLOCKED"].map(value => <option key={value}>{value}</option>)}
    </select></label></div>}
    {message && <p role="status">{message}</p>}
    <Feedback fault={action.fault} locale={locale} reload={() => { setSelected(undefined); state.reload(); }} />
    {selected && view === "scenarios" && <form key={String(selected.id)} className="office-fields" onSubmit={submit}>
      <h3>{t("Record result", "Resultaat vastleggen")}: {String(selected.code)}</h3>
      <label>{t("Result", "Resultaat")}<select name="status" defaultValue={String(selected.status)}>{["NOT_RUN", "PASS", "FAIL", "BLOCKED"].map(value => <option key={value}>{value}</option>)}</select></label>
      <label>{t("Owner", "Eigenaar")}<input name="owner" maxLength={64} defaultValue={String(selected.owner ?? "")} /></label>
      <label>{t("Build reference", "Buildverwijzing")}<input name="build_ref" maxLength={64} defaultValue={String(selected.build_ref ?? "")} /></label>
      <label>{t("Evidence reference", "Bewijsverwijzing")}<input name="evidence_ref" maxLength={255} defaultValue={String(selected.evidence_ref ?? "")} /></label>
      <button disabled={action.busy}>{t("Save result", "Resultaat opslaan")}</button>
    </form>}
    {selected && view === "evaluations" && <ApiState error={evaluation.error} retry={evaluation.reload}>
      {evaluation.result && <RecordMetrics data={evaluation.result.data} />}</ApiState>}
    <ApiState error={state.error} retry={state.reload}>{data && (Array.isArray(data) ? <Table rows={data} fields={fields[view]} locale={locale}
      title={t("Quality records", "Kwaliteitsgegevens")} actions={["evaluations", "scenarios"].includes(view) ? row =>
        <button type="button" aria-pressed={selected?.id === row.id} onClick={() => setSelected(selected?.id === row.id ? undefined : row)}>{t("Select", "Selecteren")}</button> : undefined}
      /> : <RecordMetrics data={data} />)}</ApiState>
  </>;
}
