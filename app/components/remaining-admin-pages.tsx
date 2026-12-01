"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import { useState } from "react";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { ReferenceMetrics } from "./reference-dashboard";
import { useLocale } from "./locale-context";
import { translate, type Translation } from "../i18n";

const useT = () => { const locale = useLocale(); return (nl: string, en: string, de: string) => translate(locale, { nl, en, de }); };

type Document = { id: string; key: string; path: string | null; status: string };
type Revision = { id: string; revision_no: number; locale: string; change_reason: string; created_at: string };
type ContentDetail = { publications: { locale: string; revision_id: string }[] };
type Preview = { fields: Record<string, unknown> };

const legalRoutes: { title: Translation; path: string }[] = [
  { title: { nl: "Privacybeleid", en: "Privacy policy", de: "Datenschutzerklärung" }, path: "/legal/privacy-policy" },
  { title: { nl: "Cookiebeleid", en: "Cookie policy", de: "Cookie-Richtlinie" }, path: "/legal/cookie-policy" },
  { title: { nl: "Algemene voorwaarden", en: "Terms of service", de: "Nutzungsbedingungen" }, path: "/legal/terms-of-service" },
];

export { HarbourWorkspace } from "./harbour-planner";

type AuditEvent = { id: string; action: string; resource_type: string; outcome: string; request_id: string | null; created_at: string };

export function AuditWorkspace({ timelinePreview = false }: { timelinePreview?: boolean }) {
  const t = useT();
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
    {timelinePreview && <h2>{t("Voorbeeld van de tijdlijn", "Timeline preview", "Vorschau der Zeitleiste")}</h2>}
    <FilterPanel><form className="workspace-actions" onSubmit={(event) => {
      event.preventDefault();
      const filters = new FormData(event.currentTarget);
      setResource(String(filters.get("resource")).trim().toLowerCase());
      setOutcome(String(filters.get("outcome")));
      setCursor(null);
    }}>
      <label>{t("Type record", "Resource type", "Ressourcentyp")} <input name="resource" maxLength={64} pattern="[a-zA-Z][a-zA-Z0-9_.\-]*" /></label>
      <label>{t("Uitkomst", "Outcome", "Ergebnis")} <Select name="outcome"><option value="">{t("Alle uitkomsten", "All outcomes", "Alle Ergebnisse")}</option><option value="success">{t("Geslaagd", "Success", "Erfolgreich")}</option>
        <option value="denied">{t("Geweigerd", "Denied", "Verweigert")}</option><option value="failed">{t("Mislukt", "Failed", "Fehlgeschlagen")}</option></Select></label>
      <button>{t("Filteren", "Filter", "Filtern")}</button>
    </form></FilterPanel>
    {timelinePreview && <label className="workspace-checkbox"><input type="checkbox" checked={showRequestId}
      onChange={(event) => setShowRequestId(event.target.checked)} />{t("Request-ID’s in dit voorbeeld tonen", "Show request IDs in this preview", "Request-IDs in dieser Vorschau anzeigen")}</label>}
    <ApiState error={events.error} retry={events.reload}>{events.result && <>
      {events.result.data.length ? <ol className="admin-audit-timeline">
        {events.result.data.map((item) => <li key={item.id}>
          <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
          <strong>{item.action}</strong>
          <div>{item.resource_type} · <AdminStatus value={item.outcome} /></div>
          {showRequestId && item.request_id && <small>{t("Request", "Request", "Request")} {item.request_id}</small>}
        </li>)}
      </ol> : <AdminEmpty>{t("Geen gebeurtenissen voor deze filters.", "No events match these filters.", "Keine Ereignisse für diese Filter.")}</AdminEmpty>}
      <div className="workspace-actions">
        <button type="button" disabled={!meta?.prev_cursor} onClick={() => setCursor(meta?.prev_cursor ?? null)}>{t("Vorige pagina", "Previous page", "Vorherige Seite")}</button>
        <button type="button" disabled={!meta?.next_cursor} onClick={() => setCursor(meta?.next_cursor ?? null)}>{t("Volgende pagina", "Next page", "Nächste Seite")}</button>
      </div>
    </>}</ApiState>
  </section>;
}

