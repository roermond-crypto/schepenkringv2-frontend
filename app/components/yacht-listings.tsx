"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { mutation } from "../api-client";
import { labelFor, listingHref, money, type Spec } from "../marketplace";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { ListingPresentation, type ListingPresentationData } from "./listing-presentation";
import { ListingFeeds } from "./yacht-feeds";
import "../yacht-market.css";
import { Blockers, CursorButtons, pretty, useYachtAction, YachtActionState, type Blocker, type Locale } from "./yacht-actions";
import { translate, type Locale as UiLocale } from "../i18n";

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
    <h2>{yachtId ? (translate(locale as UiLocale, {nl: "Advertenties voor dit jacht", en: "Listings for this yacht", de: "Inserate für diese Yacht", fr: "Annonces de ce yacht"})) : (translate(locale as UiLocale, {nl: "Advertentiebeheer", en: "Listing moderation", de: "Inseratsverwaltung", fr: "Modération des annonces"}))}</h2>
    {!yachtId && <FilterPanel><label>Status<Select value={status} onChange={event => {setStatus(event.target.value);setCursor(null);setSelected("");}}>
      <option value="">{translate(locale as UiLocale, {nl: "Alle statussen", en: "All statuses", de: "Alle Status", fr: "Tous les statuts"})}</option>
      {["draft","submitted","needs_changes","approved","published","paused","reserved","sold","archived"].map(value => <option key={value} value={value}>{pretty(value)}</option>)}
    </Select></label></FilterPanel>}
    {yachtId && editable && <button type="button" aria-expanded={create} onClick={() => setCreate(!create)}>{translate(locale as UiLocale, {nl: "Nieuwe advertentie", en: "New listing", de: "Neues Inserat", fr: "Nouvelle annonce"})}</button>}
    {create && yachtId && <ListingForm locale={locale} yachtId={yachtId} onSaved={listing => {setSelected(listing.id);setCreate(false);listings.reload();}} />}
    <ApiState error={listings.error} retry={listings.reload}>{listings.result && <>
      {listings.result.data.length ? <ul>{listings.result.data.map(row => <li key={row.id}>
        <button type="button" className="admin-row-link" aria-pressed={selected === row.id} onClick={() => setSelected(row.id)}>{row.title}</button> <AdminStatus value={row.status} />
        {row.status !== "submitted" && row.review?.approval_status === "pending" && <span> · {translate(locale as UiLocale, {nl: "Revisie in beoordeling", en: "Revision in review", de: "Revision in Prüfung", fr: "Révision en cours d’examen"})}</span>}
      </li>)}</ul> : <AdminEmpty>{translate(locale as UiLocale, {nl: "Geen advertenties gevonden.", en: "No listings found.", de: "Keine Inserate gefunden.", fr: "Aucune annonce trouvée."})}</AdminEmpty>}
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
    <legend>{item ? (translate(locale as UiLocale, {nl: "Advertentie bewerken", en: "Edit listing", de: "Inserat bearbeiten", fr: "Modifier l’annonce"})) : (translate(locale as UiLocale, {nl: "Conceptadvertentie", en: "Draft listing", de: "Inseratsentwurf", fr: "Brouillon d’annonce"}))}</legend>
    {(!section || section === "descriptions") && <><label>{translate(locale as UiLocale, {nl: "Titel", en: "Title", de: "Titel", fr: "Titre"})}<input name="title" required minLength={3} maxLength={160} defaultValue={item?.title ?? ""} /></label>
    <label>{translate(locale as UiLocale, {nl: "Omschrijving", en: "Description", de: "Beschreibung", fr: "Description"})}<textarea name="description" maxLength={10000} defaultValue={item?.description ?? ""} /></label>
    <label>{translate(locale as UiLocale, {nl: "Openbare regio", en: "Public region", de: "Öffentliche Region", fr: "Région publique"})}<input name="location" maxLength={120} defaultValue={item?.location_public ?? ""} /></label></>}
    {(!section || section === "pricing") && <><label>{translate(locale as UiLocale, {nl: "Vraagprijs", en: "Asking price", de: "Preisvorstellung", fr: "Prix demandé"})}<input name="price" type="number" min="0.01" step="0.01" defaultValue={item?.asking_price_minor != null ? item.asking_price_minor / 100 : ""} /></label>
    <label>{translate(locale as UiLocale, {nl: "Valuta", en: "Currency", de: "Währung", fr: "Devise"})}<Select name="currency" defaultValue={item?.currency ?? "EUR"}>{["EUR","GBP","USD","CHF"].map(currency => <option key={currency}>{currency}</option>)}</Select></label></>}
    {(!section || section === "languages") && <label>{translate(locale as UiLocale, {nl: "Advertentietaal", en: "Listing language", de: "Inseratssprache", fr: "Langue de l’annonce"})}<Select name="locale" defaultValue={item?.locale ?? locale}>{["nl", "en", "de"].map(code => <option key={code} value={code}>{code.toUpperCase()}</option>)}</Select></label>}
    <button>{translate(locale as UiLocale, {nl: "Advertentie opslaan", en: "Save listing", de: "Inserat speichern", fr: "Enregistrer l’annonce"})}</button>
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
      {item.publication_blockers?.length ? <><h4>{translate(locale as UiLocale, {nl: "Nog nodig voor publicatie", en: "Before publishing", de: "Vor der Veröffentlichung noch nötig", fr: "Avant publication"})}</h4><Blockers items={item.publication_blockers} /></> : null}
      {live.includes(item.status) && item.active_revision_id && <Link href={listingHref(item.slug)}>{translate(locale as UiLocale, {nl: "Bekijk gepubliceerde advertentie", en: "View published listing", de: "Veröffentlichtes Inserat ansehen", fr: "Voir l’annonce publiée"})}</Link>}
      {section === "languages" && <p>{translate(locale as UiLocale, {nl: "De advertentietaal bepaalt de taal van deze advertentie; tekst wordt niet automatisch vertaald.", en: "The listing language identifies this advertisement’s content; changing it does not translate text.", de: "Die Inseratssprache legt die Sprache dieses Inserats fest; Text wird nicht automatisch übersetzt.", fr: "La langue de l’annonce indique la langue de son contenu ; le texte n’est pas traduit automatiquement."})}</p>}
      {section !== "publication" && editable && editableStatuses.includes(item.status) && item.review?.approval_status !== "pending" &&
        <ListingForm key={item.version} section={section} locale={locale} item={item} yachtId={item.yacht_id} onSaved={reload} reload={reload} />}
      {(!section || section === "publication") && <ListingTransitions item={item} locale={locale} editable={editable} reviewer={reviewer} publisher={publisher} action={action} run={(endpoint, reason) => {
        void action.run(async () => { await mutation(path + "/" + endpoint, "POST", reason ? {reason} : {}, item.version); reload(); });
      }} />}
      <YachtActionState action={action} locale={locale} reload={reload} />
      {!section && editable && <ListingFeeds key={item.version} listingId={item.id} status={item.status} locale={locale} editable={editable}/>}
      <button type="button" aria-expanded={showPreview} onClick={() => setShowPreview(!showPreview)}>{translate(locale as UiLocale, {nl: "Advertentievoorbeeld", en: "Preview listing", de: "Inseratsvorschau", fr: "Aperçu de l’annonce"})}</button>
      {showPreview && <ListingPreview key={item.version} path={path} locale={locale} />}
      <button type="button" aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)}>{translate(locale as UiLocale, {nl: "Revisies bekijken", en: "View revisions", de: "Revisionen ansehen", fr: "Voir les révisions"})}</button>
      {showHistory && <ApiState error={history.error} retry={history.reload}>{history.result && <RevisionHistory revisions={history.result.data} item={item} locale={locale} />}</ApiState>}
    </>}</ApiState>
  </div>;
}

