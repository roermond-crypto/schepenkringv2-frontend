"use client";

import { Select } from "./ui-select";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, GripVertical, ImageIcon, Star, Unlink } from "lucide-react";
import { translate, type Locale as UiLocale } from "../i18n";
import { statusLabel, term } from "../i18n-terms";
import { mutation, signedApiPath } from "../api-client";
import { mediaPath, platformScope, type Asset, type Scope } from "../cms";
import { labelFor, type Labels } from "../marketplace";
import { ApiState, useApi } from "./api-state";
import { YachtPhotoUpload } from "./yacht-photo-upload";
import { CmsUpload } from "./cms-upload";
import { MediaTransform } from "./cms-transform";
import { useSession } from "./session-workspace";
import { CursorButtons, pretty, useYachtAction, YachtActionState, type Locale } from "./yacht-actions";

type LinkedPhoto = {id: string; usage: string; visibility: string; alt_i18n: Labels; asset_status: string; variants: {url: string; profile: string; format: string}[]};
type Ownership = {id: string; owner_subject_type: string; owner_subject_id?: string | null; share_basis_points: number; effective_from: string; effective_to: string | null; verification_status: string; evidence_attached: boolean; review_reason: string | null; version: number};
type Document = {id: string; document_type: string; verification_status: string; visibility: string; version: number};
const assetPath = (id: string) => "/media/" + encodeURIComponent(id);
const fields = (event: FormEvent<HTMLFormElement>) => new FormData(event.currentTarget);
const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const ownershipDecisions: Record<string, string[]> = {
  pending: ["verify","reject","dispute"], verified: ["dispute","end"], disputed: ["verify","end"],
};

function useUploadScope(): Scope {
  const {account} = useSession();
  return account.active_context.scope_type === "case" ? platformScope : account.active_context;
}