type SearchRow = { key: string; eventCount?: number; clicks?: number; impressions?: number };
type SearchAnalytics = { internal_search: SearchRow[] | "NOT_CONNECTED"; organic_search: SearchRow[] | "NOT_CONNECTED" };

export function KeywordsWorkspace() {
  const t = useT();
  const state = useApi<SearchAnalytics>("/admin/analytics/search");
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("all");
  const internal = state.result?.data.internal_search;
  const organic = state.result?.data.organic_search;
  return <><FilterPanel><div className="workspace-actions"><label>{t("Zoekwoord zoeken", "Search keyword", "Suchbegriff suchen")}<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t("Zoekwoord…", "Search keyword…", "Suchbegriff…")} maxLength={100}/></label><label>{t("Bron", "Source", "Quelle")}<Select value={source} onChange={event => setSource(event.target.value)}><option value="all">{t("Alle bronnen", "All sources", "Alle Quellen")}</option><option value="internal">{t("Zoekopdrachten op de website", "Site searches", "Suchen auf der Website")}</option><option value="organic">{t("Organische zoekopdrachten", "Organic search queries", "Organische Suchanfragen")}</option></Select></label><button type="button" onClick={state.reload}>{t("Vernieuwen", "Refresh", "Aktualisieren")}</button></div></FilterPanel>
    {state.result && <ReferenceMetrics items={[{label:t("Zoektermen op de website", "Site search terms", "Suchbegriffe auf der Website"),value:Array.isArray(internal)?internal.length:t("Niet gekoppeld", "Not connected", "Nicht verbunden")},{label:t("Organische zoekopdrachten", "Organic queries", "Organische Suchanfragen"),value:Array.isArray(organic)?organic.length:t("Niet gekoppeld", "Not connected", "Nicht verbunden")}]} />}
    <ApiState error={state.error} retry={state.reload}>
    {state.result && <div className="admin-module-grid">
      {source !== "organic" && <SearchTerms title={t("Zoekopdrachten op de website", "Site searches", "Suchen auf der Website")} rows={state.result.data.internal_search} metric="eventCount" query={query} />}
      {source !== "internal" && <SearchTerms title={t("Organische zoekopdrachten", "Organic search queries", "Organische Suchanfragen")} rows={state.result.data.organic_search} metric="clicks" query={query} />}
    </div>}
  </ApiState></>;
}

function SearchTerms({ title, rows, metric, query = "" }: { title: string; rows: SearchRow[] | "NOT_CONNECTED"; metric: "eventCount" | "clicks"; query?: string }) {
  const t = useT();
  const filtered = Array.isArray(rows) ? rows.filter(row => row.key.toLowerCase().includes(query.toLowerCase())).sort((a,b) => (b[metric] ?? 0) - (a[metric] ?? 0)) : [];
  return <section className="admin-panel"><h2>{title}</h2>
    {rows === "NOT_CONNECTED" ? <AdminEmpty>{t("Bron niet gekoppeld.", "Source not connected.", "Quelle nicht verbunden.")}</AdminEmpty> : filtered.length ? <div className="workspace-table" tabIndex={0} role="region" aria-label={title}><table><thead><tr><th>{t("Zoekwoord", "Keyword", "Suchbegriff")}</th><th>{metric === "clicks" ? t("Klikken", "Clicks", "Klicks") : t("Zoekopdrachten", "Searches", "Suchen")}</th><th>{t("Vertoningen", "Impressions", "Impressionen")}</th><th>{t("Bron", "Source", "Quelle")}</th></tr></thead><tbody>
      {filtered.map(row => <tr key={row.key}><td><strong>{row.key}</strong></td><td>{row[metric]?.toLocaleString() ?? "—"}</td><td>{row.impressions?.toLocaleString() ?? "—"}</td><td><AdminStatus value={metric === "clicks" ? t("Organisch", "Organic", "Organisch") : t("Zoeken op website", "Site search", "Website-Suche")}/></td></tr>)}
    </tbody></table></div> : <AdminEmpty>{query ? t("Geen zoekwoorden gevonden voor je zoekopdracht.", "No keywords match your search.", "Keine Suchbegriffe für Ihre Suche.") : t("Geen zoektermen vastgelegd in deze periode.", "No search terms recorded for this period.", "Keine Suchbegriffe in diesem Zeitraum erfasst.")}</AdminEmpty>}
  </section>;
}

