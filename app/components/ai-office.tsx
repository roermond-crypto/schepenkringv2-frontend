"use client";

import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, mutation } from "../api-client";
import { AdminEmpty, AdminModule, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { OfficeIntakeReview } from "./office-intake-review";
import { OfficeReplyReview } from "./office-reply-review";
import { OfficeEvidence } from "./office-evidence";
import { officeGerman } from "./office-translations";
import { useSession } from "./session-workspace";
import "./office.css";

export type { Locale } from "../i18n";
import type { Locale } from "../i18n";
export const tr = (locale: Locale) => (en: string, nl: string) => locale === "nl" ? nl : locale === "de" ? officeGerman[en] ?? en : en;
export const datetime = (value: string | null | undefined, locale: Locale) => value
  ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Amsterdam" }).format(new Date(value))
  : "—";

type Item = {
  id: string; kind: string; title: string; entity: { type: string; id: string };
  priority: string; due_at: string | null; evidence_count: number; confidence?: number | null;
  ai_run_id: string | null; approval_required: boolean; state_version: number;
  status: "open" | "snoozed"; assignee_id: number | null; snoozed_until: string | null;
};
type Brief = { date: string; narrative: string | null; summary: { total: number; due_today: number; overdue: number; tomorrow_visits: number; unassigned: number } };
type Proposal = {
  id: string; source_version: string; suggestion: Record<string, unknown>;
  evidence: { type: string; id: string; at?: string | null }[]; review_status: string; version: number; expires_at: string | null;
  evidence_sources?: { type: string; id: string; at?: string | null; url: string | null }[];
};
type Run = { model_id: string; status: string; attempts: number; input_tokens: number; output_tokens: number; cached_tokens: number; prompt_version: string; schema_version: string; cost_usd_minor: number | null; error_code: string | null };

export function Metrics({ entries }: { entries: [string, ReactNode][] }) {
  return <dl className="office-metrics">{entries.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? "—"}</dd></div>)}</dl>;
}

export function DataValue({ value }: { value: unknown }) {
  if (value == null) return <>—</>;
  return typeof value === "object" ? <pre className="office-json">{JSON.stringify(value, null, 2)}</pre> : <>{String(value)}</>;
}

export function Feedback({ fault, locale, reload }: { fault: unknown; locale: Locale; reload?: () => void }) {
  if (!fault) return null;
  return <div><ApiState error={fault} />{reload && fault instanceof ApiError && fault.status === 409 &&
    <button type="button" onClick={reload}>{tr(locale)("Reload latest version", "Laatste versie herladen")}</button>}</div>;
}

export function useOfficeAction() {
  const [fault, setFault] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const perform = async (action: () => Promise<unknown>, done: () => void) => {
    setBusy(true); setFault(undefined);
    try { await action(); done(); } catch (error) { setFault(error); }
    finally { setBusy(false); }
  };
  return { perform, busy, fault, clearFault: () => setFault(undefined) };
}

export function OfficeLanguage({ locale, onChange }: { locale: Locale; onChange: (locale: Locale) => void }) {
  return <label className="office-language">{tr(locale)("Office language", "Kantoortaal")}<select value={locale} onChange={event => onChange(event.target.value as Locale)}>
    <option value="nl">Nederlands</option><option value="en">English</option><option value="de">Deutsch</option>
  </select></label>;
}

export function useOfficeLocale(initialLocale: Locale) {
  const [locale, setLocale] = useState(initialLocale);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("office-locale");
      if (saved === "nl" || saved === "en" || saved === "de") setLocale(saved);
    } catch { /* Language selection also works without browser storage. */ }
  }, []);
  const changeLocale = (value: Locale) => {
    setLocale(value);
    try { sessionStorage.setItem("office-locale", value); } catch { /* Optional preference storage. */ }
  };
  return [locale, changeLocale] as const;
}

export function AiOffice({ locale: initialLocale }: { locale: Locale }) {
  const [locale, setLocale] = useOfficeLocale(initialLocale);
  const { account, platformAdmin, revision } = useSession();
  const t = tr(locale);
  return <AdminModule title={t("AI Office", "AI-kantoor")} description={t("Review the work your office needs to do.", "Bekijk het werk dat uw kantoor moet doen.")}>
    <OfficeLanguage locale={locale} onChange={setLocale} />
    {platformAdmin || account.capabilities.includes("office.view") ? <Worklist key={revision} locale={locale} />
      : <p role="alert">{t("Your current role cannot access the AI Office.", "Uw huidige rol heeft geen toegang tot het AI-kantoor.")}</p>}
  </AdminModule>;
}

