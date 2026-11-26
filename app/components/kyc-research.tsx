"use client";

import {FilterPanel} from "./filter-panel";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import "../forms.css";

type Source = { id: string; created_at?: string; source_json: { url: string; title: string; excerpt: string; observed_at?: string; publisher?: string } };
type Suggestion = { source_id: string; value: string; quote: string; match_reason?: string };
type Candidate = { id: string; field_key: string; version: number; identity_status: string; status: string; existing_value: unknown; suggestions_json: Suggestion[]; decisions?: { id: string; action: string; created_at: string }[] };
type RunSummary = { id: string; submission_id: string; status: string; version: number; person_name?: string; cost_usd_minor: number; reserved_usd_minor: number; source_stale: boolean; incident_id?: string; created_at?: string; updated_at?: string; undecided_candidates?: number };
type Run = RunSummary & { candidates: Candidate[]; sources: Source[]; cost_basis?: string; person_budget: { limit_usd_minor: number; accounted_cost_usd_minor: number; reserved_usd_minor: number }; calls: { id: string; field_key: string; kind: string; status: string; attempts: number; cost_usd_minor: number }[]; incident_history: { id: string; created_at: string; redacted_diff: unknown }[] };
type Eligibility = { user_id: number; role: string; display_name: string | null; eligible: boolean; reason_code: string | null; submission_id: string | null };
const readable = (value: string) => value.replaceAll("_", " ");
const money = (minor: number) => new Intl.NumberFormat("en", { style: "currency", currency: "USD" }).format(minor / 100);
function safeSource(url: string) { try { const parsed = new URL(url); return parsed.protocol === "https:" && !parsed.username && !parsed.password ? parsed.href : undefined; } catch { return undefined; } }

export function KycResearch({ submissionId }: { submissionId: string }) {
  const [expanded, setExpanded] = useState(false);
  return <section className="kyc-research" aria-label="AI Research & Sources"><h3>AI Research &amp; Sources</h3>
    <p>Online match ≠ verified identity. Research never approves KYC.</p>
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "Close research" : "Open research"}</button>
    {expanded && <SubmissionResearch key={submissionId} submissionId={submissionId} />}
  </section>;
}

function SubmissionResearch({ submissionId }: { submissionId: string }) {
  const availability = useApi<{ status: string; reason_code: string | null }>("/kyc/reviews/" + submissionId + "/research-availability");
  const [runId, setRunId] = useState<string>(); const [pending, setPending] = useState(false); const [error, setError] = useState<unknown>();
  return <><ApiState error={availability.error} retry={availability.reload}>{availability.result && <>
    <p role="status">{availability.result.data.status === "available" ? "Eligible for research under the recorded policy." : "Research blocked: " + readable(availability.result.data.reason_code ?? "unavailable")}</p>
    {availability.result.data.status === "available" && <button type="button" disabled={pending || !!runId} onClick={async () => { setPending(true); setError(undefined); try { setRunId((await mutation<Run>("/kyc/reviews/" + submissionId + "/research-runs", "POST", { purpose: "kyc_due_diligence" })).data.id); } catch (e) { setError(e); } finally { setPending(false); } }}>Start person research</button>}
  </>}</ApiState>{error !== undefined && <ApiState error={error} retry={availability.reload} />}
    {runId && <ResearchRun key={runId} runId={runId} />}
    <RunHistory submissionId={submissionId} onSelect={setRunId} />
  </>;
}

