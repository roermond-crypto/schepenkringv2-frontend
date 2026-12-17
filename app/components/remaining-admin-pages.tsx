"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { ReferenceMetrics } from "./reference-dashboard";
import { ResourcePage, useResourcePage } from "./resource-page";
import { useSession } from "./session-workspace";
import { useLocale } from "./locale-context";
import { cmsLocales, type CmsLocale } from "../cms";
import { translate, type Translation } from "../i18n";

const useT = () => { const locale = useLocale(); return (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr }); };

type Document = { id: string; key: string; path: string | null; status: string };
type Revision = { id: string; revision_no: number; locale: string; change_reason: string; created_at: string };
type LocaleState = { status: "published" | "draft_only" | "missing"; latest_revision_id: string | null; latest_revision_no: number | null; published_revision_id: string | null; has_unpublished_changes: boolean; public_fallback_locale: string | null };
type ContentDetail = Document & { publications: { locale: string; revision_id: string }[]; locales?: Partial<Record<CmsLocale, LocaleState>> };
type Preview = { revision_id: string; locale: string; fields: Record<string, unknown> };

const legalRoutes: { title: Translation; path: string }[] = [
  { title: { nl: "Privacybeleid", en: "Privacy policy", de: "Datenschutzerklärung", fr: "Politique de confidentialité" }, path: "/legal/privacy-policy" },
  { title: { nl: "Cookiebeleid", en: "Cookie policy", de: "Cookie-Richtlinie", fr: "Politique relative aux cookies" }, path: "/legal/cookie-policy" },
  { title: { nl: "Algemene voorwaarden", en: "Terms of service", de: "Nutzungsbedingungen", fr: "Conditions d’utilisation" }, path: "/legal/terms-of-service" },
];
const languageNames: Record<CmsLocale, Translation> = {
  nl: { nl: "Nederlands", en: "Dutch", de: "Niederländisch", fr: "Néerlandais" },
  en: { nl: "Engels", en: "English", de: "Englisch", fr: "Anglais" },
  de: { nl: "Duits", en: "German", de: "Deutsch", fr: "Allemand" },
  fr: { nl: "Frans", en: "French", de: "Französisch", fr: "Français" },
};
const isCmsLocale = (value: string | null): value is CmsLocale => cmsLocales.includes(value as CmsLocale);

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
    {timelinePreview && <h2>{t("Voorbeeld van de tijdlijn", "Timeline preview", "Vorschau der Zeitleiste", "Aperçu de la chronologie")}</h2>}
    <FilterPanel><form className="workspace-actions" onSubmit={(event) => {
      event.preventDefault();
      const filters = new FormData(event.currentTarget);
      setResource(String(filters.get("resource")).trim().toLowerCase());
      setOutcome(String(filters.get("outcome")));
      setCursor(null);
    }}>
      <label>{t("Type record", "Resource type", "Ressourcentyp", "Type de ressource")} <input name="resource" maxLength={64} pattern="[a-zA-Z][a-zA-Z0-9_.\-]*" /></label>
      <label>{t("Uitkomst", "Outcome", "Ergebnis", "Résultat")} <Select name="outcome"><option value="">{t("Alle uitkomsten", "All outcomes", "Alle Ergebnisse", "Tous les résultats")}</option><option value="success">{t("Geslaagd", "Success", "Erfolgreich", "Réussi")}</option>
        <option value="denied">{t("Geweigerd", "Denied", "Verweigert", "Refusé")}</option><option value="failed">{t("Mislukt", "Failed", "Fehlgeschlagen", "Échoué")}</option></Select></label>
      <button>{t("Filteren", "Filter", "Filtern", "Filtrer")}</button>
    </form></FilterPanel>
    {timelinePreview && <label className="workspace-checkbox"><input type="checkbox" checked={showRequestId}
      onChange={(event) => setShowRequestId(event.target.checked)} />{t("Request-ID’s in dit voorbeeld tonen", "Show request IDs in this preview", "Request-IDs in dieser Vorschau anzeigen", "Afficher les ID de requête dans cet aperçu")}</label>}
    <ApiState error={events.error} retry={events.reload}>{events.result && <>
      {events.result.data.length ? <ol className="admin-audit-timeline">
        {events.result.data.map((item) => <li key={item.id}>
          <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
          <strong>{item.action}</strong>
          <div>{item.resource_type} · <AdminStatus value={item.outcome} /></div>
          {showRequestId && item.request_id && <small>{t("Request", "Request", "Request", "Requête")} {item.request_id}</small>}
        </li>)}
      </ol> : <AdminEmpty>{t("Geen gebeurtenissen voor deze filters.", "No events match these filters.", "Keine Ereignisse für diese Filter.", "Aucun événement ne correspond à ces filtres.")}</AdminEmpty>}
      <div className="workspace-actions">
        <button type="button" disabled={!meta?.prev_cursor} onClick={() => setCursor(meta?.prev_cursor ?? null)}>{t("Vorige pagina", "Previous page", "Vorherige Seite", "Page précédente")}</button>
        <button type="button" disabled={!meta?.next_cursor} onClick={() => setCursor(meta?.next_cursor ?? null)}>{t("Volgende pagina", "Next page", "Nächste Seite", "Page suivante")}</button>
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
  const notConnected = t("Niet gekoppeld", "Not connected", "Nicht verbunden", "Non connecté");
  return <><FilterPanel><div className="workspace-actions"><label>{t("Zoekwoord zoeken", "Search keyword", "Suchbegriff suchen", "Rechercher un mot-clé")}<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t("Zoekwoord…", "Search keyword…", "Suchbegriff…", "Mot-clé…")} maxLength={100}/></label><label>{t("Bron", "Source", "Quelle", "Source")}<Select value={source} onChange={event => setSource(event.target.value)}><option value="all">{t("Alle bronnen", "All sources", "Alle Quellen", "Toutes les sources")}</option><option value="internal">{t("Zoekopdrachten op de website", "Site searches", "Suchen auf der Website", "Recherches sur le site")}</option><option value="organic">{t("Organische zoekopdrachten", "Organic search queries", "Organische Suchanfragen", "Requêtes de recherche organique")}</option></Select></label><button type="button" onClick={state.reload}>{t("Vernieuwen", "Refresh", "Aktualisieren", "Actualiser")}</button></div></FilterPanel>
    {state.result && <ReferenceMetrics items={[{label:t("Zoektermen op de website", "Site search terms", "Suchbegriffe auf der Website", "Termes recherchés sur le site"),value:Array.isArray(internal)?internal.length:notConnected},{label:t("Organische zoekopdrachten", "Organic queries", "Organische Suchanfragen", "Requêtes organiques"),value:Array.isArray(organic)?organic.length:notConnected}]} />}
    <ApiState error={state.error} retry={state.reload}>
    {state.result && <div className="admin-module-grid">
      {source !== "organic" && <SearchTerms title={t("Zoekopdrachten op de website", "Site searches", "Suchen auf der Website", "Recherches sur le site")} rows={state.result.data.internal_search} metric="eventCount" query={query} />}
      {source !== "internal" && <SearchTerms title={t("Organische zoekopdrachten", "Organic search queries", "Organische Suchanfragen", "Requêtes de recherche organique")} rows={state.result.data.organic_search} metric="clicks" query={query} />}
    </div>}
  </ApiState></>;
}