const kinds: Record<string, [string, string]> = {
  seller_draft_review: ["Seller draft", "Verkopersconcept"], same_vessel_candidate: ["Possible duplicate vessel", "Mogelijk hetzelfde jacht"],
  unmatched_inquiry: ["Unmatched inquiry", "Ongekoppelde aanvraag"], pending_reply_draft: ["Reply draft", "Conceptantwoord"],
  overdue_callback: ["Callback", "Terugbelactie"], viewing_needs_slot: ["Viewing request", "Bezichtigingsaanvraag"],
  tomorrow_visit: ["Visit tomorrow", "Bezoek morgen"], kyc_blocker: ["KYC review", "KYC-beoordeling"],
  contract_approval: ["Contract approval", "Contractgoedkeuring"], unsigned_contract: ["Unsigned contract", "Ongetekend contract"],
  contract_issue: ["Contract issue", "Contractprobleem"], unpaid_invoice: ["Unpaid invoice", "Onbetaalde factuur"],
  ai_proposal_review: ["AI proposal", "AI-voorstel"], failed_webhook: ["Failed webhook", "Mislukte webhook"],
  stuck_queue: ["Queue delay", "Wachtrijvertraging"], incident: ["Incident", "Incident"],
};

function Worklist({ locale }: { locale: Locale }) {
  const { account, platformAdmin } = useSession();
  const canAct = platformAdmin || account.capabilities.includes("office.act");
  const bulk = useOfficeAction();
  const [checked, setChecked] = useState<Record<string, number>>({});
  const t = tr(locale);
  const [status, setStatus] = useState("open");
  const [mine, setMine] = useState(false);
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const route=useResourcePage("office/actions"),selected=route.id;
  const setSelected=(value:string|undefined)=>route.open(value);
  const [dirty,setDirty]=useState(false);useUnsavedChanges(dirty);
  const brief = useApi<Brief>("/office/brief");
  const params = new URLSearchParams({ status:selected?"all":status });
  if (mine) params.set("assignee", "me");
  if (kind) params.set("type", kind);
  const list = useApi<Item[]>(!selected && search ? "/office/search?" + new URLSearchParams({ q: search }) : "/office/actions?" + params);
  const summary = brief.result?.data;
  const refresh = () => { setDirty(false);setSelected(undefined); setChecked({}); bulk.clearFault(); list.reload(); brief.reload(); };
  const visible = list.result?.data ?? [];
  const selection = visible.filter(item => Object.hasOwn(checked, item.id));
  const bulkUpdate = (changes: object) => void bulk.perform(() => mutation("/office/actions/bulk", "POST", {
    items: selection.map(item => ({ id: item.id, expected_version: checked[item.id] })), changes,
  }), refresh);
  const selectedItem=visible.find(item=>item.id===selected);
  if(selected)return <div className="office-area"><ResourcePage title={selectedItem?.title??t("Work item","Werktaak")} back={route.href()} edit={canAct&&!route.editing?route.href(selected,true):undefined}><ApiState error={list.error} retry={list.reload}>{list.result&&(selectedItem?<section className="workspace-panel"><AdminStatus value={selectedItem.status}/><p>{selectedItem.entity.type} · {selectedItem.entity.id}</p><Metrics entries={[[t("Due (Amsterdam)","Deadline (Amsterdam)"),datetime(selectedItem.due_at,locale)],[t("Evidence","Bronnen"),selectedItem.evidence_count],[t("Assigned to","Toegewezen aan"),selectedItem.assignee_id??"—"]]}/><fieldset disabled={!route.editing||!canAct} onChangeCapture={event=>{if((event.target as HTMLElement).closest("form"))setDirty(true);}}><legend>{t("Work item actions","Taakacties")}</legend><ItemDetail item={selectedItem} locale={locale} refresh={refresh}/></fieldset></section>:<p role="alert">{t("This item is no longer in the current worklist.","Deze taak staat niet meer in de huidige werklijst.")}</p>)}</ApiState></ResourcePage></div>;
  return <div className="office-area">
    <section className="workspace-panel">
      <h2>{t("Morning brief", "Ochtendoverzicht")}</h2>
      <ApiState error={brief.error} retry={brief.reload}>{summary && <>
        <p><time dateTime={summary.date}>{summary.date}</time> · Europe/Amsterdam</p>
        <Metrics entries={[[t("Open", "Open"), summary.summary.total], [t("Due today", "Vandaag"), summary.summary.due_today],
          [t("Overdue", "Te laat"), summary.summary.overdue], [t("Visits tomorrow", "Bezoeken morgen"), summary.summary.tomorrow_visits],
          [t("Unassigned", "Niet toegewezen"), summary.summary.unassigned]]} />
        {summary.narrative && <details><summary>{t("Deployment-wide AI summary", "AI-overzicht van de omgeving")}</summary><p>{summary.narrative}</p></details>}
      </>}</ApiState>
    </section>
    <section className="workspace-panel" onChangeCapture={event => {
      if ((event.target as HTMLElement).closest(".office-filters")) setChecked({});
    }}>
      <h2>{t("Worklist", "Werklijst")}</h2>
      <FilterPanel locale={locale}><form className="office-toolbar office-filters" onSubmit={event => {
        event.preventDefault();
        const query = String(new FormData(event.currentTarget).get("q")).trim();
        if (query.length >= 2) { setSearch(query); setSelected(undefined); setChecked({}); }
      }}>
        <label>{t("Search open work", "Zoek open werk")}<input name="q" type="search" minLength={2} maxLength={100} required /></label>
        <button>{t("Search", "Zoeken")}</button>
        {search && <button type="reset" onClick={() => { setSearch(""); setSelected(undefined); setChecked({}); }}>{t("Clear search", "Zoekopdracht wissen")}</button>}
      </form>
      {!search && <div className="office-toolbar office-filters">
        <label>{t("Status", "Status")}<select value={status} onChange={event => { setStatus(event.target.value); setSelected(undefined); }}>
          <option value="open">{t("Open", "Open")}</option><option value="snoozed">{t("Snoozed", "Uitgesteld")}</option><option value="all">{t("All", "Alles")}</option>
        </select></label>
        <label>{t("Type", "Type")}<select value={kind} onChange={event => { setKind(event.target.value); setSelected(undefined); }}>
          <option value="">{t("All work", "Alle taken")}</option>
          {Object.entries(kinds).map(([key, name]) => <option key={key} value={key}>{t(...name)}</option>)}
        </select></label>
        <label className="office-check"><input type="checkbox" checked={mine} onChange={event => { setMine(event.target.checked); setSelected(undefined); }} />{t("Assigned to me", "Aan mij toegewezen")}</label>
      </div>}</FilterPanel>
      {canAct && <div className="office-toolbar">
        <span role="status">{t("Selected", "Geselecteerd")}: {selection.length} / 25</span>
        <button type="button" disabled={bulk.busy || !selection.length} onClick={() => bulkUpdate({ assignee_id: Number(account.id) })}>{t("Assign selected to me", "Selectie aan mij toewijzen")}</button>
        <button type="button" disabled={bulk.busy || !selection.length} onClick={() => bulkUpdate({ assignee_id: null })}>{t("Unassign selected", "Selectietoewijzing wissen")}</button>
        <button type="button" disabled={bulk.busy || !selection.length} onClick={() => bulkUpdate({ snoozed_until: new Date(Date.now() + 86400000).toISOString() })}>{t("Snooze selected 24 hours", "Selectie 24 uur uitstellen")}</button>
        <button type="button" disabled={bulk.busy || !selection.length} onClick={() => setChecked({})}>{t("Clear selection", "Selectie wissen")}</button>
      </div>}
      <Feedback fault={bulk.fault} locale={locale} reload={refresh} />
      <ApiState error={list.error} retry={refresh}>{list.result && (list.result.data.length ? <ul className="office-items">
        {list.result.data.map((item, index) => {
          const key = item.id + ":" + index;
          return <li key={key}>
            {canAct && <label className="office-check"><input type="checkbox" checked={Object.hasOwn(checked, item.id)} disabled={bulk.busy || (!Object.hasOwn(checked, item.id) && selection.length >= 25)}
              onChange={event => setChecked(current => { const next = { ...current }; if (event.target.checked) next[item.id] = item.state_version; else delete next[item.id]; return next; })} />{t("Select", "Selecteren")}: {item.title}</label>}
            <div className="office-toolbar"><AdminStatus value={item.priority} />{item.approval_required && <span>{t("Review required", "Beoordeling nodig")}</span>}</div>
            <h3>{locale !== "en" && kinds[item.kind] ? t(...kinds[item.kind]) : item.title}</h3><p>{item.entity.type} · {item.entity.id}</p>
            <Metrics entries={[[t("Due (Amsterdam)", "Deadline (Amsterdam)"), datetime(item.due_at, locale)],
              [t("Assigned to", "Toegewezen aan"), item.assignee_id ?? "—"], [t("Evidence", "Bronnen"), item.evidence_count],
              [t("AI confidence", "AI-zekerheid"), item.confidence == null ? "—" : new Intl.NumberFormat(locale, { style: "percent" }).format(item.confidence)]]} />
            <button type="button" onClick={() => setSelected(item.id)}>
              {t("View details", "Details bekijken")}</button>
          </li>;
        })}
      </ul> : <AdminEmpty>{t("No work items match these filters.", "Geen taken voldoen aan deze filters.")}</AdminEmpty>)}</ApiState>
    </section>
  </div>;
}