function RunHistory({ submissionId, onSelect }: { submissionId?: string; onSelect: (id: string) => void }) {
  const [cursor, setCursor] = useState<string>(); const [status, setStatus] = useState("");
  const params = new URLSearchParams({ limit: "25" }); if (cursor) params.set("cursor", cursor); if (status) params.set("status", status);
  const list = useApi<RunSummary[]>("/kyc/research-runs?" + params);
  const items = list.result?.data.filter(run => !submissionId || run.submission_id === submissionId);
  return <section><h4>Research history</h4><label>Research status<select value={status} onChange={e => { setStatus(e.target.value); setCursor(undefined); }}><option value="">All</option>{["queued", "running", "completed", "partial_budget", "needs_attention", "blocked"].map(s => <option key={s} value={s}>{readable(s)}</option>)}</select></label>
    <button type="button" onClick={list.reload}>Refresh history</button><ApiState error={list.error} retry={list.reload}>{items && <>
      {items.length ? <ul>{items.map(run => <li key={run.id}><button type="button" onClick={() => onSelect(run.id)}>{run.person_name ?? run.id} · {readable(run.status)}</button> · {money(run.cost_usd_minor)} · {run.undecided_candidates ?? 0} awaiting review{run.created_at && " · " + new Date(run.created_at).toLocaleString()}{run.incident_id && " · Incident " + run.incident_id}</li>)}</ul> : <p>No runs on this page.</p>}
      <button type="button" disabled={!cursor} onClick={() => setCursor(undefined)}>Latest runs</button><button type="button" disabled={!list.result?.meta?.next_cursor} onClick={() => setCursor(list.result?.meta?.next_cursor ?? undefined)}>Older runs</button>
    </>}</ApiState></section>;
}

function ResearchRun({ runId }: { runId: string }) {
  const state = useApi<Run>("/kyc/research-runs/" + runId); const run = state.result?.data;
  const [pending, setPending] = useState(false); const [error, setError] = useState<unknown>();
  const { account } = useSession();
  const polls = useRef(0);
  // Poll only while active, with a hard stop. The operator can explicitly refresh afterwards.
  useEffect(() => { if (!run || !["queued", "running"].includes(run.status) || polls.current >= 12) return;
    const timer = window.setInterval(() => { if (++polls.current >= 12) window.clearInterval(timer); state.reload(); }, 5000);
    return () => window.clearInterval(timer);
  }, [runId, run?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  async function act(path: string, body: unknown, version?: number) { setPending(true); setError(undefined); try { await mutation("/kyc/research-runs/" + runId + path, "POST", body, version); state.reload(); } catch (e) { setError(e); } finally { setPending(false); } }
  return <section aria-label="Research run"><button type="button" onClick={state.reload}>Refresh run</button><ApiState error={state.error} retry={state.reload}>{run && <>
    <h4>Run {run.id}</h4><p role="status">{readable(run.status)} · Accounted cost {money(run.cost_usd_minor)} · Reserved {money(run.reserved_usd_minor)}</p>
    <p>Model and duration: not supplied by this API. Cost basis: {readable(run.cost_basis ?? "unavailable")}. Provider invoice reconciliation is separate.</p>
    <p>Daily person budget {money(run.person_budget.limit_usd_minor)} · Accounted {money(run.person_budget.accounted_cost_usd_minor)} · Reserved {money(run.person_budget.reserved_usd_minor)}</p>
    {run.source_stale && <p role="alert">Answers changed since this run. Start research against the latest submission before accepting suggestions.</p>}
    {run.incident_id && <p>Incident: {run.incident_id}</p>}
    {run.candidates.length === 0 && <p>No supported field suggestions. Missing information needs manual review.</p>}
    {run.candidates.map(candidate => <CandidateReview key={candidate.id + ":" + candidate.version} candidate={candidate} sources={run.sources} stale={run.source_stale} pending={pending} onDecision={(body) => act("/candidates/" + candidate.id + "/decisions", body, candidate.version)} />)}
    <h4>Source library</h4>{run.sources.length ? <ul>{run.sources.map(source => <li key={source.id}><SourceLink source={source} /><p>{source.source_json.excerpt}</p></li>)}</ul> : <p>No sources retained.</p>}
    <details><summary>Attempts and incident history</summary><ul>{run.calls.map(call => <li key={call.id}>{call.field_key} · {call.kind} · {readable(call.status)} · attempts {call.attempts} · {money(call.cost_usd_minor)}</li>)}</ul><ul>{run.incident_history.map(incident => <li key={incident.id}>{new Date(incident.created_at).toLocaleString()} · {JSON.stringify(incident.redacted_diff)}</li>)}</ul></details>
    {["partial_budget", "needs_attention", "blocked"].includes(run.status) && <button type="button" disabled={pending || run.source_stale || run.calls.some(c => ["running", "uncertain"].includes(c.status))} onClick={() => void act("/resume", {})}>Retry eligible run</button>}
    {account.capabilities.includes("integrations.manage") && <form className="workspace-fields" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); void act("/budget", { extra_budget_usd_minor: Number(data.get("budget")), reason: data.get("reason") }, run.version); }}><h4>Approve extra budget</h4><label>Extra budget (USD cents)<input name="budget" type="number" min={0} max={100000} step={1} required /></label><label>Budget approval reason<input name="reason" required minLength={10} maxLength={500} /></label><button disabled={pending}>Record budget approval</button></form>}
  </>}</ApiState>{error !== undefined && <ApiState error={error} retry={state.reload} />}</section>;
}