function SearchTerms({ title, rows, metric, query = "" }: { title: string; rows: SearchRow[] | "NOT_CONNECTED"; metric: "eventCount" | "clicks"; query?: string }) {
  const t = useT();
  const filtered = Array.isArray(rows) ? rows.filter(row => row.key.toLowerCase().includes(query.toLowerCase())).sort((a,b) => (b[metric] ?? 0) - (a[metric] ?? 0)) : [];
  return <section className="admin-panel"><h2>{title}</h2>
    {rows === "NOT_CONNECTED" ? <AdminEmpty>{t("Bron niet gekoppeld.", "Source not connected.", "Quelle nicht verbunden.", "Source non connectée.")}</AdminEmpty> : filtered.length ? <div className="workspace-table" tabIndex={0} role="region" aria-label={title}><table><thead><tr><th>{t("Zoekwoord", "Keyword", "Suchbegriff", "Mot-clé")}</th><th>{metric === "clicks" ? t("Klikken", "Clicks", "Klicks", "Clics") : t("Zoekopdrachten", "Searches", "Suchen", "Recherches")}</th><th>{t("Vertoningen", "Impressions", "Impressionen", "Impressions")}</th><th>{t("Bron", "Source", "Quelle", "Source")}</th></tr></thead><tbody>
      {filtered.map(row => <tr key={row.key}><td><strong>{row.key}</strong></td><td>{row[metric]?.toLocaleString() ?? "—"}</td><td>{row.impressions?.toLocaleString() ?? "—"}</td><td><AdminStatus value={metric === "clicks" ? t("Organisch", "Organic", "Organisch", "Organique") : t("Zoeken op website", "Site search", "Website-Suche", "Recherche sur le site")}/></td></tr>)}
    </tbody></table></div> : <AdminEmpty>{query ? t("Geen zoekwoorden gevonden voor je zoekopdracht.", "No keywords match your search.", "Keine Suchbegriffe für Ihre Suche.", "Aucun mot-clé ne correspond à votre recherche.") : t("Geen zoektermen vastgelegd in deze periode.", "No search terms recorded for this period.", "Keine Suchbegriffe in diesem Zeitraum erfasst.", "Aucun terme de recherche enregistré pour cette période.")}</AdminEmpty>}
  </section>;
}

