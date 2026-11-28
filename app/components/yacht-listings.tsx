"use client";

import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { mutation } from "../api-client";
import { labelFor, listingHref, money, type Spec } from "../marketplace";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { ListingPresentation, type ListingPresentationData } from "./listing-presentation";
import { ListingFeeds } from "./yacht-feeds";
import "../nl/yacht-market.css";
import { Blockers, CursorButtons, pretty, useYachtAction, YachtActionState, type Blocker, type Locale } from "./yacht-actions";

type Listing = {id: string; yacht_id: string; version: number; status: string; title: string; slug: string; locale: string; description: string | null;
  asking_price_minor: number | null; currency: string | null; location_public: string | null; active_revision_id: string | null;
  review: {revision_id: string; approval_status: string; reason: string | null} | null; publication_blockers?: Blocker[]};
type Snapshot = {listing: Record<string, unknown>; yacht: Record<string, unknown>; specifications: Spec[];
  media: {media_asset_id: string; usage: string}[]};
type Revision = {id: string; revision_no: number; approval_status: string; reason: string | null; is_active: boolean; snapshot: Snapshot};
const live = ["published", "reserved", "sold"];
const editableStatuses = ["draft", "needs_changes", "approved", "published", "paused", "reserved"];
type EditorSection = "pricing" | "descriptions" | "languages" | "publication";

export function ListingWorkspace({locale, yachtId, editable, reviewer, publisher, scopeQuery, initialListing, section}: {
  locale: Locale; yachtId?: string; editable: boolean; reviewer: boolean; publisher: boolean; scopeQuery?: string; initialListing?: string; section?: EditorSection;
}) {
  const nl = locale === "nl";
  const [status, setStatus] = useState(yachtId ? "" : "submitted");
  const [cursor, setCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState(initialListing ?? "");
  const [create, setCreate] = useState(false);
  const params = new URLSearchParams(scopeQuery);
  if (yachtId) params.set("yacht_id", yachtId);
  if (status) params.set("status", status);
  if (cursor) params.set("cursor", cursor);
  const listings = useApi<Listing[]>("/listings?" + params);
  return <section className="workspace-panel">
    <h2>{yachtId ? (nl ? "Advertenties voor dit jacht" : "Listings for this yacht") : (nl ? "Advertentiebeheer" : "Listing moderation")}</h2>
    {!yachtId && <FilterPanel><label>Status<select value={status} onChange={event => {setStatus(event.target.value);setCursor(null);setSelected("");}}>
      <option value="">{nl ? "Alle statussen" : "All statuses"}</option>
      {["draft","submitted","needs_changes","approved","published","paused","reserved","sold","archived"].map(value => <option key={value} value={value}>{pretty(value)}</option>)}
    </select></label></FilterPanel>}
    {yachtId && editable && <button type="button" aria-expanded={create} onClick={() => setCreate(!create)}>{nl ? "Nieuwe advertentie" : "New listing"}</button>}
    {create && yachtId && <ListingForm locale={locale} yachtId={yachtId} onSaved={listing => {setSelected(listing.id);setCreate(false);listings.reload();}} />}
    <ApiState error={listings.error} retry={listings.reload}>{listings.result && <>
      {listings.result.data.length ? <ul>{listings.result.data.map(row => <li key={row.id}>
        <button type="button" className="admin-row-link" aria-pressed={selected === row.id} onClick={() => setSelected(row.id)}>{row.title}</button> <AdminStatus value={row.status} />
        {row.status !== "submitted" && row.review?.approval_status === "pending" && <span> · {nl ? "Revisie in beoordeling" : "Revision in review"}</span>}
      </li>)}</ul> : <AdminEmpty>{nl ? "Geen advertenties gevonden." : "No listings found."}</AdminEmpty>}
      <CursorButtons meta={listings.result.meta} setCursor={next => {setCursor(next);setSelected("");}} locale={locale} />
    </>}</ApiState>
    {selected && <ListingDetails key={selected} id={selected} section={section} locale={locale} editable={editable} reviewer={reviewer} publisher={publisher} onChanged={listings.refresh} />}
  </section>;
}

function ListingForm({item, yachtId, locale, onSaved, reload, section}: {item?: Listing; yachtId: string; locale: Locale; onSaved:(listing: Listing) => void; reload?: () => void; section?: EditorSection}) {
  const nl = locale === "nl";
  const action = useYachtAction();
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    void action.run(async () => {
      const body = {
        ...(data.has("title") ? {title: value("title"), description: value("description") || null, location_public: value("location") || null} : {}),
        ...(data.has("price") ? {asking_price_minor: value("price") ? Math.round(Number(value("price")) * 100) : null, currency: value("price") ? value("currency") : null} : {}),
        ...(data.has("locale") ? {locale: value("locale")} : {}), ...(!item ? {yacht_id:yachtId} : {})};
      const result = await mutation<Listing>("/listings" + (item ? "/" + encodeURIComponent(item.id) : ""), item ? "PATCH" : "POST", body, item?.version);
      onSaved(result.data);
    });
  }
  return <form onSubmit={save}><fieldset className="workspace-form" disabled={action.busy}>
    <legend>{item ? (nl ? "Advertentie bewerken" : "Edit listing") : (nl ? "Conceptadvertentie" : "Draft listing")}</legend>
    {(!section || section === "descriptions") && <><label>{nl ? "Titel" : "Title"}<input name="title" required minLength={3} maxLength={160} defaultValue={item?.title ?? ""} /></label>
    <label>{nl ? "Omschrijving" : "Description"}<textarea name="description" maxLength={10000} defaultValue={item?.description ?? ""} /></label>
    <label>{nl ? "Openbare regio" : "Public region"}<input name="location" maxLength={120} defaultValue={item?.location_public ?? ""} /></label></>}
    {(!section || section === "pricing") && <><label>{nl ? "Vraagprijs" : "Asking price"}<input name="price" type="number" min="0.01" step="0.01" defaultValue={item?.asking_price_minor != null ? item.asking_price_minor / 100 : ""} /></label>
    <label>{nl ? "Valuta" : "Currency"}<select name="currency" defaultValue={item?.currency ?? "EUR"}>{["EUR","GBP","USD","CHF"].map(currency => <option key={currency}>{currency}</option>)}</select></label></>}
    {(!section || section === "languages") && <label>{nl ? "Advertentietaal" : "Listing language"}<select name="locale" defaultValue={item?.locale ?? locale}>{["nl", "en", "de"].map(code => <option key={code} value={code}>{code.toUpperCase()}</option>)}</select></label>}
    <button>{nl ? "Advertentie opslaan" : "Save listing"}</button>
  </fieldset><YachtActionState action={action} locale={locale} reload={reload} /></form>;
}