function SourceLink({ source }: { source: Source }) {
  const data = source.source_json; const url = safeSource(data.url);
  return <>{url ? <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{data.title || url}</a> : <span>Source URL unavailable</span>} · {data.publisher || (url ? new URL(url).hostname : "Publisher unavailable")} · {data.observed_at || source.created_at || "Date unavailable"}</>;
}

function CandidateReview({ candidate, sources, stale, pending, onDecision }: { candidate: Candidate; sources: Source[]; stale: boolean; pending: boolean; onDecision: (body: unknown) => Promise<void> }) {
  const [action, setAction] = useState("reject"); const [selected, setSelected] = useState(0); const [confirmed, setConfirmed] = useState(false);
  const suggestion = candidate.suggestions_json[selected]; const source = sources.find(s => s.id === suggestion?.source_id);
  const supported = !!suggestion && !!source && !!safeSource(source.source_json.url) && !!suggestion.value && suggestion.quote.includes(suggestion.value) && source.source_json.excerpt.includes(suggestion.quote);
  // Ambiguous/conflicting identities cannot be accepted from this UI. No confidence score authorizes a match.
  const canAccept = candidate.identity_status === "corroborated" && supported && !stale;
  const [value, setValue] = useState(suggestion?.value ?? "");
  function decide(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget);
    void onDecision({ action, reason: data.get("reason"), ...(action !== "reject" ? { source_id: suggestion.source_id, identity_confirmed: confirmed } : {}), ...(action === "edit" ? { value } : {}) }); }
  return <fieldset disabled={pending}><legend>{readable(candidate.field_key)} · {readable(candidate.identity_status)}</legend>
    <p>Current answer: {candidate.existing_value == null ? "Missing" : typeof candidate.existing_value === "string" ? candidate.existing_value : JSON.stringify(candidate.existing_value)}</p>
    {!canAccept && <p>Manual identity review required. No autofill is available.</p>}
    {candidate.suggestions_json.length > 0 && <label>Proposed answer<select value={selected} onChange={e => { const index = Number(e.target.value); setSelected(index); setValue(candidate.suggestions_json[index].value); setConfirmed(false); }}>{candidate.suggestions_json.map((s, i) => <option key={i} value={i}>{s.value}</option>)}</select></label>}
    {suggestion && <><blockquote>{suggestion.quote}</blockquote>{suggestion.match_reason && <p>Match basis: {suggestion.match_reason}</p>}{source && <SourceLink source={source} />}</>}
    {candidate.status === "pending" ? <form className="workspace-fields" onSubmit={decide}>
      <label>Suggestion decision<select value={action} onChange={e => { setAction(e.target.value); setConfirmed(false); }}><option value="reject">Reject</option><option value="accept" disabled={!canAccept}>Accept</option><option value="edit" disabled={!canAccept}>Edit</option></select></label>
      {action === "edit" && <label>Edited answer<input required maxLength={300} value={value} onChange={e => setValue(e.target.value)} />{!suggestion.quote.includes(value) && <span>Answer must be supported verbatim by this citation.</span>}</label>}
      {action !== "reject" && <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />I independently confirmed this person's identity and checked the source supports this exact answer.</label>}
      <label>Suggestion decision reason<textarea name="reason" required minLength={10} maxLength={500} /></label>
      <button disabled={pending || (action !== "reject" && (!canAccept || !confirmed || (action === "edit" && (!value || !suggestion.quote.includes(value)))))}>Record suggestion decision</button>
    </form> : <p>Decision: {candidate.status}</p>}
    {!!candidate.decisions?.length && <ul>{candidate.decisions.map(d => <li key={d.id}>{d.action} · {new Date(d.created_at).toLocaleString()}</li>)}</ul>}
  </fieldset>;
}