type Channel = { source: string; medium: string; campaign: string; leads: number; closed_sales: number };
const socialMedia = new Set(["social", "social_network", "social_media", "organic_social", "paid_social", "paidsocial", "sm"]);

export function SocialWorkspace() {
  const t = useT();
  const state = useApi<{ first_touch: Channel[]; last_touch: Channel[] }>("/admin/analytics/channels");
  const [touch, setTouch] = useState<"first_touch" | "last_touch">("first_touch");
  const rows = state.result?.data[touch].filter(({ medium }) => socialMedia.has(medium.toLowerCase().replace(/[- ]/g, "_")));
  return <section className="workspace-panel">
    <h2>{t("Attributie van socialemediacampagnes", "Social campaign attribution", "Attribution von Social-Media-Kampagnen")}</h2>
    <div className="admin-segments" role="group" aria-label={t("Attributie", "Attribution", "Attribution")}>
      <button type="button" aria-pressed={touch === "first_touch"} onClick={() => setTouch("first_touch")}>{t("Eerste contact", "First touch", "Erster Kontakt")}</button>
      <button type="button" aria-pressed={touch === "last_touch"} onClick={() => setTouch("last_touch")}>{t("Laatste contact", "Last touch", "Letzter Kontakt")}</button>
    </div>
    <ApiState error={state.error} retry={state.reload}>{rows && (rows.length ? <div className="workspace-table"><table>
      <thead><tr><th>{t("Bron", "Source", "Quelle")}</th><th>Medium</th><th>{t("Campagne", "Campaign", "Kampagne")}</th><th>Leads</th><th>{t("Afgeronde verkopen", "Closed sales", "Abgeschlossene Verkäufe")}</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={JSON.stringify([row.source, row.medium, row.campaign])}>
        <td>{row.source}</td><td>{row.medium}</td><td>{row.campaign}</td><td>{row.leads}</td><td>{row.closed_sales}</td>
      </tr>)}</tbody>
    </table></div> : <AdminEmpty>{t("Geen toegewezen socialemediacampagnes in deze periode.", "No attributed social campaigns for this period.", "Keine zugeordneten Social-Media-Kampagnen in diesem Zeitraum.")}</AdminEmpty>)}</ApiState>
  </section>;
}

export function CmsLanguageWorkspace({ legal = false }: { legal?: boolean }) {
  const t = useT();
  const uiLocale = useLocale();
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
      {legal ? <label>{t("Beleid", "Policy", "Richtlinie")} <Select value={legalPolicy.path} onChange={(event) => {
        setLegalPolicy(legalRoutes.find(({ path }) => path === event.target.value) ?? legalRoutes[0]);
        setPage(1); setSelected("");
      }}>{legalRoutes.map(({ path, title }) => <option key={path} value={path}>{translate(uiLocale, title)}</option>)}</Select></label>
        : <form className="workspace-actions" onSubmit={(event) => {
          event.preventDefault();
          setSearch(String(new FormData(event.currentTarget).get("query")).trim());
          setPage(1); setSelected("");
        }}><label>{t("Documenten zoeken", "Search documents", "Dokumente suchen")} <input name="query" maxLength={100} /></label><button>{t("Zoeken", "Search", "Suchen")}</button></form>}
      <label>{t("Taal", "Language", "Sprache")} <Select value={locale} onChange={(event) => setLocale(event.target.value)}>
        <option value="nl">{t("Nederlands", "Dutch", "Niederländisch")}</option><option value="en">{t("Engels", "English", "Englisch")}</option><option value="de">{t("Duits", "German", "Deutsch")}</option>
      </Select></label>
    </div></FilterPanel>
    <ApiState error={documents.error} retry={documents.reload}>
      {records && (records.length ? <div className="admin-module-grid">{records.map((document) => <article key={document.id} className="admin-panel">
        <h2><button className="admin-row-link" type="button" aria-pressed={selected === document.id}
          onClick={() => setSelected(document.id)}>{document.path ?? document.key}</button></h2>
        <AdminStatus value={document.status} />
      </article>)}</div> : <AdminEmpty>{legal ? t("Geen CMS-pagina in jouw bereik gebruikt deze beleidsroute.", "No CMS page uses this policy route in your scope.", "Keine CMS-Seite in Ihrem Bereich verwendet diese Richtlinienroute.") : t("Geen CMS-documenten gevonden.", "No CMS documents match.", "Keine passenden CMS-Dokumente.")}</AdminEmpty>)}
    </ApiState>
    {documents.result && <div className="workspace-actions">
      <button type="button" disabled={page === 1} onClick={() => { setPage(page - 1); setSelected(""); }}>{t("Vorige pagina", "Previous page", "Vorherige Seite")}</button>
      <span>{t("Pagina", "Page", "Seite")} {page}</span>
      <button type="button" disabled={page >= (documents.result.meta?.last_page ?? page)} onClick={() => { setPage(page + 1); setSelected(""); }}>{t("Volgende pagina", "Next page", "Nächste Seite")}</button>
    </div>}
    </section>
    {selected && <section className="workspace-panel"><LocaleRevisions key={selected + ":" + locale} id={selected} locale={locale} /></section>}
  </>;
}