type Channel = { source: string; medium: string; campaign: string; leads: number; closed_sales: number };
const socialMedia = new Set(["social", "social_network", "social_media", "organic_social", "paid_social", "paidsocial", "sm"]);

/** Attribution report for social campaigns (leads and closed sales per campaign). It does not plan or publish posts. */
export function SocialWorkspace() {
  const t = useT();
  const state = useApi<{ first_touch: Channel[]; last_touch: Channel[] }>("/admin/analytics/channels");
  const [touch, setTouch] = useState<"first_touch" | "last_touch">("first_touch");
  const rows = state.result?.data[touch].filter(({ medium }) => socialMedia.has(medium.toLowerCase().replace(/[- ]/g, "_")));
  return <section className="workspace-panel">
    <h2>{t("Attributie van socialemediacampagnes", "Social campaign attribution", "Attribution von Social-Media-Kampagnen", "Attribution des campagnes sociales")}</h2>
    <p>{t("Welke socialemediacampagnes leads en verkopen opleverden. Dit is een rapport: berichten plannen of plaatsen gebeurt in de sociale kanalen zelf.", "Which social campaigns produced leads and sales. This is a report: posts are planned and published in the social channels themselves.", "Welche Social-Media-Kampagnen Leads und Verkäufe brachten. Dies ist ein Bericht: Beiträge werden in den sozialen Kanälen selbst geplant und veröffentlicht.", "Quelles campagnes sociales ont généré des leads et des ventes. Ceci est un rapport : les publications se planifient et se publient dans les réseaux sociaux eux-mêmes.")}</p>
    <div className="admin-segments" role="group" aria-label={t("Attributie", "Attribution", "Attribution", "Attribution")}>
      <button type="button" aria-pressed={touch === "first_touch"} onClick={() => setTouch("first_touch")}>{t("Eerste contact", "First touch", "Erster Kontakt", "Premier contact")}</button>
      <button type="button" aria-pressed={touch === "last_touch"} onClick={() => setTouch("last_touch")}>{t("Laatste contact", "Last touch", "Letzter Kontakt", "Dernier contact")}</button>
    </div>
    <ApiState error={state.error} retry={state.reload}>{rows && (rows.length ? <div className="workspace-table"><table>
      <thead><tr><th>{t("Bron", "Source", "Quelle", "Source")}</th><th>{t("Medium", "Medium", "Medium", "Support")}</th><th>{t("Campagne", "Campaign", "Kampagne", "Campagne")}</th><th>{t("Leads", "Leads", "Leads", "Leads")}</th><th>{t("Afgeronde verkopen", "Closed sales", "Abgeschlossene Verkäufe", "Ventes conclues")}</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={JSON.stringify([row.source, row.medium, row.campaign])}>
        <td>{row.source}</td><td>{row.medium}</td><td>{row.campaign}</td><td>{row.leads}</td><td>{row.closed_sales}</td>
      </tr>)}</tbody>
    </table></div> : <AdminEmpty>{t("Geen toegewezen socialemediacampagnes in deze periode.", "No attributed social campaigns for this period.", "Keine zugeordneten Social-Media-Kampagnen in diesem Zeitraum.", "Aucune campagne sociale attribuée pour cette période.")}</AdminEmpty>)}</ApiState>
  </section>;
}