const workspaces: Record<string, string> = {
  unmatched_inquiry: "chat", pending_reply_draft: "chat", viewing_needs_slot: "admin/schedule", tomorrow_visit: "admin/schedule",
  kyc_blocker: "admin/forms/reviews", failed_webhook: "admin/ops/webhooks", stuck_queue: "admin/ops/queues", incident: "admin/ops/incidents",
};

function ItemDetail({ item, locale, refresh }: { item: Item; locale: Locale; refresh: () => void }) {
  const { account, platformAdmin, scopeQuery } = useSession();
  const t = tr(locale);
  const action = useOfficeAction();
  const update = (body: object) => void action.perform(() => mutation("/office/actions/" + encodeURIComponent(item.id), "PATCH", body, item.state_version), refresh);
  const proposal = item.kind === "ai_proposal_review" ? item.id.split(":")[1] : null;
  const workspace = workspaces[item.kind];
  const params = new URLSearchParams(scopeQuery);
  if (workspace === "chat") params.set("conversation", item.entity.id);
  return <div className="office-detail">
    {item.snoozed_until && <p>{t("Snoozed until", "Uitgesteld tot")} {datetime(item.snoozed_until, locale)}</p>}
    {workspace && <p><Link href={"/" + (locale === "de" ? "en" : locale) + "/dashboard/" + workspace + (params.size ? "?" + params : "")}>{t("Open source workspace", "Open bronwerkruimte")}</Link></p>}
    {item.kind === "seller_draft_review" && <OfficeIntakeReview id={item.entity.id} locale={locale} onReviewed={refresh} />}
    {item.kind === "pending_reply_draft" && <OfficeReplyReview id={item.entity.id} locale={locale} />}
    {!workspace && !proposal && item.kind !== "seller_draft_review" && <p>{t("Complete this item in its owning workflow.", "Rond deze taak af in de bijbehorende workflow.")}</p>}
    {proposal && <ProposalReview id={proposal} locale={locale} refresh={refresh} />}
    {item.ai_run_id && <RunDetails id={item.ai_run_id} locale={locale} />}
    {(platformAdmin || account.capabilities.includes("office.act")) && <div className="office-toolbar">
      {String(item.assignee_id) === String(account.id)
        ? <button type="button" disabled={action.busy} onClick={() => update({ assignee_id: null })}>{t("Unassign", "Toewijzing wissen")}</button>
        : <button type="button" disabled={action.busy} onClick={() => update({ assignee_id: Number(account.id) })}>{t("Assign to me", "Aan mij toewijzen")}</button>}
      <button type="button" disabled={action.busy} onClick={() => update({ snoozed_until: item.status === "snoozed" ? null : new Date(Date.now() + 86400000).toISOString() })}>
        {item.status === "snoozed" ? t("End snooze", "Uitstel beëindigen") : t("Snooze 24 hours", "24 uur uitstellen")}</button>
    </div>}
    <Feedback fault={action.fault} locale={locale} reload={refresh} />
  </div>;
}