function LocaleRevisions({ id, locale }: { id: string; locale: string }) {
  const t = useT();
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState("");
  const root = "/content/" + encodeURIComponent(id);
  const detail = useApi<ContentDetail>(root + "?locale=" + locale);
  const history = useApi<Revision[]>(root + "/revisions?locale=" + locale + "&page=" + page);
  const preview = useApi<Preview>(revision ? root + "/preview?revision_id=" + encodeURIComponent(revision) : null);
  const active = detail.result?.data.publications.find((item) => item.locale === locale)?.revision_id;

  return <>
    <h2>{t("Revisiegeschiedenis", "Revision history", "Revisionsverlauf")}</h2>
    <ApiState error={detail.error} retry={detail.reload}>
      {detail.result && <p>{active ? t("Deze taal heeft een gepubliceerde revisie.", "This language has a published revision.", "Diese Sprache hat eine veröffentlichte Revision.") : t("Deze taal heeft geen gepubliceerde revisie.", "This language has no published revision.", "Diese Sprache hat keine veröffentlichte Revision.")}</p>}
    </ApiState>
    <ApiState error={history.error} retry={history.reload}>{history.result && <>
      {history.result.data.length ? <ul>{history.result.data.map((item) => <li key={item.id}>
        <button type="button" onClick={() => setRevision(item.id)}>{t("Revisie", "Revision", "Revision")} {item.revision_no}</button>
        {" · " + new Date(item.created_at).toLocaleDateString() + (item.id === active ? " · " + t("Gepubliceerd", "Published", "Veröffentlicht") : "")}
      </li>)}</ul> : <p>{t("Geen revisies voor deze taal.", "No revisions for this language.", "Keine Revisionen für diese Sprache.")}</p>}
      <div className="workspace-actions">
        <button type="button" disabled={page === 1} onClick={() => { setPage(page - 1); setRevision(""); }}>{t("Vorige revisies", "Previous revisions", "Vorherige Revisionen")}</button>
        <button type="button" disabled={page >= (history.result.meta?.last_page ?? page)} onClick={() => { setPage(page + 1); setRevision(""); }}>{t("Volgende revisies", "Next revisions", "Nächste Revisionen")}</button>
      </div>
    </>}</ApiState>
    {revision && <ApiState error={preview.error} retry={preview.reload}>{preview.result && <>
      <h3>{t("Voorbeeld van revisie", "Revision preview", "Vorschau der Revision")}</h3>
      <dl>{Object.entries(preview.result.data.fields).map(([key, value]) => <div key={key}>
        <dt>{key.replaceAll("_", " ")}</dt><dd>{typeof value === "string" ? value : JSON.stringify(value)}</dd>
      </div>)}</dl>
    </>}</ApiState>}
  </>;
}
