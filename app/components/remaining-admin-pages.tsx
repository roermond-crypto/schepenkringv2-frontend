"use client";

import {FilterPanel} from "./filter-panel";
import { useState } from "react";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { ReferenceMetrics } from "./reference-dashboard";

type Document = { id: string; key: string; path: string | null; status: string };
type Revision = { id: string; revision_no: number; locale: string; change_reason: string; created_at: string };
type ContentDetail = { publications: { locale: string; revision_id: string }[] };
type Preview = { fields: Record<string, unknown> };

const legalRoutes = [
  { title: "Privacy policy", path: "/legal/privacy-policy" },
  { title: "Cookie policy", path: "/legal/cookie-policy" },
  { title: "Terms of service", path: "/legal/terms-of-service" },
];

export { HarbourWorkspace } from "./harbour-planner";

type AuditEvent = { id: string; action: string; resource_type: string; outcome: string; request_id: string | null; created_at: string };

export function AuditWorkspace({ timelinePreview = false }: { timelinePreview?: boolean }) {
  const [resource, setResource] = useState("");
  const [outcome, setOutcome] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [showRequestId, setShowRequestId] = useState(!timelinePreview);
  const params = new URLSearchParams({ limit: "25" });
  if (resource) params.set("resource_type", resource);
  if (outcome) params.set("outcome", outcome);
  if (cursor) params.set("cursor", cursor);
  const events = useApi<AuditEvent[]>("/admin/audit-events?" + params);
  const meta = events.result?.meta;

  return <section className="workspace-panel">
    {timelinePreview && <h2>Timeline preview</h2>}
    <FilterPanel><form className="workspace-actions" onSubmit={(event) => {
      event.preventDefault();
      const filters = new FormData(event.currentTarget);
      setResource(String(filters.get("resource")).trim().toLowerCase());
      setOutcome(String(filters.get("outcome")));
      setCursor(null);
    }}>
      <label>Resource type <input name="resource" maxLength={64} pattern="[a-zA-Z][a-zA-Z0-9_.\-]*" /></label>
      <label>Outcome <select name="outcome"><option value="">All outcomes</option><option value="success">Success</option>
        <option value="denied">Denied</option><option value="failed">Failed</option></select></label>
      <button>Filter</button>
    </form></FilterPanel>
    {timelinePreview && <label className="workspace-checkbox"><input type="checkbox" checked={showRequestId}
      onChange={(event) => setShowRequestId(event.target.checked)} />Show request IDs in this preview</label>}
    <ApiState error={events.error} retry={events.reload}>{events.result && <>
      {events.result.data.length ? <ol className="admin-audit-timeline">
        {events.result.data.map((item) => <li key={item.id}>
          <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
          <strong>{item.action}</strong>
          <div>{item.resource_type} · <AdminStatus value={item.outcome} /></div>
          {showRequestId && item.request_id && <small>Request {item.request_id}</small>}
        </li>)}
      </ol> : <AdminEmpty>No events match these filters.</AdminEmpty>}
      <div className="workspace-actions">
        <button type="button" disabled={!meta?.prev_cursor} onClick={() => setCursor(meta?.prev_cursor ?? null)}>Previous page</button>
        <button type="button" disabled={!meta?.next_cursor} onClick={() => setCursor(meta?.next_cursor ?? null)}>Next page</button>
      </div>
    </>}</ApiState>
  </section>;
}

type SearchRow = { key: string; eventCount?: number; clicks?: number; impressions?: number };
type SearchAnalytics = { internal_search: SearchRow[] | "NOT_CONNECTED"; organic_search: SearchRow[] | "NOT_CONNECTED" };