function ListingPreview({path, locale, revisionId}: {path: string; locale: Locale; revisionId?: string}) {
  const preview = useApi<ListingPresentationData>(path + "/preview" + (revisionId ? "?revision_id=" + encodeURIComponent(revisionId) : ""));
  return <section className="yacht-market" aria-label={translate(locale as UiLocale, {nl: "Privé advertentievoorbeeld", en: "Private listing preview", de: "Private Inseratsvorschau", fr: "Aperçu privé de l’annonce"})}>
    <p role="status">{translate(locale as UiLocale, {nl: "Privévoorbeeld — alleen openbare advertentiegegevens. Dit voorbeeld publiceert geen wijzigingen.", en: "Private preview — public listing fields only. This preview does not publish changes.", de: "Private Vorschau — nur öffentliche Inseratsdaten. Diese Vorschau veröffentlicht keine Änderungen.", fr: "Aperçu privé — uniquement les données publiques. Cet aperçu ne publie aucune modification."})}</p>
    <ApiState error={preview.error} retry={preview.reload}>{preview.result && <ListingPresentation data={preview.result.data} preview locale={locale} />}</ApiState>
  </section>;
}

function ListingTransitions({item, locale, editable, reviewer, publisher, action, run}: {
  item: Listing; locale: Locale; editable: boolean; reviewer: boolean; publisher: boolean; action: ReturnType<typeof useYachtAction>; run:(endpoint:string, reason:string) => void;
}) {
  const nl = locale === "nl";
  const pending = item.review?.approval_status === "pending";
  const actions: [string, string][] = [];
  if (editable && !pending && ["draft","needs_changes","published","paused"].includes(item.status)) actions.push(["submit",translate(locale as UiLocale, {nl: "Indienen", en: "Submit for review", de: "Zur Prüfung einreichen", fr: "Soumettre"})]);
  if (reviewer && pending) actions.push(["approve",translate(locale as UiLocale, {nl: "Goedkeuren", en: "Approve", de: "Freigeben", fr: "Approuver"})],["reject",translate(locale as UiLocale, {nl: "Wijzigingen vragen", en: "Request changes", de: "Änderungen anfordern", fr: "Demander des modifications"})]);
  if (publisher && item.review?.approval_status === "approved" && item.review.revision_id !== item.active_revision_id && ["approved","published","paused"].includes(item.status)) actions.push(["publish",translate(locale as UiLocale, {nl: "Publiceren", en: "Publish", de: "Veröffentlichen", fr: "Publier"})]);
  if (editable && ["published","reserved"].includes(item.status)) actions.push(["pause",translate(locale as UiLocale, {nl: "Pauzeren", en: "Pause", de: "Pausieren", fr: "Mettre en pause"})]);
  if (publisher && item.status === "published") actions.push(["reserve",translate(locale as UiLocale, {nl: "Onder bod zetten", en: "Mark under offer", de: "Als unter Angebot markieren", fr: "Marquer sous offre"})]);
  if (publisher && ["published","paused","reserved"].includes(item.status)) actions.push(["mark-sold",translate(locale as UiLocale, {nl: "Markeren als verkocht", en: "Mark sold", de: "Als verkauft markieren", fr: "Marquer comme vendu"})]);
  if (editable && item.status !== "archived") actions.push(["archive",translate(locale as UiLocale, {nl: "Archiveren", en: "Archive", de: "Archivieren", fr: "Archiver"})]);
  if (!actions.length) return null;
  return <form onSubmit={event => {
    event.preventDefault();
    const form = event.currentTarget;
    const endpoint = String(new FormData(form).get("transition"));
    const reason = String(new FormData(form).get("reason") ?? "").trim();
    if (!actions.some(([key]) => key === endpoint)) return;
    if (["reject","approve"].includes(endpoint) && reason.length < 3) {
      const reasonField = form.elements.namedItem("reason") as HTMLInputElement;
      reasonField.setCustomValidity(translate(locale as UiLocale, {nl: "Geef een reden op.", en: "Enter a review reason.", de: "Geben Sie einen Grund an.", fr: "Indiquez un motif."})); reasonField.reportValidity(); return;
    }
    run(endpoint, reason);
  }}><fieldset className="workspace-form" disabled={action.busy}>
    <legend>{translate(locale as UiLocale, {nl: "Advertentiestatus", en: "Listing status", de: "Inseratsstatus", fr: "Statut de l’annonce"})}</legend>
    <label>{translate(locale as UiLocale, {nl: "Actie", en: "Action", de: "Aktion", fr: "Action"})}<Select name="transition" required><option value="">—</option>{actions.map(([key,label]) => <option value={key} key={key}>{label}</option>)}</Select></label>
    <label>{translate(locale as UiLocale, {nl: "Reden (verplicht bij beoordeling)", en: "Reason (required for review)", de: "Grund (bei Prüfung erforderlich)", fr: "Motif (obligatoire pour l’examen)"})}<input name="reason" maxLength={500} minLength={3} onChange={event => event.currentTarget.setCustomValidity("")} /></label>
    <button>{translate(locale as UiLocale, {nl: "Uitvoeren", en: "Apply action", de: "Ausführen", fr: "Appliquer"})}</button>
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
      record(labelFor(section.label_i18n,locale,section.section_key) + row + " / " + labelFor(field.label_i18n,locale,field.field_key), field.unknown ? (translate(locale as UiLocale, {nl: "Onbekend", en: "Unknown", de: "Unbekannt", fr: "Inconnu"})) : field.value);
    }
  }
  revision.snapshot.media.forEach((media,index) => record("Foto " + (index + 1), pretty(media.usage) + " · " + media.media_asset_id));
  return map;
}