export function DossierMedia({path, yacht, editable, locale, onChanged}: {
  path: string; yacht: {version: number}; editable: boolean; locale: Locale; onChanged: () => void;
}) {
  const {account} = useSession();
  const scope = useUploadScope();
  const [upload, setUpload] = useState(false);
  const [assetId, setAssetId] = useState("");
  const [mediaTab, setMediaTab] = useState("photos");
  const dragging = useRef<string | null>(null);
  const action = useYachtAction();
  const media = useApi<LinkedPhoto[]>(path + "/media");
  const asset = useApi<Asset>(assetId ? assetPath(assetId) : null);
  const photos = media.result?.data;
  function order(photo: LinkedPhoto, index: number, next: number, hero = false) {
    if (!photos || next < 0 || next >= photos.length) return;
    const ids = photos.map(item => item.id);
    ids.splice(index, 1); ids.splice(next, 0, photo.id);
    void action.run(async () => {
      await mutation(path + "/media/order", "PATCH", {media_ids:ids, ...(hero ? {hero_media_id:photo.id} : {})}, yacht.version);
      media.reload(); onChanged();
    });
  }
  return <div>
    <nav className="workspace-actions" aria-label={translate(locale as UiLocale, {nl: "Mediaonderdelen", en: "Media sections", de: "Medienbereiche"})}>
      <button type="button" data-leave-form="true" aria-pressed={mediaTab === "photos"} onClick={() => setMediaTab("photos")}>{translate(locale as UiLocale, {nl: "Foto’s", en: "Photos", de: "Fotos"})}</button>
      <button type="button" data-leave-form="true" aria-pressed={mediaTab === "videos"} onClick={() => setMediaTab("videos")}>{translate(locale as UiLocale, {nl: "Video’s", en: "Videos", de: "Videos"})}</button>
    </nav>
    {mediaTab === "videos" ? <YachtVideos path={path} locale={locale}/> : <>
    <h3>{translate(locale as UiLocale, {nl: "Jachtfoto’s", en: "Yacht photos", de: "Yachtfotos"})}</h3>
    <ApiState error={media.error} retry={media.reload}>{photos && <>
      {!photos.length && <p>{translate(locale as UiLocale, {nl: "Nog geen foto’s gekoppeld.", en: "No photos attached yet.", de: "Noch keine Fotos verknüpft."})}</p>}
      <ol className="ns-gallery">{photos.map((photo,index) => {
        const src = mediaPath(photo.variants.find(variant => variant.format === "webp" && variant.profile === "display")?.url ?? photo.variants[0]?.url);
        const title = labelFor(photo.alt_i18n,locale,(translate(locale as UiLocale, {nl: "Jachtfoto ", en: "Yacht photo ", de: "Yachtfoto "})) + (index+1));
        const cover = photo.usage === "hero";
        return <li key={photo.id} className="ns-gallery-item" data-cover={cover} onDragOver={event => {if (editable && !action.busy) event.preventDefault();}} onDrop={event => {
          event.preventDefault(); const id = dragging.current; dragging.current = null;
          const from = photos.findIndex(row => row.id === id);
          if (editable && !action.busy && from >= 0 && from !== index) order(photos[from], from, index);
        }}>
          <figure>
            {src ? <img src={src} alt={title} loading="lazy" /> : <span className="ns-gallery-empty" aria-hidden="true"><ImageIcon size={28}/></span>}
            <span className="ns-gallery-index" aria-hidden="true">{index+1}</span>
            {cover && <span className="ns-gallery-badge"><Star size={13} aria-hidden="true"/>{translate(locale,{nl:"Omslagfoto",en:"Cover",de:"Titelbild"})}</span>}
            {photo.visibility !== "public" && <span className="ns-gallery-badge ns-gallery-private">{translate(locale,{nl:"Privé",en:"Private",de:"Privat"})}</span>}
          </figure>
          <p className="ns-gallery-title">{title}</p>
          {editable && <div className="ns-gallery-actions">
            <button type="button" className="ns-icon-only" draggable={!action.busy} disabled={action.busy} title={translate(locale,{nl:"Slepen om te ordenen",en:"Drag to reorder",de:"Zum Sortieren ziehen"})} aria-label={(translate(locale as UiLocale, {nl: "Sleep foto: ", en: "Drag photo: ", de: "Foto ziehen: "})) + title} onDragStart={event => {dragging.current = photo.id; event.dataTransfer.setData("text/plain", photo.id);}} onDragEnd={() => {dragging.current = null;}}><GripVertical size={16} aria-hidden="true"/></button>
            <button type="button" className="ns-icon-only" disabled={action.busy || index === 0} title={translate(locale,{nl:"Eerder tonen",en:"Move earlier",de:"Nach vorne"})} aria-label={(translate(locale as UiLocale, {nl: "Omhoog: ", en: "Move up: ", de: "Nach oben: "})) + title} onClick={() => order(photo,index,index-1)}><ArrowLeft size={16} aria-hidden="true"/></button>
            <button type="button" className="ns-icon-only" disabled={action.busy || index === photos.length-1} title={translate(locale,{nl:"Later tonen",en:"Move later",de:"Nach hinten"})} aria-label={(translate(locale as UiLocale, {nl: "Omlaag: ", en: "Move down: ", de: "Nach unten: "})) + title} onClick={() => order(photo,index,index+1)}><ArrowRight size={16} aria-hidden="true"/></button>
            {!cover && photo.visibility === "public" && <button type="button" className="ns-gallery-cover" disabled={action.busy} onClick={() => order(photo,index,index,true)}><Star size={14} aria-hidden="true"/>{translate(locale,{nl:"Als omslagfoto",en:"Make cover",de:"Als Titelbild"})}</button>}
            <button type="button" className="ns-icon-only ns-gallery-unlink" disabled={action.busy} title={translate(locale,{nl:"Foto ontkoppelen",en:"Unlink photo",de:"Foto entfernen"})} aria-label={translate(locale,{nl:"Foto ontkoppelen",en:"Unlink photo",de:"Foto entfernen"}) + ": " + title} onClick={() => void action.run(async () => {
              await mutation(path + "/media/" + encodeURIComponent(photo.id), "DELETE", undefined, yacht.version); media.reload(); onChanged();
            })}><Unlink size={16} aria-hidden="true"/></button>
          </div>}
        </li>;
      })}</ol>
    </>}</ApiState>
    {editable && account.capabilities.includes("media.upload") && <>
      <button type="button" aria-expanded={upload} onClick={() => setUpload(!upload)}>{translate(locale as UiLocale, {nl: "Foto uploaden", en: "Upload photo", de: "Foto hochladen"})}</button>
      {upload && <YachtPhotoUpload scope={scope} path={path} locale={locale} onChanged={() => { media.reload(); onChanged(); }} />}
    </>}
    {editable && <form className="workspace-form" onSubmit={event => {
      event.preventDefault(); const form = fields(event);
      const id = value(form,"asset");
      if (/^[a-z0-9]{26}$/i.test(id)) setAssetId(id);
    }}>
      <label>{translate(locale as UiLocale, {nl: "Bestaand fotobestand (media-ID)", en: "Existing photo (media ID)", de: "Vorhandenes Foto (Medien-ID)"})}<input name="asset" pattern="[A-Za-z0-9]{26}" required /></label>
      <button>{translate(locale as UiLocale, {nl: "Foto controleren", en: "Check photo", de: "Foto prüfen"})}</button>
    </form>}
    {editable && assetId && <ApiState error={asset.error} retry={asset.reload}>{asset.result && <>
      <p>{asset.result.data.filename} · {pretty(asset.result.data.status)}</p>
      {!["ready", "quarantined", "rejected", "failed"].includes(asset.result.data.status) && <button type="button" onClick={asset.reload}>{translate(locale as UiLocale, {nl: "Verwerkingsstatus vernieuwen", en: "Refresh processing status", de: "Verarbeitungsstatus aktualisieren"})}</button>}
      {asset.result.data.status === "ready" && asset.result.data.visibility === "public" && asset.result.data.purpose === "yacht_image" && <>
        {account.capabilities.includes("media.edit") && <MediaTransform key={assetId} asset={asset.result.data} disabled={action.busy} generate={recipe => action.run(async () => {
          await mutation(assetPath(assetId) + "/variants", "POST", {...recipe,change_reason:"Prepare yacht listing photo"}, asset.result!.data.version); asset.reload();
        })} />}
        <form className="workspace-form" onSubmit={event => {
          event.preventDefault(); const form = fields(event);
          void action.run(async () => {
            const alt = value(form,"alt");
            const caption = value(form,"caption");
            await mutation(path + "/media", "POST", {media_asset_id: assetId, usage:value(form,"usage"),
              ...(alt ? {alt_i18n:{[locale]:alt}} : {}), ...(caption ? {caption_i18n:{[locale]:caption}} : {})}, yacht.version);
            onChanged();
          });
        }}><label>{translate(locale as UiLocale, {nl: "Gebruik", en: "Usage", de: "Verwendung"})}<Select name="usage"><option value="gallery">{translate(locale as UiLocale, {nl: "Galerij", en: "Gallery", de: "Galerie"})}</option><option value="hero">{translate(locale as UiLocale, {nl: "Omslagfoto", en: "Cover", de: "Titelbild"})}</option><option value="plan">{translate(locale as UiLocale, {nl: "Plattegrond", en: "Plan", de: "Grundriss"})}</option></Select></label>
          <label>{translate(locale as UiLocale, {nl: "Beschrijving voor schermlezers", en: "Image alt text", de: "Alternativtext für Screenreader"})}<input name="alt" maxLength={300} /></label>
          <label>{translate(locale as UiLocale, {nl: "Bijschrift", en: "Caption", de: "Bildunterschrift"})}<input name="caption" maxLength={300} /></label>
          <button disabled={action.busy}>{translate(locale as UiLocale, {nl: "Foto koppelen", en: "Attach photo", de: "Foto verknüpfen"})}</button>
        </form>
      </>}
    </>}</ApiState>}
    <YachtActionState action={action} locale={locale} reload={onChanged} />
    </>}
  </div>;
}