export function KeywordsWorkspace() {
  const state = useApi<SearchAnalytics>("/admin/analytics/search");
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("all");
  const internal = state.result?.data.internal_search;
  const organic = state.result?.data.organic_search;
  return <><FilterPanel><div className="workspace-actions"><label>Search keyword<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search keyword…" maxLength={100}/></label><label>Source<select value={source} onChange={event => setSource(event.target.value)}><option value="all">All sources</option><option value="internal">Site searches</option><option value="organic">Organic search queries</option></select></label><button type="button" onClick={state.reload}>Refresh</button></div></FilterPanel>
    {state.result && <ReferenceMetrics items={[{label:"Site search terms",value:Array.isArray(internal)?internal.length:"Not connected"},{label:"Organic queries",value:Array.isArray(organic)?organic.length:"Not connected"}]} />}
    <ApiState error={state.error} retry={state.reload}>
    {state.result && <div className="admin-module-grid">
      {source !== "organic" && <SearchTerms title="Site searches" rows={state.result.data.internal_search} metric="eventCount" query={query} />}
      {source !== "internal" && <SearchTerms title="Organic search queries" rows={state.result.data.organic_search} metric="clicks" query={query} />}
    </div>}
  </ApiState></>;
}

function SearchTerms({ title, rows, metric, query = "" }: { title: string; rows: SearchRow[] | "NOT_CONNECTED"; metric: "eventCount" | "clicks"; query?: string }) {
  const filtered = Array.isArray(rows) ? rows.filter(row => row.key.toLowerCase().includes(query.toLowerCase())).sort((a,b) => (b[metric] ?? 0) - (a[metric] ?? 0)) : [];
  return <section className="admin-panel"><h2>{title}</h2>
    {rows === "NOT_CONNECTED" ? <AdminEmpty>Source not connected.</AdminEmpty> : filtered.length ? <div className="workspace-table" tabIndex={0} role="region" aria-label={title}><table><thead><tr><th>Keyword</th><th>{metric === "clicks" ? "Clicks" : "Searches"}</th><th>Impressions</th><th>Source</th></tr></thead><tbody>
      {filtered.map(row => <tr key={row.key}><td><strong>{row.key}</strong></td><td>{row[metric]?.toLocaleString() ?? "—"}</td><td>{row.impressions?.toLocaleString() ?? "—"}</td><td><AdminStatus value={metric === "clicks" ? "Organic" : "Site search"}/></td></tr>)}
    </tbody></table></div> : <AdminEmpty>{query ? "No keywords match your search." : "No search terms recorded for this period."}</AdminEmpty>}
  </section>;
}

type Channel = { source: string; medium: string; campaign: string; leads: number; closed_sales: number };
const socialMedia = new Set(["social", "social_network", "social_media", "organic_social", "paid_social", "paidsocial", "sm"]);

export function SocialWorkspace() {
  const state = useApi<{ first_touch: Channel[]; last_touch: Channel[] }>("/admin/analytics/channels");
  const [touch, setTouch] = useState<"first_touch" | "last_touch">("first_touch");
  const rows = state.result?.data[touch].filter(({ medium }) => socialMedia.has(medium.toLowerCase().replace(/[- ]/g, "_")));
  return <section className="workspace-panel">
    <h2>Social campaign attribution</h2>
    <div className="admin-segments" role="group" aria-label="Attribution">
      <button type="button" aria-pressed={touch === "first_touch"} onClick={() => setTouch("first_touch")}>First touch</button>
      <button type="button" aria-pressed={touch === "last_touch"} onClick={() => setTouch("last_touch")}>Last touch</button>
    </div>
    <ApiState error={state.error} retry={state.reload}>{rows && (rows.length ? <div className="workspace-table"><table>
      <thead><tr><th>Source</th><th>Medium</th><th>Campaign</th><th>Leads</th><th>Closed sales</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={JSON.stringify([row.source, row.medium, row.campaign])}>
        <td>{row.source}</td><td>{row.medium}</td><td>{row.campaign}</td><td>{row.leads}</td><td>{row.closed_sales}</td>
      </tr>)}</tbody>
    </table></div> : <AdminEmpty>No attributed social campaigns for this period.</AdminEmpty>)}</ApiState>
  </section>;
}