function ListingDetails({id, locale, editable, reviewer, publisher, onChanged, section}: {id: string; locale: Locale; editable: boolean; reviewer: boolean; publisher: boolean; onChanged: () => void; section?: EditorSection}) {
  const nl = locale === "nl";
  const path = "/listings/" + encodeURIComponent(id);
  const state = useApi<Listing>(path);
  const [showHistory, setShowHistory] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const history = useApi<Revision[]>(showHistory ? path + "/revisions" : null);
  const action = useYachtAction();
  const item = state.result?.data;
  const reload = () => { state.reload(); if (showHistory) history.reload(); onChanged(); };
  return <div className="workspace-panel">
    <ApiState error={state.error} retry={state.reload}>{item && <>
      <h3>{item.title} <AdminStatus value={item.status} /></h3>
      {item.status === "published" && editable && <Link href={`/${locale}/dashboard/video-studio?listing=${item.id}`}>AI Video Studio</Link>}
      <p>{money(item.asking_price_minor,item.currency) ?? "—"} {item.location_public && " · " + item.location_public}</p>
      {item.review?.reason && <p>{item.review.reason}</p>}
      {item.publication_blockers?.length ? <><h4>{nl ? "Nog nodig voor publicatie" : "Before publishing"}</h4><Blockers items={item.publication_blockers} /></> : null}
      {live.includes(item.status) && item.active_revision_id && <Link href={listingHref(item.slug)}>{nl ? "Bekijk gepubliceerde advertentie" : "View published listing"}</Link>}
      {section === "languages" && <p>{nl ? "De advertentietaal bepaalt de taal van deze advertentie; tekst wordt niet automatisch vertaald." : "The listing language identifies this advertisement’s content; changing it does not translate text."}</p>}
      {section !== "publication" && editable && editableStatuses.includes(item.status) && item.review?.approval_status !== "pending" &&
        <ListingForm key={item.version} section={section} locale={locale} item={item} yachtId={item.yacht_id} onSaved={reload} reload={reload} />}
      {(!section || section === "publication") && <ListingTransitions item={item} locale={locale} editable={editable} reviewer={reviewer} publisher={publisher} action={action} run={(endpoint, reason) => {
        void action.run(async () => { await mutation(path + "/" + endpoint, "POST", reason ? {reason} : {}, item.version); reload(); });
      }} />}
      <YachtActionState action={action} locale={locale} reload={reload} />
      {!section && editable && <ListingFeeds key={item.version} listingId={item.id} status={item.status} locale={locale} editable={editable}/>}
      <button type="button" aria-expanded={showPreview} onClick={() => setShowPreview(!showPreview)}>{nl ? "Advertentievoorbeeld" : "Preview listing"}</button>
      {showPreview && <ListingPreview key={item.version} path={path} locale={locale} />}
      <button type="button" aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)}>{nl ? "Revisies bekijken" : "View revisions"}</button>
      {showHistory && <ApiState error={history.error} retry={history.reload}>{history.result && <RevisionHistory revisions={history.result.data} item={item} locale={locale} />}</ApiState>}
    </>}</ApiState>
  </div>;
}

