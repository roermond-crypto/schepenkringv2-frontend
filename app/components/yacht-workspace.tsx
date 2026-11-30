"use client";

import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import { useSectionRouter as useRouter } from "./parent-section";
import { useUnsavedChanges } from "./unsaved-changes";
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { mutation } from "../api-client";
import { vesselName } from "../marketplace";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { Blockers, CursorButtons, useYachtAction, YachtActionState, type Blocker, type Locale } from "./yacht-actions";
import { DossierAttributes } from "./yacht-attributes";
import { YachtAssignments } from "./yacht-assignments";
import { DossierMedia, DossierRecords } from "./yacht-files";
import { ListingWorkspace } from "./yacht-listings";
import { YachtFeeds } from "./yacht-feeds";
import { ReferenceMetrics } from "./reference-dashboard";
import { translate } from "../i18n";
import { term } from "../i18n-terms";
import { Anchor, CalendarDays, MapPin } from "lucide-react";
import { RefreshButton } from "./dashboard-refresh";
import { CountCards, InsightCard, CompletionRing, ValueChart } from "./workspace-insights";

type Yacht = {id: string; reference: string; version: number; status: string; make: string; model: string; name: string | null; vessel_type: string;
  build_year?: number | null; loa_cm?: number | null; beam_cm?: number | null; draft_cm?: number | null; hull_material?: string | null;
  hin_cin?: string | null; registration_no?: string | null; location_id: string | null; organization_id: string | null};
const vesselTypes = ["motor_yacht", "sailing_yacht", "sloop", "catamaran", "rib", "tender", "barge", "other"];