export function KycResearchWorkspace() {
  const [open, setOpen] = useState(false);
  return <section className="workspace-panel kyc-research"><h2>CRM person research</h2><p>Select existing clients. Buyer and Seller eligibility is checked separately by the server.</p><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close CRM research" : "Open CRM research"}</button>{open && <CrmResearch />}</section>;
}

function CrmResearch() {
  const [search, setSearch] = useState(""); const [query, setQuery] = useState<string>(); const [page, setPage] = useState(1);
  const { account } = useSession();
  const context = account.active_context; const params = new URLSearchParams({ search: query ?? "", per_page: "25", page: String(page) });
  if (context.scope_id && ["organization", "location"].includes(context.scope_type)) params.set(context.scope_type + "_id", context.scope_id);
  const users = useApi<{ id: number; name: string }[]>(query !== undefined ? "/users?" + params : null);
  const [records, setRecords] = useState<{ user_id: number; role: string }[]>([]); const [eligibility, setEligibility] = useState<Eligibility[]>();
  const [pending, setPending] = useState(false); const [error, setError] = useState<unknown>(); const [runId, setRunId] = useState<string>(); const [started, setStarted] = useState<RunSummary[]>([]);
  async function check(start: boolean) { setPending(true); setError(undefined); try {
    if (start) { const { data } = await mutation<{ runs: RunSummary[] }>("/kyc/research-runs/bulk", "POST", { records, purpose: "kyc_due_diligence" }); setStarted(data.runs); setEligibility(undefined); }
    else setEligibility((await mutation<{ records: Eligibility[] }>("/kyc/research-runs/eligibility", "POST", { records, purpose: "kyc_due_diligence" })).data.records);
  } catch (e) { setError(e); setEligibility(undefined); } finally { setPending(false); } }
  return <><p>Online match ≠ verified identity. Namesakes and conflicts require manual review. No new clients are created.</p>
    <FilterPanel><form className="workspace-actions" onSubmit={e => { e.preventDefault(); setQuery(search.trim()); setPage(1); }}><label>Find existing CRM client<input maxLength={100} value={search} onChange={e => setSearch(e.target.value)} /></label><button>Search clients</button></form></FilterPanel>
    {query !== undefined && <ApiState error={users.error} retry={users.reload}>{users.result && <><ul>{users.result.data.map(user => <li key={user.id}>{user.name}{["buyer", "seller"].map(role => <label key={role}><input type="checkbox" disabled={pending || (!records.some(r => r.user_id === Number(user.id) && r.role === role) && records.length >= 20)} checked={records.some(r => r.user_id === Number(user.id) && r.role === role)} onChange={e => { setEligibility(undefined); setStarted([]); setRecords(current => e.target.checked ? [...current, { user_id: Number(user.id), role }] : current.filter(r => r.user_id !== Number(user.id) || r.role !== role)); }} />{role}</label>)}</li>)}</ul><button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous clients</button><button type="button" disabled={page >= (users.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>Next clients</button></>}</ApiState>}
    <p>{records.length}/20 person-role records selected.</p><button type="button" disabled={pending || !records.length} onClick={() => void check(false)}>Check eligibility</button>
    {eligibility && <><ul>{eligibility.map((r, i) => <li key={i}>{r.display_name ?? "Selected client"} · {r.role} · {r.eligible ? "Eligible" : readable(r.reason_code ?? "blocked")}</li>)}</ul><p>All selected records must be eligible. Costs follow the server's configured USD daily person budget.</p><button type="button" disabled={pending || !eligibility.length || eligibility.some(r => !r.eligible)} onClick={() => void check(true)}>Start selected research</button></>}
    {error !== undefined && <ApiState error={error} />}{started.length > 0 && <p role="status">{started.length} research runs queued.</p>}
    {started.map(run => <button type="button" key={run.id} onClick={() => setRunId(run.id)}>Open queued run {run.id}</button>)}
    <RunHistory onSelect={setRunId} />{runId && <ResearchRun key={runId} runId={runId} />}
  </>;
}