function ProposalReview({ id, locale, refresh }: { id: string; locale: Locale; refresh: () => void }) {
  const path = "/ai/proposals/" + encodeURIComponent(id);
  const state = useApi<Proposal>(path);
  const proposal = state.result?.data;
  return <ApiState error={state.error} retry={state.reload}>{proposal &&
    <ProposalForm key={proposal.version} path={path} proposal={proposal} locale={locale} refresh={refresh} reload={state.reload} />
  }</ApiState>;
}

function ProposalForm({ path, proposal, locale, refresh, reload }: { path: string; proposal: Proposal; locale: Locale; refresh: () => void; reload: () => void }) {
  const t = tr(locale);
  const amount = typeof proposal.suggestion.amount_minor === "number" && proposal.suggestion.currency === "EUR"
    ? new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(proposal.suggestion.amount_minor / 100) : null;
  const [decision, setDecision] = useState("approve");
  const action = useOfficeAction();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void action.perform(() => {
      let correction: unknown;
      if (decision === "edit") {
        try {
          correction = Object.fromEntries(Object.entries(proposal.suggestion).map(([key, value]) =>
            [key, typeof value === "string" ? fields.get("fix:" + key) : JSON.parse(String(fields.get("fix:" + key)))]));
        } catch {
          throw new ApiError(422, "INVALID_EVIDENCE", t("Check the format of the corrected values.", "Controleer het formaat van de gecorrigeerde waarden."));
        }
      }
      return mutation(path + "/decision", "POST", { decision, expected_version: proposal.version, reason: fields.get("reason"), correction });
    }, refresh);
  };
  return <>
    <div className="office-columns">
      <section><h4>{t("Evidence references", "Bronverwijzingen")}</h4>
        {proposal.evidence.length ? <ul>{proposal.evidence.map((ref, index) => <li key={index}>{ref.type}: {ref.id}{ref.at && <> · {datetime(ref.at, locale)}</>}</li>)}</ul>
          : <p>{t("No evidence references returned.", "Geen bronverwijzingen ontvangen.")}</p>}
        <OfficeEvidence sources={proposal.evidence_sources ?? []} locale={locale} />
        <p>{t("Source revision", "Bronversie")}: {proposal.source_version}</p>
      </section>
      <section><h4>{t("Proposed values", "Voorgestelde waarden")}</h4>
        {amount && <p>{t("Proposed offer amount", "Voorgesteld bod")}: <strong>{amount}</strong></p>}
        <Metrics entries={Object.entries(proposal.suggestion).map(([key, value]) => [key, <DataValue value={value} />])} /></section>
    </div>
    {proposal.review_status === "pending" && (!proposal.expires_at || Date.parse(proposal.expires_at) > Date.now()) &&
      <form className="office-fields" onSubmit={submit}>
        <label>{t("Decision", "Beslissing")}<select value={decision} onChange={event => setDecision(event.target.value)}>
          <option value="approve">{t("Approve proposal", "Voorstel goedkeuren")}</option><option value="edit">{t("Edit proposal", "Voorstel bewerken")}</option>
          <option value="reject">{t("Reject proposal", "Voorstel afwijzen")}</option>
        </select></label>
        {decision === "edit" && Object.entries(proposal.suggestion).map(([key, value]) => <label key={key}>{key}
          <textarea name={"fix:" + key} rows={2} defaultValue={typeof value === "string" ? value : JSON.stringify(value)} />
        </label>)}
        <label>{t("Reason", "Reden")}<textarea name="reason" required minLength={5} maxLength={500} rows={3} /></label>
        <button disabled={action.busy}>{t("Record decision", "Beslissing vastleggen")}</button>
      </form>}
    <Feedback fault={action.fault} locale={locale} reload={reload} />
  </>;
}