function YachtVideos({path, locale}: {path: string; locale: Locale}) {
  const [cursor, setCursor] = useState<string | null>(null);
  const query = new URLSearchParams({yacht_id: path.split("/").pop()!, status: "published"});
  if (cursor) query.set("cursor", cursor);
  const listings = useApi<{id: string; title: string}[]>("/listings?" + query);
  const {account} = useSession();
  return <section><h3>{translate(locale as UiLocale, {nl: "AI-verkoopvideo’s", en: "AI sales videos", de: "KI-Verkaufsvideos"})}</h3>
    <p>{translate(locale as UiLocale, {nl: "Kies een goedgekeurde, gepubliceerde advertentie om een verkoopvideo te maken.", en: "Choose an approved, published listing to create a sales video.", de: "Wählen Sie ein genehmigtes, veröffentlichtes Inserat, um ein Verkaufsvideo zu erstellen."})}</p>
    <ApiState error={listings.error} retry={listings.reload}>{listings.result && <>
      {!listings.result.data.length && <p>{translate(locale as UiLocale, {nl: "Publiceer eerst een goedgekeurde advertentie voor dit jacht.", en: "Publish an approved listing for this yacht first.", de: "Veröffentlichen Sie zuerst ein genehmigtes Inserat für diese Yacht."})}</p>}
      <ul>{listings.result.data.map(listing => <li key={listing.id}><strong>{listing.title}</strong> · <Link href={`/${locale}/dashboard/video-studio?listing=${encodeURIComponent(listing.id)}`}>{account.capabilities.includes("yachts.update") ? (translate(locale as UiLocale, {nl: "AI-verkoopvideo genereren", en: "Generate AI Sales Video", de: "KI-Verkaufsvideo erstellen"})) : (translate(locale as UiLocale, {nl: "Video bekijken", en: "View video", de: "Video ansehen"}))}</Link></li>)}</ul>
      <CursorButtons meta={listings.result.meta} locale={locale} setCursor={setCursor}/>
    </>}</ApiState>
  </section>;
}

