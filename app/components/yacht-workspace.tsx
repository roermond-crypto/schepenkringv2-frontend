"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import { useSectionRouter as useRouter } from "./parent-section";
import { useUnsavedChanges } from "./unsaved-changes";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { mutation } from "../api-client";
import { listingHref } from "../marketplace";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { Blockers, CursorButtons, Toast, useYachtAction, YachtActionState, type Blocker, type Locale } from "./yacht-actions";
import { DossierAttributes } from "./yacht-attributes";
import { YachtStepOne } from "./yacht-step-one";
import { YachtAssignments } from "./yacht-assignments";
import { DossierMedia, DossierRecords } from "./yacht-files";
import { ListingWorkspace } from "./yacht-listings";
import { YachtFeeds } from "./yacht-feeds";
import { BrochureActivity } from "./brochure-activity";
import { OfferFloor } from "./offer-floor";
import { intlLocale, translator } from "../i18n";
import { term } from "../i18n-terms";
import { materialLabel, vesselTypeLabel } from "../yacht-specs";
import { CalendarDays, Camera, ExternalLink, FolderOpen, Gavel, Images, LayoutGrid, List, MessageSquareText, Pencil, Ruler, Search, Sailboat, Table2 } from "lucide-react";
import { RefreshButton } from "./dashboard-refresh";
import { InsightCard, ValueChart } from "./workspace-insights";
import { EmptyState, Skeleton, StatusBadge, YachtThumb, formatMoney, statusTone } from "./ui";
import { useYachtCover, yachtTitle } from "./yacht-cover";

type Yacht = {id: string; reference: string; version: number; status: string; make: string; model: string; name: string | null; vessel_type: string;
  build_year?: number | null; loa_cm?: number | null; beam_cm?: number | null; draft_cm?: number | null; hull_material?: string | null;
  hin_cin?: string | null; registration_no?: string | null; location_id: string | null; organization_id: string | null; updated_at?: string; created_at?: string};
type ListingRow = {id: string; yacht_id: string; status: string; title: string; slug: string; asking_price_minor: number | null; currency: string | null; active_revision_id?: string | null};
const vesselTypes = ["motor_yacht", "sailing_yacht", "sloop", "catamaran", "rib", "tender", "barge", "other"];
const hullMaterials = ["grp", "steel", "aluminium", "wood", "composite", "other"];
const liveListing = ["published", "reserved", "sold"];
const metres = (cm: number | null | undefined, locale: Locale) => cm == null ? null : `${new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: 2 }).format(cm / 100)} m`;

/** Most relevant listing per yacht: live first, then the newest. */
function listingsByYacht(rows: ListingRow[] | undefined) {
  const map = new Map<string, ListingRow>();
  const rank = (row: ListingRow) => liveListing.includes(row.status) ? 2 : row.status === "archived" ? 0 : 1;
  for (const row of rows ?? []) {
    const current = map.get(row.yacht_id);
    if (!current || rank(row) > rank(current)) map.set(row.yacht_id, row);
  }
  return map;
}