function RunDetails({ id, locale }: { id: string; locale: Locale }) {
  const t = tr(locale);
  const [open, setOpen] = useState(false);
  const [queued, setQueued] = useState(false);
  const path = "/ai/runs/" + encodeURIComponent(id);
  const state = useApi<Run>(open ? path : null);
  const action = useOfficeAction();
  const run = state.result?.data;
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t("AI run details", "Details van AI-run")}</summary>
    {open && <ApiState error={state.error} retry={state.reload}>{run && <>
      <Metrics entries={[[t("Model", "Model"), run.model_id], [t("Status", "Status"), run.status], ["Prompt / schema", [run.prompt_version, run.schema_version].join(" / ")],
        [t("Input / output / cached tokens", "Invoer- / uitvoer- / cachetokens"), [run.input_tokens, run.output_tokens, run.cached_tokens].map(value => value ?? "—").join(" / ")],
        [t("Recorded cost (USD)", "Vastgelegde kosten (USD)"), run.cost_usd_minor == null ? "—" : (run.cost_usd_minor / 100).toFixed(2)]]} />
      {run.error_code && <p>{run.error_code}</p>}
      {!queued && run.attempts < 3 && ["not_accepted", "charged_no_output"].includes(run.status) &&
        <button type="button" disabled={action.busy} onClick={() => void action.perform(() => mutation(path + "/retry", "POST", {}), () => { setQueued(true); state.reload(); })}>
          {t("Queue a retry", "Nieuwe poging inplannen")}</button>}
    </>}</ApiState>}
    {queued && <p role="status">{t("Retry queued.", "Nieuwe poging ingepland.")}</p>}
    <Feedback fault={action.fault} locale={locale} reload={state.reload} />
  </details>;
}