export function YachtWorkspace({locale, initialListing}: {locale: Locale; initialListing?: string}) {
  const router = useRouter();
  const {account, activeRole, platformAdmin, scopeQuery} = useSession();
  const nl = locale === "nl";
  const review = platformAdmin && account.capabilities.includes("yachts.approve");
  const [mode, setMode] = useState<"dossiers" | "review">(initialListing && review ? "review" : "dossiers");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [cursor, setCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState("");
  const [create, setCreate] = useState(false);
  const [layout, setLayout] = useState<"grid" | "list" | "table">("grid");
  const can = (key: string) => activeRole?.key !== "buyer" && account.capabilities.includes("yachts." + key);
  const params = new URLSearchParams(scopeQuery);
  if (activeRole?.scope_type === "location" && activeRole.scope_id) params.set("location_id", activeRole.scope_id);
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  if (cursor) params.set("cursor", cursor);
  const yachts = useApi<Yacht[]>(can("view") && mode === "dossiers" ? "/yachts?" + params : null);
  const ordered = yachts.result?.data.slice().sort((a,b) => sort === "name" ? (a.name || a.make + a.model).localeCompare(b.name || b.make + b.model) : b.id.localeCompare(a.id));
  if (!can("view")) return <AdminEmpty>{nl ? "Geen toegang tot jachtdossiers in deze rol." : "Yacht dossiers aren’t available in this role."}</AdminEmpty>;
  const management = review && mode === "review";
  return <>
    {review && <nav className="workspace-actions" aria-label={nl ? "Jachtbeheer" : "Yacht management"}>
      <button type="button" aria-pressed={!management} onClick={() => setMode("dossiers")}>{nl ? "Dossiers" : "Dossiers"}</button>
      <button type="button" aria-pressed={management} onClick={() => setMode("review")}>{nl ? "Advertenties beoordelen" : "Listing moderation"}</button>
      {account.capabilities.includes("forms.manage") && <Link href={"/" + locale + "/dashboard/admin/forms"}>{nl ? "Jachtvelden beheren" : "Manage yacht fields"}</Link>}
      {account.capabilities.includes("audit.view") && <Link href={"/" + locale + "/dashboard/admin/audit"}>{nl ? "Auditlog" : "Audit log"}</Link>}
    </nav>}
    {management ? <ListingWorkspace locale={locale} editable={can("update")} reviewer={review} publisher={can("publish")} initialListing={initialListing} /> : <>
      <section className="workspace-panel">
        {yachts.result && yachts.result.data.length > 0 && <ReferenceMetrics items={[
          {label:translate(locale,{nl:"Jachten op deze pagina",en:"Yachts on this page",de:"Yachten auf dieser Seite"}),value:yachts.result.data.length},
          ...Array.from(new Set(yachts.result.data.map(item=>item.status))).map(status=>({label:term(locale,"listingStatus",status),value:yachts.result!.data.filter(item=>item.status===status).length})),
        ]} />}
        <h2>{activeRole?.key === "seller" ? (nl ? "Mijn jachten" : "My yachts") : (nl ? "Jachtdossiers" : "Yacht dossiers")}</h2>
        <FilterPanel><form className="workspace-actions" onSubmit={event => {
          event.preventDefault(); setQ(String(new FormData(event.currentTarget).get("q")).trim()); setCursor(null); setSelected("");
        }}><label>{nl ? "Zoek dossier" : "Find dossier"}<input type="search" name="q" maxLength={100} /></label><button>{nl ? "Zoeken" : "Search"}</button></form>
        <div className="workspace-actions"><label>Status<select value={status} onChange={event => {setStatus(event.target.value);setCursor(null);}}><option value="">{nl ? "Alle statussen" : "All statuses"}</option>{["draft","active","archived"].map(value => <option key={value} value={value}>{term(locale,"listingStatus",value)}</option>)}</select></label><label>{nl ? "Sorteer deze pagina" : "Sort this page"}<select value={sort} onChange={event => setSort(event.target.value)}><option value="newest">{nl ? "Nieuwste" : "Newest"}</option><option value="name">{nl ? "Naam" : "Name"}</option></select></label></div></FilterPanel>
        <div className="workspace-actions reference-registry-tools"><div className="admin-segments" role="group" aria-label={nl ? "Jachtweergave" : "Vessel view"}><button type="button" aria-pressed={layout === "grid"} onClick={()=>setLayout("grid")}>{nl ? "Raster" : "Grid"}</button><button type="button" aria-pressed={layout === "list"} onClick={()=>setLayout("list")}>{nl ? "Lijst" : "List"}</button><button type="button" aria-pressed={layout === "table"} onClick={()=>setLayout("table")}>{nl ? "Tabel" : "Table"}</button></div><RefreshButton locale={locale} onRefresh={yachts.reload}/></div>
        {create && <YachtCoreForm locale={locale} onSaved={item => { setSelected(item.id); setCreate(false); yachts.reload(); }} />}
        <ApiState error={yachts.error} retry={yachts.reload}>{yachts.result && <>
          {yachts.result.data.length && layout === "table" ? <div className="workspace-table"><table className="admin-table"><thead><tr><th>{nl ? "Jacht" : "Vessel"}</th><th>{nl ? "Referentie" : "Reference"}</th><th>Status</th><th>{nl ? "Bouwjaar" : "Year"}</th><th>{nl ? "Lengte" : "Length"}</th><th>{nl ? "Acties" : "Actions"}</th></tr></thead><tbody>{ordered!.map(yacht => <tr key={yacht.id}><td>{yacht.name || [yacht.make, yacht.model].join(" ")}</td><td>{yacht.reference}</td><td><AdminStatus value={yacht.status}/></td><td>{yacht.build_year ?? "—"}</td><td>{yacht.loa_cm == null ? "—" : `${yacht.loa_cm / 100} m`}</td><td><button type="button" className="admin-row-link" aria-pressed={selected === yacht.id} onClick={()=>router.push(`/${locale}/dashboard/yachts/${yacht.id}`)}>{nl ? "Jacht beheren" : "Manage vessel"}</button></td></tr>)}</tbody></table></div> : yachts.result.data.length ? <ul className="reference-yacht-grid" data-view={layout}>{ordered!.map(yacht => <li key={yacht.id} className="reference-yacht-card" data-selected={selected === yacht.id}>
            <div className="reference-yacht-visual"><Anchor size={56} strokeWidth={1} aria-hidden="true"/><span>{yacht.reference}</span><AdminStatus value={yacht.status}/></div>
            <div className="reference-yacht-body"><h3>{yacht.name || [yacht.make, yacht.model].join(" ")}</h3><p>{[yacht.make,yacht.model].filter(Boolean).join(" · ")}</p>
            <dl><div><dt>{nl ? "Afmetingen" : "Dimensions"}</dt><dd>{yacht.loa_cm != null ? `${yacht.loa_cm / 100} m LOA` : "—"}</dd><dd>{yacht.beam_cm != null ? `${yacht.beam_cm / 100} m beam` : "—"}</dd></div><div><dt>{nl ? "Details" : "Details"}</dt><dd><CalendarDays size={12}/>{yacht.build_year ?? "—"}</dd><dd><MapPin size={12}/>{yacht.location_id ? (nl ? "Locatie toegewezen" : "Location assigned") : "—"}</dd></div></dl>
            <button type="button" className="admin-row-link reference-manage-vessel" aria-pressed={selected === yacht.id} onClick={() => router.push(`/${locale}/dashboard/yachts/${yacht.id}`)}>{nl ? "Jacht beheren" : "Manage vessel"} →</button></div>
          </li>)}</ul> : <AdminEmpty>{nl ? "Geen jachten gevonden." : "No yachts found."}</AdminEmpty>}
          <CursorButtons meta={yachts.result.meta} locale={locale} setCursor={(next) => {setCursor(next); setSelected("");}} />
        </>}</ApiState>
      </section>
      {selected && <Dossier key={selected} id={selected} locale={locale} editable={can("update")} reviewer={review} publisher={platformAdmin && can("publish")} onUpdated={yachts.reload} />}
    </>}
  </>;
}

export function Dossier({id, locale, editable, reviewer, publisher, onUpdated, initialTab = "core"}: {id: string; locale: Locale; editable: boolean; reviewer: boolean; publisher: boolean; onUpdated: () => void; initialTab?: string}) {
  const path = "/yachts/" + encodeURIComponent(id);
  const nl = locale === "nl";
  const {scopeQuery} = useSession();
  const [tab, setTab] = useState(initialTab);
  const [saved, setSaved] = useState(false);
  const state = useApi<Yacht>(path);
  const completeness = useApi<{score_percent: number; missing: Blocker[]}>(path + "/completeness");
  const item = state.result?.data;
  const refreshCompleteness = () => { completeness.reload(); onUpdated(); };
  const reload = () => { state.refresh(); refreshCompleteness(); };
  const changeTab = (key: string) => {if (key !== tab) state.reload(); setTab(key);};
  const tabs = [["core", nl ? "Basisadvertentie" : "Basic advertisement details"],
    ["additional", nl ? "Aanvullende jachtgegevens" : "Additional yacht details"], ["pricing", nl ? "Prijzen" : "Pricing"],
    ["descriptions", nl ? "Beschrijvingen" : "Descriptions"], ["specs", nl ? "Volledige specificaties" : "Complete specifications"],
    ["media", "Media"], ["languages", nl ? "Talen" : "Languages"], ["feeds", nl ? "Publicatie & feeds" : "Publication & feeds"]];
  return <div className="ns-dossier-layout">
    {saved && <p role="status">{nl ? "Opgeslagen." : "Saved."}</p>}
    <ApiState error={state.error} retry={state.reload}>{item && <>
      <CountCards items={[
        {label:nl?"Bouwjaar":"Build year",value:item.build_year??"—",hint:[item.make,item.model].join(" "),icon:"calendar"},
        {label:nl?"Lengte over alles":"Length overall",value:item.loa_cm==null?"—":`${item.loa_cm/100} m`,hint:nl?"Geregistreerde afmetingen":"Registered dimensions",icon:"length"},
        {label:nl?"Dossier compleet":"Dossier completeness",value:completeness.result?`${completeness.result.data.score_percent}%`:"—",hint:nl?"Verplichte dossiercontroles":"Required dossier checks",icon:"complete"},
        {label:nl?"Open controlepunten":"Outstanding checks",value:completeness.result?.data.missing.length,hint:nl?"Benodigde dossiergegevens":"Required dossier information",icon:"records"},
      ]}/>
      <div className="ns-detail-layout"><section className="workspace-panel ns-detail-main">
      <header className="ns-record-head"><div><span className="ns-record-reference">{item.reference}</span><h2>{item.name || [item.make,item.model].join(" ")}</h2></div><AdminStatus value={item.status}/></header>
      <ApiState error={completeness.error} retry={completeness.reload}>{completeness.result && <>
        <div className="ns-record-progress"><span>{nl ? "Dossier compleet" : "Dossier completeness"}<strong>{completeness.result.data.score_percent}%</strong></span><progress aria-label={nl ? "Dossier compleet" : "Dossier completeness"} max={100} value={completeness.result.data.score_percent}/></div>
        <Blockers items={completeness.result.data.missing} />
      </>}</ApiState>
      <nav className="workspace-actions ns-section-tabs ns-yacht-editor-tabs" aria-label={nl ? "Dossieronderdelen" : "Dossier sections"}>
        {tabs.map(([key,label]) => <button type="button" data-leave-form="true" aria-pressed={tab === key} key={key} onClick={() => {
          changeTab(key);
        }}>{label}</button>)}
      </nav>
      {["core", "additional"].includes(tab) && (editable ? <YachtCoreForm key={tab + ":" + item.version} section={tab === "core" ? "basic" : "additional"} item={item} locale={locale} onAutosaved={refreshCompleteness} onSaved={() => {setSaved(true); reload();}} /> :
        <dl className="ns-record-grid">{[[nl ? "Merk en model" : "Make and model",item.make+" "+item.model],["Type",vesselName(item.vessel_type)],[nl ? "Bouwjaar" : "Year",item.build_year],[nl ? "Lengte" : "Length",item.loa_cm==null?null:item.loa_cm/100+" m"],[nl ? "Breedte" : "Beam",item.beam_cm==null?null:item.beam_cm/100+" m"],[nl ? "Diepgang" : "Draft",item.draft_cm==null?null:item.draft_cm/100+" m"],["HIN/CIN",item.hin_cin],[nl ? "Registratienummer" : "Registration number",item.registration_no]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value??"—"}</dd></div>)}</dl>)}
      {tab === "specs" && <DossierAttributes locale={locale} path={path} editable={editable} onChanged={refreshCompleteness} />}
      {tab === "media" && <><DossierMedia locale={locale} yacht={item} path={path} editable={editable} onChanged={reload} /><DossierRecords locale={locale} path={path} editable={editable} reviewer={reviewer} onChanged={reload} /></>}
      {tab === "core" && reviewer && <YachtAssignments path={path + "/assignments"} locale={locale} />}
      {["pricing", "descriptions", "languages", "feeds", "listings"].includes(tab) && <ListingWorkspace key={tab} section={tab === "feeds" ? "publication" : tab === "listings" ? undefined : tab as "pricing" | "descriptions" | "languages"} locale={locale} yachtId={item.id} editable={editable} reviewer={reviewer} publisher={publisher} scopeQuery={scopeQuery} />}
      {tab === "feeds" && editable && <YachtFeeds yachtId={item.id} locale={locale} editing={editable}/>}
      </section><aside className="ns-detail-aside">
        <InsightCard title={nl?"Dossieroverzicht":"Dossier overview"} description={nl?"Gereed voor de volgende stap":"Ready for the next step"}>
          {completeness.result?<CompletionRing value={completeness.result.data.score_percent} label={nl?"Volledigheid":"Completeness"} description={nl?"Gebaseerd op de verplichte dossiergegevens.":"Based on the required dossier information."}/>:<p className="ns-muted">{nl?"Volledigheid wordt geladen…":"Loading completeness…"}</p>}
          <dl className="ns-summary-list"><div><dt>{nl?"Referentie":"Reference"}</dt><dd>{item.reference}</dd></div><div><dt>{nl?"Dossierversie":"Record version"}</dt><dd>{item.version}</dd></div><div><dt>Type</dt><dd>{vesselName(item.vessel_type)}</dd></div></dl>
        </InsightCard>
        <InsightCard title={nl?"Afmetingen":"Dimensions"} description={nl?"Vergelijking in meters":"Comparison in metres"}><ValueChart label={nl?"Geregistreerde afmetingen (m)":"Registered dimensions (m)"} items={[[nl?"Lengte":"Length",item.loa_cm],[nl?"Breedte":"Beam",item.beam_cm],[nl?"Diepgang":"Draft",item.draft_cm]].filter((entry)=>entry[1]!=null).map(([label,value])=>({label:String(label),value:Number(value)/100}))} format={value=>new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(value)}/></InsightCard>
        <InsightCard title={nl?"Dossieronderdelen":"Dossier sections"}><div className="ns-quick-links">{tabs.filter(([key])=>key!==tab).map(([key,label])=><button type="button" data-leave-form="true" key={key} aria-label={(nl?"Open onderdeel: ":"Open section: ")+label} onClick={()=>changeTab(key)}>{label}<span aria-hidden="true">→</span></button>)}</div></InsightCard>
      </aside></div>
    </>}</ApiState>
  </div>;
}