export function YachtWorkspace({locale, initialListing}: {locale: Locale; initialListing?: string}) {
  const router = useRouter();
  const {account, activeRole, platformAdmin, scopeQuery} = useSession();
  const t = translator(locale);
  const review = platformAdmin && account.capabilities.includes("yachts.approve");
  const [mode, setMode] = useState<"dossiers" | "review">(initialListing && review ? "review" : "dossiers");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("updated");
  const [cursor, setCursor] = useState<string | null>(null);
  const [layout, setLayout] = useState<"grid" | "list" | "table">("grid");
  const can = (key: string) => activeRole?.key !== "buyer" && account.capabilities.includes("yachts." + key);
  const params = new URLSearchParams(scopeQuery);
  if (activeRole?.scope_type === "location" && activeRole.scope_id) params.set("location_id", activeRole.scope_id);
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  if (cursor) params.set("cursor", cursor);
  const yachts = useApi<Yacht[]>(can("view") && mode === "dossiers" ? "/yachts?" + params : null);
  const listingParams = new URLSearchParams(scopeQuery); listingParams.set("limit", "100");
  const listings = useApi<ListingRow[]>(can("view") && mode === "dossiers" ? "/listings?" + listingParams : null);
  const byYacht = useMemo(() => listingsByYacht(listings.result?.data), [listings.result]);
  const rows = yachts.result?.data ?? [];
  const price = (yacht: Yacht) => byYacht.get(yacht.id)?.asking_price_minor ?? null;
  const ordered = rows.filter(yacht => !type || yacht.vessel_type === type).slice().sort((a, b) => {
    switch (sort) {
      case "name": return yachtTitle(a).localeCompare(yachtTitle(b));
      case "year": return (b.build_year ?? 0) - (a.build_year ?? 0);
      case "length": return (b.loa_cm ?? 0) - (a.loa_cm ?? 0);
      case "price": return (price(b) ?? -1) - (price(a) ?? -1);
      case "updated": return Date.parse(b.updated_at ?? "") - Date.parse(a.updated_at ?? "") || b.id.localeCompare(a.id);
      default: return b.id.localeCompare(a.id);
    }
  });
  if (!can("view")) return <AdminEmpty>{t({nl: "Geen toegang tot jachtdossiers in deze rol.", en: "Yacht dossiers aren’t available in this role.", de: "Yachtdossiers sind in dieser Rolle nicht verfügbar.", fr: "Les dossiers de yachts ne sont pas disponibles pour ce rôle."})}</AdminEmpty>;
  const management = review && mode === "review";
  const open = (yacht: Yacht) => `/${locale}/dashboard/yachts/${yacht.id}`;
  const statuses = Array.from(new Set(rows.map(item => item.status)));
  const presentTypes = Array.from(new Set(rows.map(item => item.vessel_type)));
  const listingBadge = (yacht: Yacht) => { const listing = byYacht.get(yacht.id); return listing ? <StatusBadge tone={statusTone(listing.status)}>{term(locale, "listingStatus", listing.status)}</StatusBadge> : null; };
  return <>
    {review && <nav className="admin-segments ns-yacht-modes" aria-label={t({nl: "Jachtbeheer", en: "Yacht management", de: "Yachtverwaltung", fr: "Gestion des yachts"})}>
      <button type="button" aria-pressed={!management} onClick={() => setMode("dossiers")}>{t({nl: "Dossiers", en: "Dossiers", de: "Dossiers", fr: "Dossiers"})}</button>
      <button type="button" aria-pressed={management} onClick={() => setMode("review")}>{t({nl: "Advertenties beoordelen", en: "Listing moderation", de: "Inserate prüfen", fr: "Modération des annonces"})}</button>
      {account.capabilities.includes("forms.manage") && <Link href={"/" + locale + "/dashboard/admin/forms"}>{t({nl: "Jachtvelden beheren", en: "Manage yacht fields", de: "Yachtfelder verwalten", fr: "Gérer les champs"})}</Link>}
      {account.capabilities.includes("audit.view") && <Link href={"/" + locale + "/dashboard/admin/audit"}>{t({nl: "Auditlog", en: "Audit log", de: "Prüfprotokoll", fr: "Journal d’audit"})}</Link>}
    </nav>}
    {management ? <ListingWorkspace locale={locale} editable={can("update")} reviewer={review} publisher={can("publish")} initialListing={initialListing} /> : <section className="workspace-panel ns-yacht-list">
      <h2 className="workspace-visually-hidden">{activeRole?.key === "seller" ? t({nl: "Mijn jachten", en: "My yachts", de: "Meine Yachten", fr: "Mes yachts"}) : t({nl: "Jachtdossiers", en: "Yacht dossiers", de: "Yachtdossiers", fr: "Dossiers de yachts"})}</h2>
      <div className="yl-toolbar">
        <form className="yl-search" role="search" onSubmit={event => { event.preventDefault(); setQ(String(new FormData(event.currentTarget).get("q")).trim()); setCursor(null); }}>
          <Search size={16} aria-hidden="true" />
          <input type="search" name="q" maxLength={100} defaultValue={q} aria-label={t({nl: "Zoek op naam, merk, model of referentie", en: "Search by name, make, model or reference", de: "Nach Name, Marke, Modell oder Referenz suchen", fr: "Rechercher par nom, marque, modèle ou référence"})} placeholder={t({nl: "Zoek op naam, merk, model of referentie…", en: "Search by name, make, model or reference…", de: "Nach Name, Marke, Modell oder Referenz suchen…", fr: "Nom, marque, modèle ou référence…"})} />
        </form>
        <label>{t({nl: "Status", en: "Status", de: "Status", fr: "Statut"})}<Select value={status} onChange={event => {setStatus(event.target.value); setCursor(null);}}><option value="">{t({nl: "Alle statussen", en: "All statuses", de: "Alle Status", fr: "Tous les statuts"})}</option>{["draft","active","archived"].map(value => <option key={value} value={value}>{term(locale,"listingStatus",value)}</option>)}</Select></label>
        <label>{t({nl: "Type", en: "Type", de: "Typ", fr: "Type"})}<Select value={type} onChange={event => setType(event.target.value)}><option value="">{t({nl: "Alle types", en: "All types", de: "Alle Typen", fr: "Tous les types"})}</option>{vesselTypes.filter(value => presentTypes.includes(value) || value === type).map(value => <option key={value} value={value}>{vesselTypeLabel(value, locale)}</option>)}</Select></label>
        <label>{t({nl: "Sorteren", en: "Sort", de: "Sortieren", fr: "Trier"})}<Select value={sort} onChange={event => setSort(event.target.value)}>
          <option value="updated">{t({nl: "Laatst bijgewerkt", en: "Recently updated", de: "Zuletzt aktualisiert", fr: "Récemment modifiés"})}</option>
          <option value="newest">{t({nl: "Nieuwste dossiers", en: "Newest dossiers", de: "Neueste Dossiers", fr: "Dossiers récents"})}</option>
          <option value="name">{t({nl: "Naam (A–Z)", en: "Name (A–Z)", de: "Name (A–Z)", fr: "Nom (A–Z)"})}</option>
          <option value="price">{t({nl: "Vraagprijs (hoog–laag)", en: "Asking price (high–low)", de: "Preis (hoch–niedrig)", fr: "Prix (décroissant)"})}</option>
          <option value="year">{t({nl: "Bouwjaar (nieuw–oud)", en: "Build year (new–old)", de: "Baujahr (neu–alt)", fr: "Année (récent–ancien)"})}</option>
          <option value="length">{t({nl: "Lengte (lang–kort)", en: "Length (long–short)", de: "Länge (lang–kurz)", fr: "Longueur (décroissante)"})}</option>
        </Select></label>
        <div className="admin-segments" role="group" aria-label={t({nl: "Weergave", en: "View", de: "Ansicht", fr: "Affichage"})}>
          <button type="button" aria-pressed={layout === "grid"} onClick={() => setLayout("grid")} aria-label={t({nl: "Raster", en: "Grid", de: "Raster", fr: "Grille"})}><LayoutGrid size={15} aria-hidden="true" /></button>
          <button type="button" aria-pressed={layout === "list"} onClick={() => setLayout("list")} aria-label={t({nl: "Lijst", en: "List", de: "Liste", fr: "Liste"})}><List size={15} aria-hidden="true" /></button>
          <button type="button" aria-pressed={layout === "table"} onClick={() => setLayout("table")} aria-label={t({nl: "Tabel", en: "Table", de: "Tabelle", fr: "Tableau"})}><Table2 size={15} aria-hidden="true" /></button>
        </div>
        <RefreshButton locale={locale} iconOnly onRefresh={() => { yachts.reload(); listings.reload(); }} />
      </div>
      {rows.length > 0 && <div className="yl-summary" role="group" aria-label={t({nl: "Filter op status", en: "Filter by status", de: "Nach Status filtern", fr: "Filtrer par statut"})}>
        <button type="button" aria-pressed={!status} onClick={() => { setStatus(""); setCursor(null); }}>{t({nl: "Alle", en: "All", de: "Alle", fr: "Tous"})}<b>{rows.length}{yachts.result?.meta?.next_cursor ? "+" : ""}</b></button>
        {statuses.map(value => <button type="button" key={value} aria-pressed={status === value} onClick={() => { setStatus(status === value ? "" : value); setCursor(null); }}>{term(locale, "listingStatus", value)}<b>{rows.filter(item => item.status === value).length}</b></button>)}
      </div>}
      <ApiState error={yachts.error} retry={yachts.reload}>{!yachts.result ? <Skeleton rows={4} height={56} /> : <>
        {!ordered.length ? <EmptyState icon={<Sailboat size={22} />} title={q || status || type ? t({nl: "Geen jachten gevonden", en: "No yachts found", de: "Keine Yachten gefunden", fr: "Aucun yacht trouvé"}) : t({nl: "Nog geen jachten", en: "No yachts yet", de: "Noch keine Yachten", fr: "Pas encore de yachts"})}
          action={q || status || type ? <button type="button" onClick={() => { setQ(""); setStatus(""); setType(""); setCursor(null); }}>{t({nl: "Filters wissen", en: "Clear filters", de: "Filter zurücksetzen", fr: "Effacer les filtres"})}</button> : can("create") ? <Link className="ns-button ns-primary" href={`/${locale}/dashboard/yachts/new`}>{t({nl: "Jacht toevoegen", en: "Add yacht", de: "Yacht hinzufügen", fr: "Ajouter un yacht"})}</Link> : undefined}>
          {q || status || type ? t({nl: "Pas je zoekopdracht of filters aan.", en: "Adjust your search or filters.", de: "Passen Sie Suche oder Filter an.", fr: "Modifiez votre recherche ou vos filtres."}) : t({nl: "Nieuwe jachtdossiers verschijnen hier.", en: "New yacht dossiers will appear here.", de: "Neue Yachtdossiers erscheinen hier.", fr: "Les nouveaux dossiers apparaîtront ici."})}
        </EmptyState>
        : layout === "table" ? <div className="workspace-table"><table className="admin-table"><thead><tr>
            <th>{t({nl: "Jacht", en: "Yacht", de: "Yacht", fr: "Yacht"})}</th><th>{t({nl: "Status", en: "Status", de: "Status", fr: "Statut"})}</th><th>{t({nl: "Vraagprijs", en: "Asking price", de: "Preis", fr: "Prix"})}</th><th>{t({nl: "Bouwjaar", en: "Year", de: "Baujahr", fr: "Année"})}</th><th>{t({nl: "Lengte", en: "Length", de: "Länge", fr: "Longueur"})}</th><th><span className="workspace-visually-hidden">{t({nl: "Acties", en: "Actions", de: "Aktionen", fr: "Actions"})}</span></th>
          </tr></thead><tbody>{ordered.map(yacht => { const listing = byYacht.get(yacht.id); return <tr key={yacht.id}>
            <td><Link className="ns-cell-media" href={open(yacht)}><Cover id={yacht.id} size={40} /><span><strong>{yachtTitle(yacht)}</strong><small>{[vesselTypeLabel(yacht.vessel_type, locale), yacht.reference].filter(Boolean).join(" · ")}</small></span></Link></td>
            <td><span className="yd-badges"><AdminStatus value={yacht.status}/>{listingBadge(yacht)}</span></td>
            <td>{listing?.asking_price_minor != null ? formatMoney(listing.asking_price_minor / 100, listing.currency ?? "EUR", intlLocale[locale]) : "—"}</td>
            <td>{yacht.build_year ?? "—"}</td><td>{metres(yacht.loa_cm, locale) ?? "—"}</td>
            <td><button type="button" className="admin-row-link" onClick={() => router.push(open(yacht))}>{t({nl: "Openen", en: "Open", de: "Öffnen", fr: "Ouvrir"})}</button></td>
          </tr>; })}</tbody></table></div>
        : <ul className="yl-grid" data-view={layout}>{ordered.map(yacht => { const listing = byYacht.get(yacht.id); return <li key={yacht.id} className="yl-card ui-rise">
          <Link href={open(yacht)} aria-label={yachtTitle(yacht)}>
            <div className="yl-photo"><Cover id={yacht.id} size={200} fill />
              <span className="yl-badges"><StatusBadge tone={statusTone(yacht.status)}>{term(locale, "listingStatus", yacht.status)}</StatusBadge>{listing && listing.status !== yacht.status && listingBadge(yacht)}</span>
              {listing?.asking_price_minor != null && <span className="yl-price">{formatMoney(listing.asking_price_minor / 100, listing.currency ?? "EUR", intlLocale[locale])}</span>}
            </div>
            <div className="yl-body">
              <h3>{yachtTitle(yacht)}</h3>
              <p>{[yacht.name ? [yacht.make, yacht.model].filter(Boolean).join(" ") : null, vesselTypeLabel(yacht.vessel_type, locale)].filter(Boolean).join(" · ")}</p>
              <div className="yl-specs">
                <span><CalendarDays size={13} aria-hidden="true" />{yacht.build_year ?? "—"}</span>
                <span><Ruler size={13} aria-hidden="true" />{metres(yacht.loa_cm, locale) ?? "—"}{yacht.beam_cm != null && <> × {metres(yacht.beam_cm, locale)}</>}</span>
                <span className="yl-ref">{yacht.reference}</span>
              </div>
            </div>
          </Link>
        </li>; })}</ul>}
        <CursorButtons meta={yachts.result.meta} locale={locale} setCursor={setCursor} />
      </>}</ApiState>
    </section>}
  </>;
}