export function DossierRecords({locale, path, editable, reviewer, onChanged}: {locale: Locale; path: string; editable: boolean; reviewer: boolean; onChanged?: () => void}) {
  const {account} = useSession();
  const scope = useUploadScope();
  const ownerships = useApi<Ownership[]>(path + "/ownerships");
  const documents = useApi<Document[]>(path + "/documents");
  const action = useYachtAction();
  const [privateUpload, setPrivateUpload] = useState(false);
  const [privateId, setPrivateId] = useState("");
  // The upload hands the file over before the server has scanned it; only a ready asset can be attached.
  const privateAsset = useApi<Asset>(privateId ? "/media/" + encodeURIComponent(privateId) : null);
  const privateStatus = privateAsset.result?.data.status;
  const privateReady = privateStatus === "ready";
  const privateBlocked = !!privateStatus && ["failed", "rejected", "quarantined"].includes(privateStatus);
  useEffect(() => {
    if (!privateId || privateReady || privateBlocked) return;
    const timer = window.setTimeout(() => privateAsset.reload(), 2000);
    return () => window.clearTimeout(timer);
  });
  const documentTypes = ["ownership_proof","registration","ce_certificate","survey","broker_mandate","vat_proof","insurance","manual","other"];
  const reload = () => {ownerships.reload();documents.reload();};
  return <div>
    <h3>{translate(locale as UiLocale, {nl: "Eigendomsgeschiedenis", en: "Ownership history", de: "Eigentumsverlauf"})}</h3>
    <ApiState error={ownerships.error} retry={ownerships.reload}>{ownerships.result && <>
      {!ownerships.result.data.length && <p>{translate(locale as UiLocale, {nl: "Nog geen eigendomsclaims.", en: "No ownership claims yet.", de: "Noch keine Eigentumsansprüche."})}</p>}
      <ul>{ownerships.result.data.map(row => <li key={row.id}>
        <p>{new Intl.NumberFormat(locale, {style:"percent", maximumFractionDigits:2}).format(row.share_basis_points/10000)} · {row.effective_from}{row.effective_to && " – " + row.effective_to} · {pretty(row.verification_status)}
          {row.owner_subject_id && " · " + row.owner_subject_type + " " + row.owner_subject_id}</p>
        {row.evidence_attached && <p>{translate(locale as UiLocale, {nl: "Bewijs gekoppeld", en: "Evidence attached", de: "Nachweis verknüpft"})}</p>}
        {row.review_reason && <p>{row.review_reason}</p>}
        {reviewer && ownershipDecisions[row.verification_status]?.length > 0 && <ReviewRecord locale={locale}
          ownership choices={ownershipDecisions[row.verification_status]} disabled={action.busy}
          review={body => void action.run(async () => {
            await mutation(path + "/ownerships/" + encodeURIComponent(row.id) + "/review", "POST", body,row.version);ownerships.reload();onChanged?.();
          })} />}
      </li>)}</ul>
    </>}</ApiState>
    {editable && <details><summary>{translate(locale as UiLocale, {nl: "Eigendom opgeven", en: "Submit ownership", de: "Eigentum angeben"})}</summary><form onSubmit={event => {
      event.preventDefault(); const form = fields(event);
      const evidence = value(form,"evidence");
      void action.run(async () => {
        await mutation(path + "/ownerships", "POST", {owner_subject_type:reviewer ? value(form,"type") : "user",
          owner_subject_id: reviewer ? value(form,"owner") : account.id,
          share_basis_points:Math.round(Number(value(form,"share")) * 100), effective_from:value(form,"from"), ...(evidence ? {evidence_media_id:evidence} : {})});
        ownerships.reload();onChanged?.();
      });
    }}><fieldset className="workspace-form" disabled={action.busy}><legend>{translate(locale as UiLocale, {nl: "Eigendomsclaim", en: "Ownership claim", de: "Eigentumsanspruch"})}</legend>
      {reviewer && <><label>{translate(locale as UiLocale, {nl: "Type eigenaar", en: "Owner type", de: "Eigentümertyp"})}<Select name="type"><option value="user">{translate(locale as UiLocale, {nl: "Gebruiker", en: "User", de: "Benutzer"})}</option><option value="organization">{translate(locale as UiLocale, {nl: "Organisatie", en: "Organization", de: "Organisation"})}</option></Select></label>
        <label>{translate(locale as UiLocale, {nl: "Eigenaar-ID", en: "Owner ID", de: "Eigentümer-ID"})}<input name="owner" required maxLength={64} /></label></>}
      <label>{translate(locale as UiLocale, {nl: "Aandeel (%)", en: "Share (%)", de: "Anteil (%)"})}<input name="share" type="number" min="0.01" max="100" step="0.01" defaultValue="100" required /></label>
      <label>{translate(locale as UiLocale, {nl: "Ingangsdatum", en: "Effective date", de: "Gültig ab"})}<input name="from" type="date" required /></label>
      <label>{translate(locale as UiLocale, {nl: "Privébewijs (media-ID)", en: "Private evidence (media ID)", de: "Privater Nachweis (Medien-ID)"})}<input name="evidence" pattern="[A-Za-z0-9]{26}" /></label>
      <button>{translate(locale as UiLocale, {nl: "Claim indienen", en: "Submit claim", de: "Anspruch einreichen"})}</button>
    </fieldset></form></details>}
    <h3>{translate(locale as UiLocale, {nl: "Privédocumenten en mandaten", en: "Private documents and mandates", de: "Private Dokumente und Mandate"})}</h3>
    <ApiState error={documents.error} retry={documents.reload}>{documents.result && <>
      {!documents.result.data.length && <p>{translate(locale as UiLocale, {nl: "Geen toegankelijke documenten.", en: "No accessible documents.", de: "Keine zugänglichen Dokumente."})}</p>}
      <ul>{documents.result.data.map(doc => <li key={doc.id}>
        <p><strong>{term(locale,"documentType",doc.document_type)}</strong> · <AdminStatusText value={doc.verification_status} locale={locale}/> · {statusLabel(locale,doc.visibility)}</p>
        <button type="button" disabled={action.busy} onClick={() => void action.run(async () => {
          const privatePath = path + "/documents/" + encodeURIComponent(doc.id);
          const {data} = await mutation<{download_url: string}>(privatePath + "/download-intents", "POST", {});
          const url = signedApiPath(data.download_url, privatePath + "/download");
          const anchor = document.createElement("a");
          anchor.href = url; anchor.download = ""; anchor.rel = "noreferrer"; anchor.click();
        })}>{translate(locale as UiLocale, {nl: "Document downloaden", en: "Download document", de: "Dokument herunterladen"})}</button>
        {reviewer && <ReviewRecord locale={locale} choices={["verified","rejected","expired"]} disabled={action.busy}
          review={body => void action.run(async () => {
            await mutation(path + "/documents/" + encodeURIComponent(doc.id) + "/review", "POST", body,doc.version);documents.reload();onChanged?.();
          })} />}
      </li>)}</ul>
    </>}</ApiState>
    {editable && account.capabilities.includes("media.upload") && <>
      <button type="button" aria-expanded={privateUpload} onClick={() => setPrivateUpload(!privateUpload)}>{translate(locale as UiLocale, {nl: "Privéafbeelding uploaden", en: "Upload private image", de: "Private Datei hochladen"})}</button>
      {privateUpload && <CmsUpload scope={scope} brand={false} fixed={{purpose:"yacht_image",visibility:"private"}} onAsset={setPrivateId} />}
    </>}
    {editable && <details open={privateId ? true : undefined}><summary>{translate(locale as UiLocale, {nl: "Privédocument koppelen", en: "Attach private document", de: "Privates Dokument verknüpfen"})}</summary>
      <form onSubmit={event => {
        event.preventDefault(); const form = fields(event);
        void action.run(async () => {
          await mutation(path + "/documents", "POST", {media_asset_id:value(form,"asset"), document_type:value(form,"type"), visibility:"private"});documents.reload();onChanged?.();
        });
      }}><fieldset className="workspace-form" disabled={action.busy}>
        <legend>{translate(locale as UiLocale, {nl: "Documentgegevens", en: "Document details", de: "Dokumentdaten"})}</legend>
        {privateId && privateBlocked ? <p role="alert">{translate(locale,{nl:"Het bestand is geweigerd bij de controle. Upload een ander bestand.",en:"The file was rejected by the security check. Upload a different file.",de:"Die Datei wurde bei der Prüfung abgelehnt. Laden Sie eine andere Datei hoch."})}</p>
          : privateId && !privateReady ? <p className="ns-muted" role="status">{translate(locale,{nl:"Bestand wordt gecontroleerd…",en:"Checking file…",de:"Datei wird geprüft…"})}</p>
          : privateId ? <p className="ns-file-ready" role="status"><CheckCircle2 size={18} aria-hidden="true"/>{translate(locale,{nl:"Bestand gereed om te koppelen",en:"File ready to attach",de:"Datei bereit zum Verknüpfen"})}<input type="hidden" name="asset" value={privateId}/></p>
          : <p className="ns-muted">{translate(locale,{nl:"Upload eerst het document via ‘Privéafbeelding uploaden’. Daarna kun je het hier koppelen.",en:"First upload the document with ‘Upload private image’, then attach it here.",de:"Laden Sie das Dokument zuerst über „Private Datei hochladen“ hoch und verknüpfen Sie es dann hier."})}</p>}
        <label>{translate(locale,{nl:"Soort document",en:"Document type",de:"Dokumentart"})}<Select name="type">{documentTypes.map(type => <option value={type} key={type}>{term(locale,"documentType",type)}</option>)}</Select></label>
        <button disabled={!privateReady}>{translate(locale as UiLocale, {nl: "Document koppelen", en: "Attach document", de: "Dokument verknüpfen"})}</button>
      </fieldset></form></details>}
    <YachtActionState action={action} locale={locale} reload={reload} />
  </div>;
}