export function YachtCoreForm({locale, item, onSaved, onAutosaved, section = "all"}: {locale: Locale; item?: Yacht; onSaved: (item: Yacht) => void; onAutosaved?: () => void; section?: "all" | "basic" | "additional"}) {
  const nl = locale === "nl";
  const action = useYachtAction();
  const [dirty, setDirty] = useState(false);
  const [autosave, setAutosave] = useState(true);
  const [editRevision, setEditRevision] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const version = useRef(item?.version);
  useUnsavedChanges(dirty, nl);
  const {account} = useSession();
  async function save(form: HTMLFormElement, automatic = false) {
    if (action.busy || !form.checkValidity()) return;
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
  const input = (key: "make" | "model" | "name" | "hin_cin" | "registration_no", label: string, required = false) =>
    <label>{label}<input name={key} maxLength={key === "name" ? 160 : key === "hin_cin" ? 24 : key === "registration_no" ? 64 : 120} defaultValue={item?.[key] ?? ""} required={required} /></label>;
  const dimensions = ([["build_year", nl ? "Bouwjaar" : "Build year"], ["loa_cm", nl ? "Lengte (cm)" : "Length (cm)"], ["beam_cm", nl ? "Breedte (cm)" : "Beam (cm)"], ["draft_cm", nl ? "Diepgang (cm)" : "Draft (cm)"]] as const);
  const limits = {build_year: [1850, new Date().getFullYear() + 1], loa_cm: [100, 20000], beam_cm: [50, 5000], draft_cm: [10, 2000]};
  return <form ref={formRef} className="ns-yacht-form" onSubmit={submit} onChange={event => {if (event.target instanceof Element && event.target.hasAttribute("name")) {setDirty(true); setEditRevision(value => value + 1);}}}>
    {item && <label className="ns-autosave"><input type="checkbox" checked={autosave} onChange={event => setAutosave(event.target.checked)}/>{translate(locale, {nl: "Automatisch opslaan", en: "Autosave", de: "Automatisch speichern"})}</label>}
    {section !== "additional" && <fieldset className="ns-field-section" disabled={action.busy}>
      <legend>{nl ? "Basisgegevens" : "Basic details"}</legend><p className="ns-section-description">{nl?"De belangrijkste gegevens van je jacht.":"The essential details of your yacht."}</p>
      <div className="ns-form-grid">
        {input("make", nl ? "Merk" : "Make", true)}{input("model", "Model", true)}{input("name", nl ? "Jachtnaam" : "Yacht name")}
        <label>Type<select name="vessel_type" defaultValue={item?.vessel_type ?? "motor_yacht"}>{vesselTypes.map(type => <option key={type} value={type}>{nl ? vesselName(type) : type.replaceAll("_", " ")}</option>)}</select></label>
      </div>
    </fieldset>}
    {section !== "basic" && <><fieldset className="ns-field-section" disabled={action.busy}>
      <legend>{nl ? "Afmetingen en bouw" : "Dimensions and construction"}</legend><p className="ns-section-description">{nl?"Bouwjaar en afmetingen in centimeters.":"Build year and dimensions in centimetres."}</p>
      <div className="ns-form-grid">{dimensions.map(([key,label]) => <label key={key}>{label}<input name={key} type="number" step={1} min={limits[key][0]} max={limits[key][1]} defaultValue={item?.[key] ?? ""} /></label>)}</div>
    </fieldset>
    <fieldset className="ns-field-section" disabled={action.busy}>
      <legend>{nl ? "Registratie en materiaal" : "Registration and material"}</legend><p className="ns-section-description">{nl?"Materiaal en officiële identificatiegegevens.":"Construction material and official identification."}</p>
      <div className="ns-form-grid">
        <label>{nl ? "Rompmateriaal" : "Hull material"}<select name="hull_material" defaultValue={item?.hull_material ?? ""}><option value="">—</option>{["grp","steel","aluminium","wood","composite","other"].map(value => <option key={value}>{value}</option>)}</select></label>
        {input("hin_cin", "HIN/CIN")}{input("registration_no", nl ? "Registratienummer" : "Registration number")}
      </div>
    </fieldset></>}
    <footer className="ns-form-footer"><span className="ns-muted">{nl ? "Merk en model zijn verplicht." : "Make and model are required."}</span><div className="workspace-actions">
      <Link className="ns-button" href={"/"+locale+"/dashboard/yachts"+(item?"/"+item.id:"")}>{nl ? "Annuleren" : "Cancel"}</Link>
      <button type="submit" className="ns-primary" disabled={action.busy}>{action.busy ? (nl ? "Opslaan…" : "Saving…") : (nl ? "Dossier opslaan" : "Save dossier")}</button>
    </div></footer>
    <YachtActionState action={action} locale={locale} reload={item ? () => onSaved(item) : undefined} />
  </form>;
}