function Cover({id, size, fill = false}: {id: string; size: number; fill?: boolean}) {
  const cover = useYachtCover(id);
  return <YachtThumb src={cover} size={size} ratio={fill ? 1.6 : 4 / 3} />;
}

export function Dossier({id, locale, editable, reviewer, publisher, onUpdated, initialTab = "core"}: {id: string; locale: Locale; editable: boolean; reviewer: boolean; publisher: boolean; onUpdated: () => void; initialTab?: string}) {
  const path = "/yachts/" + encodeURIComponent(id);
  const t = translator(locale);
  const {scopeQuery, account} = useSession();
  const search = useSearchParams();
  const [tab, setTab] = useState(initialTab);
  const [toast, setToast] = useState(search?.get("saved") === "1" ? t({nl: "Jacht aangemaakt.", en: "Yacht created.", de: "Yacht angelegt.", fr: "Yacht créé."}) : "");
  const state = useApi<Yacht>(path);
  const completeness = useApi<{score_percent: number; missing: Blocker[]}>(path + "/completeness");
  const listings = useApi<ListingRow[]>("/listings?yacht_id=" + encodeURIComponent(id));
  const cover = useYachtCover(id);
  const item = state.result?.data;
  const listing = listingsByYacht(listings.result?.data).get(id);
  const refreshCompleteness = () => { completeness.reload(); onUpdated(); };
  const reload = () => { state.refresh(); refreshCompleteness(); listings.refresh(); };
  const changeTab = (key: string) => {if (key !== tab) state.reload(); setTab(key);};
  const base = `/${locale}/dashboard`;
  const tabs = [["core", t({nl: "Basisadvertentie", en: "Basic details", de: "Basisangaben", fr: "Informations de base"})],
    ["additional", t({nl: "Aanvullende gegevens", en: "Additional details", de: "Weitere Angaben", fr: "Informations complémentaires"})], ["pricing", t({nl: "Prijzen", en: "Pricing", de: "Preise", fr: "Prix"})],
    ["descriptions", t({nl: "Beschrijvingen", en: "Descriptions", de: "Beschreibungen", fr: "Descriptions"})], ["specs", t({nl: "Specificaties", en: "Specifications", de: "Spezifikationen", fr: "Spécifications"})],
    ["media", t({nl: "Media", en: "Media", de: "Medien", fr: "Médias"})], ["languages", t({nl: "Talen", en: "Languages", de: "Sprachen", fr: "Langues"})], ["feeds", t({nl: "Publicatie & feeds", en: "Publication & feeds", de: "Veröffentlichung & Feeds", fr: "Publication & flux"})], ["brochure", t({nl: "Brochure", en: "Brochure", de: "Broschüre", fr: "Brochure"})]] as const;
  const score = completeness.result?.data.score_percent;
  const facts: [string, ReactNode][] = item ? [
    [t({nl: "Bouwjaar", en: "Build year", de: "Baujahr", fr: "Année"}), item.build_year ?? "—"],
    [t({nl: "Lengte", en: "Length", de: "Länge", fr: "Longueur"}), metres(item.loa_cm, locale) ?? "—"],
    [t({nl: "Breedte", en: "Beam", de: "Breite", fr: "Largeur"}), metres(item.beam_cm, locale) ?? "—"],
    [t({nl: "Diepgang", en: "Draft", de: "Tiefgang", fr: "Tirant d’eau"}), metres(item.draft_cm, locale) ?? "—"],
    [t({nl: "Rompmateriaal", en: "Hull", de: "Rumpf", fr: "Coque"}), materialLabel(item.hull_material, locale) ?? "—"],
  ] : [];
  return <div className="ns-dossier-layout">
    {toast && <Toast message={toast} onDone={() => setToast("")} />}
    <ApiState error={state.error} retry={state.reload}>{!item ? <Skeleton rows={5} height={48} /> : <>
      <section className="yd-hero ui-rise" aria-labelledby="yd-title">
        <div className="yd-photo"><YachtThumb src={cover} size={300} ratio={1.4} alt={yachtTitle(item)} />
          <button type="button" className="yd-photo-link" data-leave-form="true" onClick={() => changeTab("media")}><Images size={14} aria-hidden="true" />{t({nl: "Foto’s en documenten", en: "Photos and documents", de: "Fotos und Dokumente", fr: "Photos et documents"})}</button>
        </div>
        <div className="yd-info">
          <div className="yd-top">
            <div>
              <p className="yd-eyebrow">{[item.reference, vesselTypeLabel(item.vessel_type, locale)].filter(Boolean).join(" · ")}</p>
              <h2 id="yd-title">{yachtTitle(item)}</h2>
              <p className="yd-sub">{[item.name ? [item.make, item.model].filter(Boolean).join(" ") : null, item.build_year].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="yd-price"><strong>{listing?.asking_price_minor != null ? formatMoney(listing.asking_price_minor / 100, listing.currency ?? "EUR", intlLocale[locale]) : "—"}</strong><small>{t({nl: "Vraagprijs", en: "Asking price", de: "Preisvorstellung", fr: "Prix demandé"})}</small></div>
          </div>
          <div className="yd-badges">
            <StatusBadge tone={statusTone(item.status)}>{t({nl: "Dossier", en: "Dossier", de: "Dossier", fr: "Dossier"})}: {term(locale, "listingStatus", item.status)}</StatusBadge>
            <StatusBadge tone={listing ? statusTone(listing.status) : "neutral"}>{t({nl: "Advertentie", en: "Listing", de: "Inserat", fr: "Annonce"})}: {listing ? term(locale, "listingStatus", listing.status) : t({nl: "nog geen", en: "none yet", de: "noch keins", fr: "aucune"})}</StatusBadge>
          </div>
          <dl className="yd-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {score != null && <div className="yd-progress"><div><span>{t({nl: "Dossier compleet", en: "Dossier completeness", de: "Dossier vollständig", fr: "Dossier complet"})}</span><strong>{score}%</strong></div><span className="yd-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-label={t({nl: "Dossier compleet", en: "Dossier completeness", de: "Dossier vollständig", fr: "Dossier complet"})}><span style={{width: `${score}%`}} /></span></div>}
          <nav className="yd-links" aria-label={t({nl: "Snel naar", en: "Quick links", de: "Schnellzugriff", fr: "Accès rapide"})}>
            {!editable && account.capabilities.includes("yachts.update") && <Link className="ns-primary" href={`${base}/yachts/${id}/edit`}><Pencil size={14} aria-hidden="true" />{t({nl: "Bewerken", en: "Edit", de: "Bearbeiten", fr: "Modifier"})}</Link>}
            <button type="button" data-leave-form="true" onClick={() => changeTab("media")}><Camera size={14} aria-hidden="true" />{t({nl: "Media", en: "Media", de: "Medien", fr: "Médias"})}</button>
            {account.capabilities.includes("cases.view") && <Link href={`${base}/sales/dossiers?yacht_id=${encodeURIComponent(id)}`}><FolderOpen size={14} aria-hidden="true" />{t({nl: "Aanvragen & dossiers", en: "Enquiries & cases", de: "Anfragen & Vorgänge", fr: "Demandes & dossiers"})}</Link>}
            {account.capabilities.includes("offers.view") && <Link href={`${base}/sales/bids?yacht_id=${encodeURIComponent(id)}`}><Gavel size={14} aria-hidden="true" />{t({nl: "Biedingen", en: "Offers", de: "Angebote", fr: "Offres"})}</Link>}
            {account.capabilities.includes("appointments.view") && listing && <Link href={`${base}/planning?listing=${encodeURIComponent(listing.id)}`}><CalendarDays size={14} aria-hidden="true" />{t({nl: "Afspraken", en: "Appointments", de: "Termine", fr: "Rendez-vous"})}</Link>}
            {account.capabilities.includes("conversations.read") && <Link href={`${base}/messages`}><MessageSquareText size={14} aria-hidden="true" />{t({nl: "Berichten", en: "Messages", de: "Nachrichten", fr: "Messages"})}</Link>}
            {listing && liveListing.includes(listing.status) && listing.active_revision_id !== null && <Link href={listingHref(listing.slug)} target="_blank" rel="noopener"><ExternalLink size={14} aria-hidden="true" />{t({nl: "Openbare pagina", en: "Public page", de: "Öffentliche Seite", fr: "Page publique"})}</Link>}
          </nav>
        </div>
      </section>
      <div className="ns-detail-layout"><section className="workspace-panel ns-detail-main">
      <nav className="workspace-actions ns-section-tabs ns-yacht-editor-tabs" aria-label={t({nl: "Dossieronderdelen", en: "Dossier sections", de: "Dossierbereiche", fr: "Sections du dossier"})}>
        {tabs.map(([key,label], index) => <button type="button" data-leave-form="true" aria-pressed={tab === key} key={key} onClick={() => changeTab(key)}><b aria-hidden="true">{index + 1}</b>{label}</button>)}
      </nav>
      {tab === "core" && editable && <YachtStepOne key={"step1:" + item.version} locale={locale} item={item} listingStatus={listing?.status ?? null} onSaved={() => {setToast(t({nl: "Stap 1 opgeslagen.", en: "Step 1 saved.", de: "Schritt 1 gespeichert.", fr: "Étape 1 enregistrée."})); reload();}} />}
      {(tab === "additional" || (tab === "core" && !editable)) && (editable ? <YachtCoreForm key={tab + ":" + item.version} section="additional" item={item} locale={locale} onAutosaved={refreshCompleteness} onSaved={() => {setToast(t({nl: "Dossier opgeslagen.", en: "Dossier saved.", de: "Dossier gespeichert.", fr: "Dossier enregistré."})); reload();}} /> :
        <dl className="ns-record-grid">{([[t({nl: "Merk en model", en: "Make and model", de: "Marke und Modell", fr: "Marque et modèle"}),[item.make,item.model].filter(Boolean).join(" ")],[t({nl: "Jachtnaam", en: "Yacht name", de: "Yachtname", fr: "Nom du yacht"}),item.name],[t({nl: "Type", en: "Type", de: "Typ", fr: "Type"}),vesselTypeLabel(item.vessel_type, locale)],...facts.map(([label, value]) => [label, value] as [string, ReactNode]),["HIN/CIN",item.hin_cin],[t({nl: "Registratienummer", en: "Registration number", de: "Registriernummer", fr: "Numéro d’immatriculation"}),item.registration_no]] as [string, ReactNode][]).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value ?? "—"}</dd></div>)}</dl>)}
      {tab === "specs" && <DossierAttributes locale={locale} path={path} editable={editable} onChanged={refreshCompleteness} vesselType={item.vessel_type} />}
      {tab === "media" && <><DossierMedia locale={locale} yacht={item} path={path} editable={editable} onChanged={reload} /><DossierRecords locale={locale} path={path} editable={editable} reviewer={reviewer} onChanged={reload} /></>}
      {tab === "core" && reviewer && <YachtAssignments path={path + "/assignments"} locale={locale} />}
      {["pricing", "descriptions", "languages", "feeds", "listings"].includes(tab) && <ListingWorkspace key={tab} section={tab === "feeds" ? "publication" : tab === "listings" ? undefined : tab as "pricing" | "descriptions" | "languages"} locale={locale} yachtId={item.id} editable={editable} reviewer={reviewer} publisher={publisher} scopeQuery={scopeQuery} />}
      {tab === "pricing" && editable && listing && <OfferFloor listingId={listing.id} currency={listing.currency ?? "EUR"} locale={locale} />}
      {tab === "feeds" && editable && <YachtFeeds yachtId={item.id} locale={locale} editing={editable}/>}
      {tab === "brochure" && (listing ? <BrochureActivity listingId={listing.id} locale={locale} /> : <p className="ns-muted">{t({nl: "Er is nog geen advertentie; de brochure ontstaat automatisch bij publicatie.", en: "There is no listing yet; the brochure is created automatically on publication.", de: "Es gibt noch kein Inserat; die Broschüre entsteht automatisch bei Veröffentlichung.", fr: "Il n’y a pas encore d’annonce ; la brochure est créée automatiquement à la publication."})}</p>)}
      </section><aside className="ns-detail-aside">
        <InsightCard title={t({nl: "Nog nodig", en: "Still needed", de: "Noch erforderlich", fr: "Encore nécessaire"})} description={t({nl: "Voor publicatie van de advertentie", en: "Before the listing can be published", de: "Vor der Veröffentlichung des Inserats", fr: "Avant la publication de l’annonce"})}>
          <ApiState error={completeness.error} retry={completeness.reload}>{completeness.result && (completeness.result.data.missing.length ? <Blockers items={completeness.result.data.missing} /> : <p className="ns-muted">{t({nl: "Alles compleet — klaar voor de volgende stap.", en: "Everything is complete — ready for the next step.", de: "Alles vollständig — bereit für den nächsten Schritt.", fr: "Tout est complet — prêt pour l’étape suivante."})}</p>)}</ApiState>
        </InsightCard>
        <InsightCard title={t({nl: "Afmetingen", en: "Dimensions", de: "Abmessungen", fr: "Dimensions"})} description={t({nl: "Vergelijking in meters", en: "Comparison in metres", de: "Vergleich in Metern", fr: "Comparaison en mètres"})}><ValueChart label={t({nl: "Geregistreerde afmetingen (m)", en: "Registered dimensions (m)", de: "Registrierte Abmessungen (m)", fr: "Dimensions enregistrées (m)"})} items={([[t({nl: "Lengte", en: "Length", de: "Länge", fr: "Longueur"}),item.loa_cm],[t({nl: "Breedte", en: "Beam", de: "Breite", fr: "Largeur"}),item.beam_cm],[t({nl: "Diepgang", en: "Draft", de: "Tiefgang", fr: "Tirant d’eau"}),item.draft_cm]] as [string, number | null | undefined][]).filter((entry)=>entry[1]!=null).map(([label,value])=>({label,value:Number(value)/100}))} format={value=>new Intl.NumberFormat(intlLocale[locale],{maximumFractionDigits:1}).format(value)}/></InsightCard>
        <InsightCard title={t({nl: "Dossiergegevens", en: "Record details", de: "Dossierdaten", fr: "Données du dossier"})}>
          <dl className="ns-summary-list"><div><dt>{t({nl: "Referentie", en: "Reference", de: "Referenz", fr: "Référence"})}</dt><dd>{item.reference}</dd></div><div><dt>{t({nl: "Dossierversie", en: "Record version", de: "Version", fr: "Version"})}</dt><dd>{item.version}</dd></div>{item.updated_at && <div><dt>{t({nl: "Laatst bijgewerkt", en: "Last updated", de: "Zuletzt aktualisiert", fr: "Dernière mise à jour"})}</dt><dd>{new Intl.DateTimeFormat(intlLocale[locale], {dateStyle: "medium", timeStyle: "short"}).format(new Date(item.updated_at))}</dd></div>}</dl>
        </InsightCard>
      </aside></div>
    </>}</ApiState>
  </div>;
}