export function CmsLanguageWorkspace({ legal = false }: { legal?: boolean }) {
  const [locale, setLocale] = useState("en");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState("");
  const [legalPolicy, setLegalPolicy] = useState(legalRoutes[0]);
  const query = new URLSearchParams({ page: String(page), per_page: "25" });
  if (legal) {
    query.set("type", "page");
    query.set("q", legalPolicy.path);
  } else if (search) query.set("q", search);
  const documents = useApi<Document[]>("/content?" + query);
  const records = documents.result?.data.filter((document) => !legal || document.path === legalPolicy.path ||
    document.path === "/" + locale + legalPolicy.path);

  return <>
    <section className="workspace-panel">
    <FilterPanel><div className="workspace-actions">
      {legal ? <label>Policy <select value={legalPolicy.path} onChange={(event) => {
        setLegalPolicy(legalRoutes.find(({ path }) => path === event.target.value) ?? legalRoutes[0]);
        setPage(1); setSelected("");
      }}>{legalRoutes.map(({ path, title }) => <option key={path} value={path}>{title}</option>)}</select></label>
        : <form className="workspace-actions" onSubmit={(event) => {
          event.preventDefault();
          setSearch(String(new FormData(event.currentTarget).get("query")).trim());
          setPage(1); setSelected("");
        }}><label>Search documents <input name="query" maxLength={100} /></label><button>Search</button></form>}
      <label>Language <select value={locale} onChange={(event) => setLocale(event.target.value)}>
        <option value="nl">Dutch</option><option value="en">English</option><option value="de">German</option>
      </select></label>
    </div></FilterPanel>
    <ApiState error={documents.error} retry={documents.reload}>
      {records && (records.length ? <div className="admin-module-grid">{records.map((document) => <article key={document.id} className="admin-panel">
        <h2><button className="admin-row-link" type="button" aria-pressed={selected === document.id}
          onClick={() => setSelected(document.id)}>{document.path ?? document.key}</button></h2>
        <AdminStatus value={document.status} />
      </article>)}</div> : <AdminEmpty>{legal ? "No CMS page uses this policy route in your scope." : "No CMS documents match."}</AdminEmpty>)}
    </ApiState>
    {documents.result && <div className="workspace-actions">
      <button type="button" disabled={page === 1} onClick={() => { setPage(page - 1); setSelected(""); }}>Previous page</button>
      <span>Page {page}</span>
      <button type="button" disabled={page >= (documents.result.meta?.last_page ?? page)} onClick={() => { setPage(page + 1); setSelected(""); }}>Next page</button>
    </div>}
    </section>
    {selected && <section className="workspace-panel"><LocaleRevisions key={selected + ":" + locale} id={selected} locale={locale} /></section>}
  </>;
}

function LocaleRevisions({ id, locale }: { id: string; locale: string }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState("");
  const root = "/content/" + encodeURIComponent(id);
  const detail = useApi<ContentDetail>(root + "?locale=" + locale);
  const history = useApi<Revision[]>(root + "/revisions?locale=" + locale + "&page=" + page);
  const preview = useApi<Preview>(revision ? root + "/preview?revision_id=" + encodeURIComponent(revision) : null);
  const active = detail.result?.data.publications.find((item) => item.locale === locale)?.revision_id;

  return <>
    <h2>Revision history</h2>
    <ApiState error={detail.error} retry={detail.reload}>
      {detail.result && <p>{active ? "This language has a published revision." : "This language has no published revision."}</p>}
    </ApiState>
    <ApiState error={history.error} retry={history.reload}>{history.result && <>
      {history.result.data.length ? <ul>{history.result.data.map((item) => <li key={item.id}>
        <button type="button" onClick={() => setRevision(item.id)}>Revision {item.revision_no}</button>
        {" · " + new Date(item.created_at).toLocaleDateString() + (item.id === active ? " · Published" : "")}
      </li>)}</ul> : <p>No revisions for this language.</p>}
      <div className="workspace-actions">
        <button type="button" disabled={page === 1} onClick={() => { setPage(page - 1); setRevision(""); }}>Previous revisions</button>
        <button type="button" disabled={page >= (history.result.meta?.last_page ?? page)} onClick={() => { setPage(page + 1); setRevision(""); }}>Next revisions</button>
      </div>
    </>}</ApiState>
    {revision && <ApiState error={preview.error} retry={preview.reload}>{preview.result && <>
      <h3>Revision preview</h3>
      <dl>{Object.entries(preview.result.data.fields).map(([key, value]) => <div key={key}>
        <dt>{key.replaceAll("_", " ")}</dt><dd>{typeof value === "string" ? value : JSON.stringify(value)}</dd>
      </div>)}</dl>
    </>}</ApiState>}
  </>;
}
