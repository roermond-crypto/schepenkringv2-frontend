"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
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
import { ReferenceMetrics } from "./reference-dashboard";
import { Anchor, CalendarDays, MapPin } from "lucide-react";

type Yacht = {id: string; reference: string; version: number; status: string; make: string; model: string; name: string | null; vessel_type: string;
  build_year?: number | null; loa_cm?: number | null; beam_cm?: number | null; draft_cm?: number | null; hull_material?: string | null;
  hin_cin?: string | null; registration_no?: string | null; location_id: string | null; organization_id: string | null};
const vesselTypes = ["motor_yacht", "sailing_yacht", "sloop", "catamaran", "rib", "tender", "barge", "other"];

export function YachtWorkspace({locale, initialListing}: {locale: Locale; initialListing?: string}) {
  const {account, activeRole, platformAdmin, scopeQuery} = useSession();
  const nl = locale === "nl";
  const review = platformAdmin && account.capabilities.includes("yachts.approve");
  const [mode, setMode] = useState<"dossiers" | "review">(initialListing && review ? "review" : "dossiers");
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState("");
  const [create, setCreate] = useState(false);
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const can = (key: string) => activeRole?.key !== "buyer" && account.capabilities.includes("yachts." + key);
  const params = new URLSearchParams(scopeQuery);
  if (activeRole?.scope_type === "location" && activeRole.scope_id) params.set("location_id", activeRole.scope_id);
  if (q) params.set("q", q);
  if (cursor) params.set("cursor", cursor);
  const yachts = useApi<Yacht[]>(can("view") && mode === "dossiers" ? "/yachts?" + params : null);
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
        {yachts.result && <ReferenceMetrics items={[
          {label:nl ? "Op deze pagina" : "Vessels on this page",value:yachts.result.data.length},
          ...Array.from(new Set(yachts.result.data.map(item=>item.status))).map(status=>({label:status.replaceAll("_"," "),value:yachts.result!.data.filter(item=>item.status===status).length})),
        ]} />}
        <h2>{activeRole?.key === "seller" ? (nl ? "Mijn jachten" : "My yachts") : (nl ? "Jachtdossiers" : "Yacht dossiers")}</h2>
        <form className="workspace-actions" onSubmit={event => {
          event.preventDefault(); setQ(String(new FormData(event.currentTarget).get("q")).trim()); setCursor(null); setSelected("");
        }}><label>{nl ? "Zoek dossier" : "Find dossier"}<input type="search" name="q" maxLength={100} /></label><button>{nl ? "Zoeken" : "Search"}</button></form>
        {can("create") && <button type="button" aria-expanded={create} onClick={() => setCreate(!create)}>{nl ? "Nieuw jachtdossier" : "New yacht dossier"}</button>}
        <div className="workspace-actions reference-registry-tools"><div className="admin-segments" role="group" aria-label={nl ? "Jachtweergave" : "Vessel view"}><button type="button" aria-pressed={layout === "grid"} onClick={()=>setLayout("grid")}>{nl ? "Raster" : "Grid"}</button><button type="button" aria-pressed={layout === "list"} onClick={()=>setLayout("list")}>{nl ? "Lijst" : "List"}</button></div><button type="button" onClick={yachts.reload}>{nl ? "Vernieuwen" : "Refresh"}</button></div>
        {create && <YachtCoreForm locale={locale} onSaved={item => { setSelected(item.id); setCreate(false); yachts.reload(); }} />}
        <ApiState error={yachts.error} retry={yachts.reload}>{yachts.result && <>
          {yachts.result.data.length ? <ul className="reference-yacht-grid" data-view={layout}>{yachts.result.data.map(yacht => <li key={yacht.id} className="reference-yacht-card" data-selected={selected === yacht.id}>
            <div className="reference-yacht-visual"><Anchor size={56} strokeWidth={1} aria-hidden="true"/><span>{yacht.reference}</span><AdminStatus value={yacht.status}/></div>
            <div className="reference-yacht-body"><h3>{yacht.name || [yacht.make, yacht.model].join(" ")}</h3><p>{[yacht.make,yacht.model].filter(Boolean).join(" · ")}</p>
            <dl><div><dt>{nl ? "Afmetingen" : "Dimensions"}</dt><dd>{yacht.loa_cm != null ? `${yacht.loa_cm / 100} m LOA` : "—"}</dd><dd>{yacht.beam_cm != null ? `${yacht.beam_cm / 100} m beam` : "—"}</dd></div><div><dt>{nl ? "Details" : "Details"}</dt><dd><CalendarDays size={12}/>{yacht.build_year ?? "—"}</dd><dd><MapPin size={12}/>{yacht.location_id ? (nl ? "Locatie toegewezen" : "Location assigned") : "—"}</dd></div></dl>
            <button type="button" className="admin-row-link reference-manage-vessel" aria-pressed={selected === yacht.id} onClick={() => setSelected(yacht.id)}>{nl ? "Jacht beheren" : "Manage vessel"} →</button></div>
          </li>)}</ul> : <AdminEmpty>{nl ? "Geen jachten gevonden." : "No yachts found."}</AdminEmpty>}
          <CursorButtons meta={yachts.result.meta} locale={locale} setCursor={(next) => {setCursor(next); setSelected("");}} />
        </>}</ApiState>
      </section>
      {selected && <Dossier key={selected} id={selected} locale={locale} editable={can("update")} reviewer={review} publisher={platformAdmin && can("publish")} onUpdated={yachts.reload} />}
    </>}
  </>;
}