function ListingPreview({path, locale, revisionId}: {path: string; locale: Locale; revisionId?: string}) {
  const preview = useApi<ListingPresentationData>(path + "/preview" + (revisionId ? "?revision_id=" + encodeURIComponent(revisionId) : ""));
  return <section className="yacht-market" aria-label={locale === "nl" ? "Privé advertentievoorbeeld" : "Private listing preview"}>
    <p role="status">{locale === "nl" ? "Privévoorbeeld — alleen openbare advertentiegegevens. Dit voorbeeld publiceert geen wijzigingen." : "Private preview — public listing fields only. This preview does not publish changes."}</p>
    <ApiState error={preview.error} retry={preview.reload}>{preview.result && <ListingPresentation data={preview.result.data} preview />}</ApiState>
  </section>;
}

function ListingTransitions({item, locale, editable, reviewer, publisher, action, run}: {
  item: Listing; locale: Locale; editable: boolean; reviewer: boolean; publisher: boolean; action: ReturnType<typeof useYachtAction>; run:(endpoint:string, reason:string) => void;
}) {
  const nl = locale === "nl";
  const pending = item.review?.approval_status === "pending";
  const actions: [string, string][] = [];
  if (editable && !pending && ["draft","needs_changes","published","paused"].includes(item.status)) actions.push(["submit",nl ? "Indienen" : "Submit for review"]);
  if (reviewer && pending) actions.push(["approve",nl ? "Goedkeuren" : "Approve"],["reject",nl ? "Wijzigingen vragen" : "Request changes"]);
  if (publisher && item.review?.approval_status === "approved" && item.review.revision_id !== item.active_revision_id && ["approved","published","paused"].includes(item.status)) actions.push(["publish",nl ? "Publiceren" : "Publish"]);
  if (editable && ["published","reserved"].includes(item.status)) actions.push(["pause",nl ? "Pauzeren" : "Pause"]);
  if (publisher && item.status === "published") actions.push(["reserve",nl ? "Reserveren" : "Reserve"]);
  if (publisher && ["published","paused","reserved"].includes(item.status)) actions.push(["mark-sold",nl ? "Markeren als verkocht" : "Mark sold"]);
  if (editable && item.status !== "archived") actions.push(["archive",nl ? "Archiveren" : "Archive"]);
  if (!actions.length) return null;
  return <form onSubmit={event => {
    event.preventDefault();
    const form = event.currentTarget;
    const endpoint = String(new FormData(form).get("transition"));
    const reason = String(new FormData(form).get("reason") ?? "").trim();
    if (!actions.some(([key]) => key === endpoint)) return;
    if (["reject","approve"].includes(endpoint) && reason.length < 3) {
      const reasonField = form.elements.namedItem("reason") as HTMLInputElement;
      reasonField.setCustomValidity(nl ? "Geef een reden op." : "Enter a review reason."); reasonField.reportValidity(); return;
    }
    run(endpoint, reason);
  }}><fieldset className="workspace-form" disabled={action.busy}>
    <legend>{nl ? "Advertentiestatus" : "Listing status"}</legend>
    <label>{nl ? "Actie" : "Action"}<select name="transition" required><option value="">—</option>{actions.map(([key,label]) => <option value={key} key={key}>{label}</option>)}</select></label>
    <label>{nl ? "Reden (verplicht bij beoordeling)" : "Reason (required for review)"}<input name="reason" maxLength={500} minLength={3} onChange={event => event.currentTarget.setCustomValidity("")} /></label>
    <button>{nl ? "Uitvoeren" : "Apply action"}</button>
  </fieldset></form>;
}