/**
 * Translations and Legal pages: pick a language, open a page as its own record (/admin/{translations|legal-pages}/{id})
 * with the status of every language and a direct editor link per language, and open one revision as its own record
 * (/admin/{…}/{id}/revisions/{revision}). The chosen language travels in ?locale= so every view is bookmarkable.
 */
export function CmsLanguageWorkspace({ legal = false }: { legal?: boolean }) {
  const resource = legal ? "legal-pages" : "translations";
  const route = useResourcePage(resource);
  const pathname = usePathname(), query = useSearchParams();
  const base = `/${route.locale}/dashboard/admin/${resource}`;
  const section = query.get("section");
  const rest = pathname.startsWith(base + "/") ? pathname.slice(base.length + 1) : section?.startsWith(resource + "/") ? section.slice(resource.length + 1) : "";
  const [, kind, revisionId] = rest.split("/");
  const requested = query.get("locale");
  const locale: CmsLocale = isCmsLocale(requested) ? requested : "en";
  const documentHref = (id: string, language: CmsLocale = locale) => route.href(id, false, { locale: language });
  if (route.id && kind === "revisions" && revisionId) return <RevisionPage key={revisionId} id={route.id} revision={decodeURIComponent(revisionId)} locale={locale} back={documentHref(route.id)} />;
  if (route.id) return <LanguageDocument key={route.id + ":" + locale} id={route.id} locale={locale} back={route.href(undefined, false, { locale })} documentHref={documentHref}
    revisionHref={revision => `${base}/${encodeURIComponent(route.id!)}/revisions/${encodeURIComponent(revision)}?locale=${locale}`} />;
  return <LanguageDocuments legal={legal} locale={locale} setLocale={language => route.open(undefined, false, { locale: language })} documentHref={documentHref} />;
}

function LanguageSelect({ value, onChange }: { value: CmsLocale; onChange: (locale: CmsLocale) => void }) {
  const t = useT(), uiLocale = useLocale();
  return <label>{t("Taal", "Language", "Sprache", "Langue")} <Select value={value} onChange={(event) => onChange(event.target.value as CmsLocale)}>
    {cmsLocales.map(language => <option key={language} value={language}>{translate(uiLocale, languageNames[language])}</option>)}
  </Select></label>;
}