function Dossier({id, locale, editable, reviewer, publisher, onUpdated}: {id: string; locale: Locale; editable: boolean; reviewer: boolean; publisher: boolean; onUpdated: () => void}) {
  const path = "/yachts/" + encodeURIComponent(id);
  const nl = locale === "nl";
  const {scopeQuery} = useSession();
  const [tab, setTab] = useState("core");
  const state = useApi<Yacht>(path);
  const completeness = useApi<{score_percent: number; missing: Blocker[]}>(path + "/completeness");
  const item = state.result?.data;
  const refreshCompleteness = () => { completeness.reload(); onUpdated(); };
  const reload = () => { state.reload(); refreshCompleteness(); };
  const tabs = [["core", nl ? "Identiteit" : "Identity"], ["specs", nl ? "Specificaties" : "Specifications"], ["media", nl ? "Foto’s" : "Photos"],
    ["records", nl ? "Eigendom en documenten" : "Ownership and documents"], ["listings", nl ? "Advertenties" : "Listings"],
    ...(reviewer ? [["assignments", nl ? "Toewijzingen" : "Assignments"]] : [])];
  return <section className="workspace-panel">
    <ApiState error={state.error} retry={state.reload}>{item && <>
      <h2>{item.name || [item.make,item.model].join(" ")} · {item.reference}</h2>
      <ApiState error={completeness.error} retry={completeness.reload}>{completeness.result && <>
        <p>{nl ? "Dossier compleet" : "Dossier completeness"}: {completeness.result.data.score_percent}%</p>
        <Blockers items={completeness.result.data.missing} />
      </>}</ApiState>
      <nav className="workspace-actions" aria-label={nl ? "Dossieronderdelen" : "Dossier sections"}>
        {tabs.map(([key,label]) => <button type="button" aria-pressed={tab === key} key={key} onClick={() => {
          if (["specs","records","assignments"].includes(tab) && key !== tab) state.reload();
          setTab(key);
        }}>{label}</button>)}
      </nav>
      {tab === "core" && (editable ? <YachtCoreForm key={item.version} item={item} locale={locale} onSaved={reload} /> :
        <dl><dt>{nl ? "Merk en model" : "Make and model"}</dt><dd>{item.make} {item.model}</dd><dt>Type</dt><dd>{vesselName(item.vessel_type)}</dd>
          <dt>{nl ? "Bouwjaar" : "Year"}</dt><dd>{item.build_year ?? "—"}</dd><dt>{nl ? "Lengte (cm)" : "Length (cm)"}</dt><dd>{item.loa_cm ?? "—"}</dd></dl>)}
      {tab === "specs" && <DossierAttributes locale={locale} path={path} editable={editable} onChanged={refreshCompleteness} />}
      {tab === "media" && <DossierMedia locale={locale} yacht={item} path={path} editable={editable} onChanged={reload} />}
      {tab === "records" && <DossierRecords locale={locale} path={path} editable={editable} reviewer={reviewer} />}
      {tab === "assignments" && reviewer && <YachtAssignments path={path + "/assignments"} locale={locale} />}
      {tab === "listings" && <ListingWorkspace locale={locale} yachtId={item.id} editable={editable} reviewer={reviewer} publisher={publisher} scopeQuery={scopeQuery} />}
    </>}</ApiState>
  </section>;
}