const reviewChoices: Record<string, {nl: string; en: string; de: string}> = {
  verify: {nl: "Verifiëren", en: "Verify", de: "Verifizieren"}, reject: {nl: "Afwijzen", en: "Reject", de: "Ablehnen"},
  dispute: {nl: "Betwisten", en: "Dispute", de: "Bestreiten"}, end: {nl: "Beëindigen", en: "End", de: "Beenden"},
};

function ReviewRecord({choices, locale, disabled, review, ownership}: {choices: string[]; locale: Locale; disabled: boolean; ownership?: boolean;
  review: (body: {decision: string; reason: string; effective_to?: string}) => void}) {
  const [decision, setDecision] = useState("");
  return <details><summary>{translate(locale as UiLocale, {nl: "Beoordelen", en: "Review", de: "Prüfen"})}</summary><form onSubmit={event => {
    event.preventDefault(); const form = fields(event);
    review({decision, reason:value(form,"reason"), ...(decision === "end" ? {effective_to:value(form,"end")} : {})});
  }}><fieldset className="workspace-form" disabled={disabled}>
    <legend>{translate(locale as UiLocale, {nl: "Beoordeling", en: "Review decision", de: "Prüfentscheidung"})}</legend>
    <label>{translate(locale as UiLocale, {nl: "Besluit", en: "Decision", de: "Entscheidung"})}<Select name="decision" required value={decision} onChange={event => setDecision(event.target.value)}>
      <option value="">—</option>{choices.map(choice => <option value={choice} key={choice}>{reviewChoices[choice] ? translate(locale as UiLocale, reviewChoices[choice]) : statusLabel(locale as UiLocale, choice)}</option>)}</Select></label>
    {ownership && decision === "end" && <label>{translate(locale as UiLocale, {nl: "Einddatum", en: "End date", de: "Enddatum"})}<input name="end" type="date" required /></label>}
    <label>{translate(locale as UiLocale, {nl: "Reden", en: "Reason", de: "Grund"})}<input name="reason" required minLength={3} maxLength={500} /></label>
    <button>{translate(locale as UiLocale, {nl: "Beoordeling opslaan", en: "Save decision", de: "Entscheidung speichern"})}</button>
  </fieldset></form></details>;
}

function AdminStatusText({value, locale}: {value: string; locale: UiLocale}) {
  return <span className="admin-status" data-status={value}>{statusLabel(locale, value)}</span>;
}