function RevisionHistory({revisions,item,locale}: {revisions: Revision[]; item: Listing; locale: Locale}) {
  const nl = locale === "nl";
  const [previewRevision, setPreviewRevision] = useState<string | null>(null);
  return <>
    <h4>{translate(locale as UiLocale, {nl: "Werkversie", en: "Working copy", de: "Arbeitsversion", fr: "Version de travail"})}</h4><p>{item.title}</p>{item.description && <p style={{whiteSpace:"pre-line"}}>{item.description}</p>}
    <h4>{translate(locale as UiLocale, {nl: "Revisies", en: "Revisions", de: "Revisionen", fr: "Révisions"})}</h4>
    {!revisions.length && <p>{translate(locale as UiLocale, {nl: "Er zijn nog geen ingediende revisies.", en: "No revisions have been submitted.", de: "Es wurden noch keine Revisionen eingereicht.", fr: "Aucune révision n’a encore été soumise."})}</p>}
    {revisions.map((revision,index) => {
      const after = revisionFacts(revision,locale);
      const previous = revisions[index + 1];
      const before = previous ? revisionFacts(previous,locale) : new Map<string,string>();
      const changes = Array.from(new Set([...Array.from(before.keys()),...Array.from(after.keys())])).filter(key => before.get(key) !== after.get(key));
      return <details key={revision.id}><summary>#{revision.revision_no} · {revision.approval_status}{revision.is_active && (translate(locale as UiLocale, {nl: " · Gepubliceerd", en: " · Published", de: " · Veröffentlicht", fr: " · Publiée"}))}</summary>
        {revision.reason && <p>{revision.reason}</p>}
        <button type="button" aria-expanded={previewRevision === revision.id} onClick={() => setPreviewRevision(previewRevision === revision.id ? null : revision.id)}>{translate(locale as UiLocale, {nl: "Deze revisie bekijken", en: "Preview this revision", de: "Diese Revision ansehen", fr: "Voir cette révision"})}</button>
        {previewRevision === revision.id && <ListingPreview path={"/listings/" + encodeURIComponent(item.id)} locale={locale} revisionId={revision.id} />}
        {changes.length ? <dl>{changes.map(key => <div key={key}><dt>{key}</dt><dd>{previous ? <>{before.get(key) ?? "—"} → </> : null}{after.get(key) ?? "—"}</dd></div>)}</dl> :
          <p>{translate(locale as UiLocale, {nl: "Geen verschillen met de vorige revisie.", en: "No changes from the previous revision.", de: "Keine Unterschiede zur vorherigen Revision.", fr: "Aucune différence avec la révision précédente."})}</p>}
      </details>;
    })}
  </>;
}