function LanguageDocuments({ legal, locale, setLocale, documentHref }: { legal: boolean; locale: CmsLocale; setLocale: (locale: CmsLocale) => void; documentHref: (id: string) => string }) {
  const t = useT();
  const uiLocale = useLocale();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [legalPolicy, setLegalPolicy] = useState(legalRoutes[0]);
  const query = new URLSearchParams({ page: String(page), per_page: "25" });
  if (legal) {
    query.set("type", "page");
    query.set("q", legalPolicy.path);
  } else if (search) query.set("q", search);
  const documents = useApi<Document[]>("/content?" + query);
  const records = documents.result?.data.filter((document) => !legal || document.path === legalPolicy.path ||
    document.path === "/" + locale + legalPolicy.path);

  return <section className="workspace-panel">
    <FilterPanel><div className="workspace-actions">
      {legal ? <label>{t("Beleid", "Policy", "Richtlinie", "Politique")} <Select value={legalPolicy.path} onChange={(event) => {
        setLegalPolicy(legalRoutes.find(({ path }) => path === event.target.value) ?? legalRoutes[0]);
        setPage(1);
      }}>{legalRoutes.map(({ path, title }) => <option key={path} value={path}>{translate(uiLocale, title)}</option>)}</Select></label>
        : <form className="workspace-actions" onSubmit={(event) => {
          event.preventDefault();
          setSearch(String(new FormData(event.currentTarget).get("query")).trim());
          setPage(1);
        }}><label>{t("Documenten zoeken", "Search documents", "Dokumente suchen", "Rechercher des documents")} <input name="query" maxLength={100} /></label><button>{t("Zoeken", "Search", "Suchen", "Rechercher")}</button></form>}
      <LanguageSelect value={locale} onChange={setLocale} />
    </div></FilterPanel>
    <ApiState error={documents.error} retry={documents.reload}>
      {records && (records.length ? <div className="admin-module-grid">{records.map((document) => <article key={document.id} className="admin-panel">
        <h2><Link className="admin-row-link" href={documentHref(document.id)}>{document.path ?? document.key}</Link></h2>
        <AdminStatus value={document.status} />
      </article>)}</div> : <AdminEmpty>{legal ? t("Geen CMS-pagina in jouw bereik gebruikt deze beleidsroute.", "No CMS page uses this policy route in your scope.", "Keine CMS-Seite in Ihrem Bereich verwendet diese Richtlinienroute.", "Aucune page CMS de votre périmètre n’utilise cette route.") : t("Geen CMS-documenten gevonden.", "No CMS documents match.", "Keine passenden CMS-Dokumente.", "Aucun document CMS ne correspond.")}</AdminEmpty>)}
    </ApiState>
    {documents.result && <div className="workspace-actions">
      <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>{t("Vorige pagina", "Previous page", "Vorherige Seite", "Page précédente")}</button>
      <span>{t("Pagina", "Page", "Seite", "Page")} {page}</span>
      <button type="button" disabled={page >= (documents.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t("Volgende pagina", "Next page", "Nächste Seite", "Page suivante")}</button>
    </div>}
  </section>;
}

/** One page: translation status for every language, a direct editor link per language and the revisions of the chosen language. */
function LanguageDocument({ id, locale, back, documentHref, revisionHref }: { id: string; locale: CmsLocale; back: string; documentHref: (id: string, language: CmsLocale) => string; revisionHref: (revision: string) => string }) {
  const t = useT();
  const uiLocale = useLocale();
  const { account } = useSession();
  const [page, setPage] = useState(1);
  const root = "/content/" + encodeURIComponent(id);
  const detail = useApi<ContentDetail>(root + "?locale=" + locale);
  const history = useApi<Revision[]>(root + "/revisions?locale=" + locale + "&page=" + page);
  const document = detail.result?.data;
  const states = document?.locales ?? {};
  const active = document?.publications.find((item) => item.locale === locale)?.revision_id;
  const canEdit = account.capabilities.includes("pages.update");
  const statusText = (state?: LocaleState) => !state || state.status === "missing" ? t("Nog niet vertaald", "Not translated yet", "Noch nicht übersetzt", "Pas encore traduit")
    : state.status === "draft_only" ? t("Alleen concept", "Draft only", "Nur Entwurf", "Brouillon uniquement")
    : state.has_unpublished_changes ? t("Gepubliceerd, met ongepubliceerde wijzigingen", "Published, with unpublished changes", "Veröffentlicht, mit unveröffentlichten Änderungen", "Publié, avec des modifications non publiées") : t("Gepubliceerd", "Published", "Veröffentlicht", "Publié");
  return <ResourcePage title={document ? document.path ?? document.key : t("Pagina", "Page", "Seite", "Page")} back={back}>
    <ApiState error={detail.error} retry={detail.reload}>{document && <section className="workspace-panel">
      <h3>{t("Vertaalstatus per taal", "Translation status per language", "Übersetzungsstatus pro Sprache", "Statut de traduction par langue")}</h3>
      <div className="workspace-table" role="region" tabIndex={0} aria-label={t("Vertaalstatus", "Translation status", "Übersetzungsstatus", "Statut de traduction")}><table>
        <thead><tr><th>{t("Taal", "Language", "Sprache", "Langue")}</th><th>{t("Status", "Status", "Status", "Statut")}</th><th>{t("Laatste revisie", "Latest revision", "Letzte Revision", "Dernière révision")}</th><th>{t("Acties", "Actions", "Aktionen", "Actions")}</th></tr></thead>
        <tbody>{cmsLocales.map(language => { const state = states[language]; return <tr key={language} aria-current={language === locale || undefined}>
          <td><strong>{translate(uiLocale, languageNames[language])}</strong></td>
          <td>{statusText(state)}{state?.public_fallback_locale && <small> · {t("bezoekers zien nu", "visitors currently see", "Besucher sehen derzeit", "les visiteurs voient")} {translate(uiLocale, languageNames[state.public_fallback_locale as CmsLocale] ?? languageNames.nl)}</small>}</td>
          <td>{state?.latest_revision_no ?? "—"}</td>
          <td className="workspace-actions">
            {language !== locale && <Link href={documentHref(id, language)}>{t("Revisies", "Revisions", "Revisionen", "Révisions")}</Link>}
            {canEdit && <Link className="ns-button" href={`/${uiLocale}/dashboard/admin/content/${encodeURIComponent(id)}/edit?locale=${language}`}>{state?.status === "missing" ? t("Vertaling toevoegen", "Add translation", "Übersetzung hinzufügen", "Ajouter la traduction") : t("Vertaling bewerken", "Edit translation", "Übersetzung bearbeiten", "Modifier la traduction")}</Link>}
          </td>
        </tr>; })}</tbody>
      </table></div>
    </section>}</ApiState>
    <section className="workspace-panel">
      <h3>{t("Revisiegeschiedenis", "Revision history", "Revisionsverlauf", "Historique des révisions")} · {translate(uiLocale, languageNames[locale])}</h3>
      <ApiState error={history.error} retry={history.reload}>{history.result && <>
        {history.result.data.length ? <ul>{history.result.data.map((item) => <li key={item.id}>
          <Link href={revisionHref(item.id)}>{t("Revisie", "Revision", "Revision", "Révision")} {item.revision_no}</Link>
          {" · " + new Date(item.created_at).toLocaleDateString(uiLocale) + (item.change_reason ? " · " + item.change_reason : "") + (item.id === active ? " · " + t("Gepubliceerd", "Published", "Veröffentlicht", "Publié") : "")}
        </li>)}</ul> : <p>{t("Geen revisies voor deze taal.", "No revisions for this language.", "Keine Revisionen für diese Sprache.", "Aucune révision pour cette langue.")}</p>}
        <div className="workspace-actions">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>{t("Vorige revisies", "Previous revisions", "Vorherige Revisionen", "Révisions précédentes")}</button>
          <button type="button" disabled={page >= (history.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t("Volgende revisies", "Next revisions", "Nächste Revisionen", "Révisions suivantes")}</button>
        </div>
      </>}</ApiState>
    </section>
  </ResourcePage>;
}

/** One revision as its own page (bookmarkable), with the stored field values. */
function RevisionPage({ id, revision, locale, back }: { id: string; revision: string; locale: CmsLocale; back: string }) {
  const t = useT();
  const uiLocale = useLocale();
  const preview = useApi<Preview>("/content/" + encodeURIComponent(id) + "/preview?revision_id=" + encodeURIComponent(revision));
  const language = preview.result?.data.locale;
  return <ResourcePage title={t("Voorbeeld van revisie", "Revision preview", "Vorschau der Revision", "Aperçu de la révision") + " · " + translate(uiLocale, languageNames[isCmsLocale(language ?? null) ? language as CmsLocale : locale])} back={back}>
    <ApiState error={preview.error} retry={preview.reload}>{preview.result && <section className="workspace-panel">
      <dl>{Object.entries(preview.result.data.fields).map(([key, value]) => <div key={key}>
        <dt>{key.replaceAll("_", " ")}</dt><dd>{typeof value === "string" ? value : JSON.stringify(value)}</dd>
      </div>)}</dl>
    </section>}</ApiState>
  </ResourcePage>;
}