export function YachtCoreForm({locale, item, onSaved, onAutosaved, section = "all"}: {locale: Locale; item?: Yacht; onSaved: (item: Yacht) => void; onAutosaved?: () => void; section?: "all" | "basic" | "additional"}) {
  const t = translator(locale);
  const action = useYachtAction();
  const [dirty, setDirty] = useState(false);
  const [autosave, setAutosave] = useState(true);
  const [editRevision, setEditRevision] = useState(0);
  const [invalid, setInvalid] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const version = useRef(item?.version);
  useUnsavedChanges(dirty, locale);
  const {account} = useSession();
  const thisYear = new Date().getFullYear();
  const limits = {build_year: [1850, thisYear + 1], loa_cm: [100, 20000], beam_cm: [50, 5000], draft_cm: [10, 2000]} as const;
  const rangeMessage = (key: keyof typeof limits) => key === "build_year"
    ? t({nl: `Vul een bouwjaar in tussen ${limits.build_year[0]} en ${limits.build_year[1]}.`, en: `Enter a build year between ${limits.build_year[0]} and ${limits.build_year[1]}.`, de: `Geben Sie ein Baujahr zwischen ${limits.build_year[0]} und ${limits.build_year[1]} ein.`, fr: `Saisissez une année entre ${limits.build_year[0]} et ${limits.build_year[1]}.`})
    : t({nl: `Vul een waarde in centimeters in tussen ${limits[key][0]} en ${limits[key][1]}.`, en: `Enter a value in centimetres between ${limits[key][0]} and ${limits[key][1]}.`, de: `Geben Sie einen Wert in Zentimetern zwischen ${limits[key][0]} und ${limits[key][1]} ein.`, fr: `Saisissez une valeur en centimètres entre ${limits[key][0]} et ${limits[key][1]}.`});
  /** Explain invalid fields in the page language instead of the browser's default. */
  function explain(form: HTMLFormElement) {
    for (const element of Array.from(form.elements)) {
      if (!(element instanceof HTMLInputElement || element instanceof HTMLSelectElement)) continue;
      element.setCustomValidity("");
      if (element.validity.valueMissing) element.setCustomValidity(t({nl: "Dit veld is verplicht.", en: "This field is required.", de: "Dieses Feld ist erforderlich.", fr: "Ce champ est obligatoire."}));
      else if (element instanceof HTMLInputElement && (element.validity.rangeOverflow || element.validity.rangeUnderflow || element.validity.badInput || element.validity.stepMismatch) && element.name in limits) element.setCustomValidity(rangeMessage(element.name as keyof typeof limits));
    }
  }
  async function save(form: HTMLFormElement, automatic = false) {
    explain(form);
    if (action.busy) return;
    if (!form.checkValidity()) {
      if (!automatic) { setInvalid(t({nl: "Controleer de gemarkeerde velden.", en: "Please check the highlighted fields.", de: "Bitte prüfen Sie die markierten Felder.", fr: "Vérifiez les champs signalés."})); form.reportValidity(); }
      return;
    }
    setInvalid("");
    const values = new FormData(form);
    const value = (key: string) => String(values.get(key) ?? "").trim();
    const number = (key: string) => value(key) ? Number(value(key)) : null;
    const scope = account.active_context;
    const complete = { make: value("make"), model: value("model"), name: value("name") || null, vessel_type: value("vessel_type"),
      build_year: number("build_year"), loa_cm: number("loa_cm"), beam_cm: number("beam_cm"), draft_cm: number("draft_cm"),
      hull_material: value("hull_material") || null, hin_cin: value("hin_cin") || null, registration_no: value("registration_no") || null,
      ...(!item && scope.scope_type === "location" && scope.scope_id ? {location_id:scope.scope_id} : {}),
    };
    // PATCH only rendered fields; switching editor sections must not erase other values.
    const body = Object.fromEntries(Object.entries(complete).filter(([key]) => values.has(key) || key === "location_id"));
    await action.run(async () => {
      const {data} = await mutation<Yacht>("/yachts" + (item ? "/" + encodeURIComponent(item.id) : ""), item ? "PATCH" : "POST", body, version.current);
      version.current = data.version;
      setDirty(false); if (automatic) onAutosaved?.(); else onSaved(data);
    });
  }
  function submit(event: FormEvent<HTMLFormElement>) {event.preventDefault(); void save(event.currentTarget);}
  const saveLatest = useEffectEvent(() => {if (formRef.current) void save(formRef.current, true);});
  useEffect(() => {
    if (!item || !autosave || !dirty || action.busy || action.error) return;
    const timer = window.setTimeout(saveLatest, 1200);
    return () => window.clearTimeout(timer);
  }, [item, autosave, dirty, editRevision, action.busy, action.error]);
  const req = <span className="ns-req" aria-hidden="true">*</span>;
  const input = (key: "make" | "model" | "name" | "hin_cin" | "registration_no", label: string, required = false, hint?: string) =>
    <label><span className="ns-label">{label}{required && req}</span><input name={key} maxLength={key === "name" ? 160 : key === "hin_cin" ? 24 : key === "registration_no" ? 64 : 120} defaultValue={item?.[key] ?? ""} required={required} aria-required={required || undefined} placeholder={hint} /></label>;
  const dimensions = ([["build_year", t({nl: "Bouwjaar", en: "Build year", de: "Baujahr", fr: "Année de construction"}), ""], ["loa_cm", t({nl: "Lengte over alles", en: "Length overall", de: "Länge über alles", fr: "Longueur hors tout"}), "cm"], ["beam_cm", t({nl: "Breedte", en: "Beam", de: "Breite", fr: "Largeur"}), "cm"], ["draft_cm", t({nl: "Diepgang", en: "Draft", de: "Tiefgang", fr: "Tirant d’eau"}), "cm"]] as const);
  const saveState = action.busy ? t({nl: "Opslaan…", en: "Saving…", de: "Speichern…", fr: "Enregistrement…"}) : dirty ? t({nl: "Niet-opgeslagen wijzigingen", en: "Unsaved changes", de: "Nicht gespeicherte Änderungen", fr: "Modifications non enregistrées"}) : t({nl: "Alle wijzigingen opgeslagen", en: "All changes saved", de: "Alle Änderungen gespeichert", fr: "Toutes les modifications sont enregistrées"});
  return <form ref={formRef} className="ns-yacht-form" noValidate onSubmit={submit} onInput={event => { if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) event.target.setCustomValidity(""); }} onChange={event => {if (event.target instanceof Element && event.target.hasAttribute("name")) {setDirty(true); setEditRevision(value => value + 1);}}}>
    {item && <label className="ns-autosave"><input type="checkbox" checked={autosave} onChange={event => setAutosave(event.target.checked)}/>{t({nl: "Automatisch opslaan", en: "Autosave", de: "Automatisch speichern", fr: "Enregistrement automatique"})}</label>}
    {section !== "additional" && <fieldset className="ns-field-section" disabled={action.busy}>
      <legend>{t({nl: "Basisgegevens", en: "Basic details", de: "Basisangaben", fr: "Informations de base"})}</legend><p className="ns-section-description">{t({nl: "De belangrijkste gegevens van het jacht. Velden met * zijn verplicht.", en: "The essential details of the yacht. Fields marked * are required.", de: "Die wichtigsten Angaben zur Yacht. Felder mit * sind Pflichtfelder.", fr: "Les informations essentielles du yacht. Les champs marqués * sont obligatoires."})}</p>
      <div className="ns-form-grid">
        {input("make", t({nl: "Merk", en: "Make", de: "Marke", fr: "Marque"}), true, t({nl: "Bijv. Sealord", en: "e.g. Sealord", de: "z. B. Sealord", fr: "ex. Sealord"}))}{input("model", t({nl: "Model", en: "Model", de: "Modell", fr: "Modèle"}), true, t({nl: "Bijv. 34", en: "e.g. 34", de: "z. B. 34", fr: "ex. 34"}))}{input("name", t({nl: "Jachtnaam", en: "Yacht name", de: "Yachtname", fr: "Nom du yacht"}))}
        <label><span className="ns-label">{t({nl: "Type", en: "Type", de: "Typ", fr: "Type"})}{req}</span><Select name="vessel_type" required defaultValue={item?.vessel_type ?? "motor_yacht"}>{vesselTypes.map(type => <option key={type} value={type}>{vesselTypeLabel(type, locale)}</option>)}</Select></label>
      </div>
    </fieldset>}
    {section !== "basic" && <><fieldset className="ns-field-section" disabled={action.busy}>
      <legend>{t({nl: "Afmetingen en bouw", en: "Dimensions and construction", de: "Abmessungen und Bau", fr: "Dimensions et construction"})}</legend><p className="ns-section-description">{t({nl: "Bouwjaar en afmetingen. Maten in centimeters (1.050 cm = 10,5 m).", en: "Build year and dimensions. Measurements in centimetres (1,050 cm = 10.5 m).", de: "Baujahr und Abmessungen. Maße in Zentimetern (1.050 cm = 10,5 m).", fr: "Année et dimensions. Mesures en centimètres (1 050 cm = 10,5 m)."})}</p>
      <div className="ns-form-grid">{dimensions.map(([key,label,unit]) => <label key={key}><span className="ns-label">{label}</span><span className={unit ? "ns-unit" : undefined}><input name={key} type="number" inputMode="numeric" step={1} min={limits[key][0]} max={limits[key][1]} defaultValue={item?.[key] ?? ""} />{unit && <i aria-hidden="true">{unit}</i>}</span></label>)}</div>
    </fieldset>
    <fieldset className="ns-field-section" disabled={action.busy}>
      <legend>{t({nl: "Registratie en materiaal", en: "Registration and material", de: "Registrierung und Material", fr: "Immatriculation et matériau"})}</legend><p className="ns-section-description">{t({nl: "Materiaal en officiële identificatiegegevens.", en: "Construction material and official identification.", de: "Baumaterial und offizielle Kennungen.", fr: "Matériau de construction et identification officielle."})}</p>
      <div className="ns-form-grid">
        <label>{t({nl: "Rompmateriaal", en: "Hull material", de: "Rumpfmaterial", fr: "Matériau de coque"})}<Select name="hull_material" defaultValue={item?.hull_material ?? ""}><option value="">—</option>{hullMaterials.map(value => <option key={value} value={value}>{materialLabel(value, locale)}</option>)}</Select></label>
        {input("hin_cin", "HIN/CIN")}{input("registration_no", t({nl: "Registratienummer", en: "Registration number", de: "Registriernummer", fr: "Numéro d’immatriculation"}))}
      </div>
    </fieldset></>}
    {invalid && <p className="ns-field-error" role="alert">{invalid}</p>}
    <footer className="ns-form-footer" data-dirty={dirty}><span className="ns-save-state" aria-live="polite">{saveState}</span><div className="workspace-actions">
      <Link className="ns-button" href={"/"+locale+"/dashboard/yachts"+(item?"/"+item.id:"")}>{t({nl: "Annuleren", en: "Cancel", de: "Abbrechen", fr: "Annuler"})}</Link>
      <button type="submit" className="ns-primary" disabled={action.busy}>{action.busy ? t({nl: "Opslaan…", en: "Saving…", de: "Speichern…", fr: "Enregistrement…"}) : t({nl: "Dossier opslaan", en: "Save dossier", de: "Dossier speichern", fr: "Enregistrer le dossier"})}</button>
    </div></footer>
    <YachtActionState quiet action={action} locale={locale} reload={item ? () => onSaved(item) : undefined} />
  </form>;
}