function revisionFacts(revision: Revision, locale: Locale) {
  const map = new Map<string, string>();
  const record = (key: string, value: unknown) => map.set(key, value == null ? "—" : typeof value === "string" ? value : JSON.stringify(value));
  for (const [key,value] of Object.entries(revision.snapshot.listing)) record(pretty(key), value);
  for (const [key,value] of Object.entries(revision.snapshot.yacht)) record(pretty(key), value);
  for (const section of revision.snapshot.specifications) {
    const rows = [...new Set(section.fields.map(field => field.repeat_instance_key).filter(Boolean))];
    for (const field of section.fields) {
      const row = field.repeat_instance_key ? " " + (rows.indexOf(field.repeat_instance_key) + 1) : "";
      record(labelFor(section.label_i18n,locale,section.section_key) + row + " / " + labelFor(field.label_i18n,locale,field.field_key), field.unknown ? (locale === "nl" ? "Onbekend" : "Unknown") : field.value);
    }
  }
  revision.snapshot.media.forEach((media,index) => record("Foto " + (index + 1), pretty(media.usage) + " · " + media.media_asset_id));
  return map;
}

function RevisionHistory({revisions,item,locale}: {revisions: Revision[]; item: Listing; locale: Locale}) {
  const nl = locale === "nl";
  const [previewRevision, setPreviewRevision] = useState<string | null>(null);
  return <>
    <h4>{nl ? "Werkversie" : "Working copy"}</h4><p>{item.title}</p>{item.description && <p style={{whiteSpace:"pre-line"}}>{item.description}</p>}
    <h4>{nl ? "Revisies" : "Revisions"}</h4>
    {!revisions.length && <p>{nl ? "Er zijn nog geen ingediende revisies." : "No revisions have been submitted."}</p>}
    {revisions.map((revision,index) => {
      const after = revisionFacts(revision,locale);
      const previous = revisions[index + 1];
      const before = previous ? revisionFacts(previous,locale) : new Map<string,string>();
      const changes = Array.from(new Set([...Array.from(before.keys()),...Array.from(after.keys())])).filter(key => before.get(key) !== after.get(key));
      return <details key={revision.id}><summary>#{revision.revision_no} · {revision.approval_status}{revision.is_active && (nl ? " · Gepubliceerd" : " · Published")}</summary>
        {revision.reason && <p>{revision.reason}</p>}
        <button type="button" aria-expanded={previewRevision === revision.id} onClick={() => setPreviewRevision(previewRevision === revision.id ? null : revision.id)}>{nl ? "Deze revisie bekijken" : "Preview this revision"}</button>
        {previewRevision === revision.id && <ListingPreview path={"/listings/" + encodeURIComponent(item.id)} locale={locale} revisionId={revision.id} />}
        {changes.length ? <dl>{changes.map(key => <div key={key}><dt>{key}</dt><dd>{previous ? <>{before.get(key) ?? "—"} → </> : null}{after.get(key) ?? "—"}</dd></div>)}</dl> :
          <p>{nl ? "Geen verschillen met de vorige revisie." : "No changes from the previous revision."}</p>}
      </details>;
    })}
  </>;
}