function YachtCoreForm({locale, item, onSaved}: {locale: Locale; item?: Yacht; onSaved: (item: Yacht) => void}) {
  const nl = locale === "nl";
  const action = useYachtAction();
  const {account} = useSession();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const value = (key: string) => String(values.get(key) ?? "").trim();
    const number = (key: string) => value(key) ? Number(value(key)) : null;
    const scope = account.active_context;
    const body = { make: value("make"), model: value("model"), name: value("name") || null, vessel_type: value("vessel_type"),
      build_year: number("build_year"), loa_cm: number("loa_cm"), beam_cm: number("beam_cm"), draft_cm: number("draft_cm"),
      hull_material: value("hull_material") || null, hin_cin: value("hin_cin") || null, registration_no: value("registration_no") || null,
      ...(!item && scope.scope_type === "location" && scope.scope_id ? {location_id:scope.scope_id} : {}),
    };
    void action.run(async () => {
      const {data} = await mutation<Yacht>("/yachts" + (item ? "/" + encodeURIComponent(item.id) : ""), item ? "PATCH" : "POST", body, item?.version);
      onSaved(data);
    });
  }
  const input = (key: "make" | "model" | "name" | "hin_cin" | "registration_no", label: string, required = false) =>
    <label>{label}<input name={key} defaultValue={item?.[key] ?? ""} required={required} /></label>;
  return <form onSubmit={submit}>
    <fieldset className="workspace-form" disabled={action.busy}>
      <legend>{item ? (nl ? "Dossier bewerken" : "Edit dossier") : (nl ? "Concept aanmaken" : "Create draft")}</legend>
      {input("make", nl ? "Merk" : "Make", true)}{input("model", "Model", true)}{input("name", nl ? "Jachtnaam" : "Yacht name")}
      <label>Type<select name="vessel_type" defaultValue={item?.vessel_type ?? "motor_yacht"}>{vesselTypes.map(type => <option key={type} value={type}>{nl ? vesselName(type) : type.replaceAll("_", " ")}</option>)}</select></label>
      {([["build_year", nl ? "Bouwjaar" : "Build year"], ["loa_cm", nl ? "Lengte (cm)" : "Length (cm)"],
        ["beam_cm", nl ? "Breedte (cm)" : "Beam (cm)"], ["draft_cm", nl ? "Diepgang (cm)" : "Draft (cm)"]] as const).map(([key,label]) =>
        <label key={key}>{label}<input name={key} type="number" min={1} defaultValue={item?.[key] ?? ""} /></label>)}
      <label>{nl ? "Rompmateriaal" : "Hull material"}<select name="hull_material" defaultValue={item?.hull_material ?? ""}>
        <option value="">—</option>{["grp","steel","aluminium","wood","composite","other"].map(value => <option key={value}>{value}</option>)}</select></label>
      {input("hin_cin", "HIN/CIN")}{input("registration_no", nl ? "Registratienummer" : "Registration number")}
      <button>{nl ? "Dossier opslaan" : "Save dossier"}</button>
    </fieldset>
    <YachtActionState action={action} locale={locale} reload={item ? () => onSaved(item) : undefined} />
  </form>;
}
