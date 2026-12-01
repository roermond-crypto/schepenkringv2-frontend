"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useEffect, useState } from "react";
import { api, ApiError, errorMessage, mutation } from "../api-client";
import { chosenVariant, cmsLocales, mediaPath, platformScope, query, readyVariants, type Asset, type CmsLocale } from "../cms";
import { useSession } from "./session-workspace";
import { MfaRedirect } from "./mfa-redirect";
import { CmsUpload } from "./cms-upload";
import { MediaPicker } from "./cms-media-picker";
import { MediaTransform } from "./cms-transform";
import { ReplacementHistory } from "./cms-replacement-history";

type Impact = { documents: {document_id: string; version: number; locales: string[]}[] };
type Slot = {slot_key: string; asset_id: string; version: number};
const states = ["uploading","scanning","processing","ready","failed","archived"] as const;

function BrandSettings() {
  const [slots,setSlots] = useState<Slot[]>();
  const [slot,setSlot] = useState("primary_logo");
  const [asset,setAsset] = useState<Asset>();
  const [reason,setReason] = useState("");
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const [mfa,setMfa] = useState(false);

  async function load() {
    setBusy(true); setError("");
    try { setSlots((await api<Slot[]>("/brand/assets")).data); setMfa(false); }
    catch (e) { setError(errorMessage(e)); setMfa(e instanceof ApiError && e.code === "MFA_REQUIRED"); }
    finally {setBusy(false);}
  }
  async function save() {
    if (!asset || !slots || busy || reason.trim().length < 3 || !window.confirm("Dit logo voor de gekozen merkpositie instellen?")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const current = slots.find(item => item.slot_key === slot);
      const {data} = await mutation<Slot>("/brand/assets/" + slot,"PUT",{asset_id:asset.id, change_reason:reason.trim()},current?.version ?? 0);
      setSlots([...slots.filter(item => item.slot_key !== slot), data]); setMessage("Merkpositie bijgewerkt.");
      if (slot === "primary_logo") window.dispatchEvent(new Event("nauticsecure.brand.updated"));
    } catch (e) {setError(errorMessage(e)); setMfa(e instanceof ApiError && e.code === "MFA_REQUIRED");}
    finally {setBusy(false);}
  }
  return <details className="cms-card">
    <summary>Merkassets</summary>
    <div className="cms-stack">
      <button type="button" disabled={busy} onClick={load}>Actuele posities laden</button>
      {error && <p role="alert">{error}</p>}{mfa && <MfaRedirect />}
      {slots && <fieldset disabled={busy} className="cms-fieldset cms-stack">
        <label>Positie <Select value={slot} onChange={e => {setSlot(e.target.value);setAsset(undefined);setMessage("");}}>
          <option value="primary_logo">Hoofdlogo</option><option value="email_logo">E-maillogo</option><option value="favicon">Favicon-slot</option>
        </Select></label>
        <p>Actueel asset-ID: {slots.find(item => item.slot_key === slot)?.asset_id ?? "nog leeg"}</p>
        <MediaPicker scope={platformScope} logos variants={false} onPick={setAsset} />
        {asset && <p>Geselecteerd: {asset.filename}</p>}
        <label>Reden <input value={reason} onChange={e => setReason(e.target.value)} maxLength={500} /></label>
        <button type="button" onClick={save} disabled={!asset || reason.trim().length < 3}>Merkpositie bijwerken</button>
        {message && <p role="status">{message}</p>}
      </fieldset>}
    </div>
  </details>;
}

export function MediaStudio() {
  const {scopeQuery, revision} = useSession();
  return <ScopedMediaStudio key={scopeQuery + ":" + revision} />;
}

function ScopedMediaStudio() {
  const {account, scopeQuery, platformAdmin} = useSession();
  const scope = account.active_context ?? platformScope;
  const can = (key: string) => account.capabilities.includes(key);
  const allowed = can("media.view");
  const brand = platformAdmin && scope.scope_type === "platform" && can("brand_assets.manage") && can("media.edit");
  const [q,setQ] = useState("");
  const [tag,setTag] = useState("");
  const [filter,setFilter] = useState({q:"",tag:"",status:""});
  const [page,setPage] = useState(1);
  const [last,setLast] = useState(1);
  const [rows,setRows] = useState<Asset[]>([]);
  const [loading,setLoading] = useState(true);
  const [refresh,setRefresh] = useState(0);
  const [error,setError] = useState("");
  const route = useResourcePage("media");
  const id=route.id ?? "";
  const setId=(value:string) => route.open(value || undefined);
  const [asset,setAsset] = useState<Asset>();
  const [variant,setVariant] = useState("");
  const [usagePage,setUsagePage] = useState(1);
  const [reason,setReason] = useState("");
  const [status,setStatus] = useState("");
  const [busy,setBusy] = useState(false);
  const [replacement,setReplacement] = useState<Asset>();
  const [replaceOpen,setReplaceOpen] = useState(false);
  const [impact,setImpact] = useState<(Impact & {version: number; replacementId: string})>();
  const [metadata,setMetadata] = useState<{alt: Asset["alt_text"]; tags:string; visibility: Asset["visibility"]}>();
  const [altLocale,setAltLocale] = useState<CmsLocale>("nl");
  const [width,setWidth] = useState(0);
  const showUpload=route.creating;
  useUnsavedChanges(Boolean(metadata),true);

  useEffect(() => {
    if (!allowed || id) return;
    const controller = new AbortController();
    const params = new URLSearchParams(scopeQuery);
    new URLSearchParams(query({...filter,page})).forEach((value,key) => params.set(key,value));
    setLoading(true);setError("");
    api<Asset[]>("/media?" + params, {signal:controller.signal}).then(({data,meta}) => {
      if (!controller.signal.aborted) {setRows(data);setLast(meta?.last_page ?? 1);}
    }).catch(e => {if (!controller.signal.aborted) setError(errorMessage(e));})
      .finally(() => {if (!controller.signal.aborted) setLoading(false);});
    return () => controller.abort();
  },[allowed,scopeQuery,filter,page,refresh,id]);

  useEffect(() => {
    if (!allowed || !id || busy) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let attempts = 0;
    function load() {
      api<Asset>("/media/" + id + query({usage_page:usagePage}), {signal:controller.signal}).then(({data}) => {
        if (controller.signal.aborted) return;
        setAsset(data);
        if ((["scanning","processing"].includes(data.status) || data.variants.some(v => v.status === "processing")) && ++attempts < 30) timer = window.setTimeout(load,3000);
      }).catch(e => {
        if (!controller.signal.aborted) {setError(errorMessage(e)); if (e instanceof ApiError && [401,403,404].includes(e.status)) setAsset(undefined);}
      });
    }
    load();
    return () => {controller.abort();window.clearTimeout(timer);};
  },[allowed,id,usagePage,refresh,busy]);

  function select(next: string) {
    setAsset(undefined);setId(next);setUsagePage(1);setError("");setStatus("");setVariant("");setMetadata(undefined);
    setReason("");setReplacement(undefined);setImpact(undefined);setReplaceOpen(false);setWidth(0);
  }

  async function act(operation: (change_reason: string) => Promise<void>) {
    if (busy || reason.trim().length < 3) return;
    setBusy(true);setError("");setStatus("");
    try {await operation(reason.trim()); setRefresh(n => n+1);}
    catch (e) {
      setError(errorMessage(e));
      if (e instanceof ApiError && [401,403,404].includes(e.status) && e.code !== "MFA_REQUIRED") setAsset(undefined);
      if (e instanceof ApiError && e.status === 409) setImpact(undefined);
    } finally {setBusy(false);}
  }

  if (!allowed) return <p role="alert">Je hebt geen toegang tot de Media Studio.</p>;

  const source = asset?.id === id ? asset : undefined;
  const selected = source && (chosenVariant(source, variant || undefined) ?? chosenVariant(source));
  const image = mediaPath(selected?.url, true);
  const original = mediaPath(source?.original_download_url, true);
  const canEdit = route.editing && can("media.edit") && source?.status !== "archived";
  const path = "/media/" + id;
  return <section className="cms-ui cms-stack">
    <header className="ns-page-head"><div><p className="ns-kicker">Inhoud &amp; marketing</p><h1>Media Studio</h1><p className="ns-muted">Beheer afbeeldingen, bestanden en hun varianten.</p></div></header>
    {can("pages.view") && <Link href={"/admin/content" + scopeQuery}>Inhoud beheren</Link>}
    {brand && !id && <BrandSettings />}
    {!id && can("media.upload") && <div>
      <Link className="ns-button" href={route.href(showUpload ? undefined : "new")}>{showUpload ? "Annuleren" : "Afbeelding uploaden"}</Link>
      {showUpload && <CmsUpload scope={scope} brand={brand} onAsset={next => select(next)} />}
    </div>}
    {error && <p className="cms-error" role="alert">{error}</p>}
    {status && <p role="status">{status}</p>}
    {!id && !showUpload && <>
      <FilterPanel><form className="cms-actions" onSubmit={e => {e.preventDefault();setPage(1);setFilter({...filter,q,tag});}}>
        <label>Zoeken <input type="search" value={q} maxLength={100} onChange={e => setQ(e.target.value)} /></label>
        <label>Label <input value={tag} maxLength={32} onChange={e => setTag(e.target.value)} /></label>
        <label>Status <Select value={filter.status} onChange={e => {setPage(1);setFilter({...filter,status:e.target.value});}}><option value="">Alle</option>{states.map(s => <option key={s}>{s}</option>)}</Select></label>
        <button type="submit">Zoeken</button>
      </form></FilterPanel>
      {loading ? <p role="status">Mediabibliotheek laden…</p> : !error && <>
        {!rows.length && <p>Geen bestanden gevonden.</p>}
        <div className="cms-grid">{rows.map(item => <button type="button" key={item.id} onClick={() => select(item.id)}>
          {chosenVariant(item) && <img src={mediaPath(chosenVariant(item)?.url,true)} alt="" loading="lazy" />}
          <span>{item.filename}<br/>{item.status} · {item.visibility}</span>
        </button>)}</div>
      </>}
      <div className="cms-actions"><button type="button" disabled={loading || page <= 1} onClick={() => setPage(page-1)}>Vorige</button><span>{page} / {last}</span><button type="button" disabled={loading || page >= last} onClick={() => setPage(page+1)}>Volgende</button></div>
    </>}
    {id && <div className="cms-actions">
      <Link className="ns-button" href={route.href()}>Terug naar bibliotheek</Link>
      {!route.editing && can("media.edit") && <Link className="ns-button ns-primary" href={route.href(id,true)}>Bewerken</Link>}
      {route.editing && <Link className="ns-button" href={route.href(id)}>Annuleren</Link>}
      <button type="button" disabled={busy} onClick={() => setRefresh(n => n+1)}>Status verversen</button>
    </div>}
    {id && !source && !error && <p role="status">Bestand laden…</p>}
    {source && <>
      <h2>{source.filename}</h2><p>{source.status} · {source.visibility} · {Math.ceil(source.bytes/1024)} kB</p>
      {source.status === "failed" && <p role="alert">Controle of verwerking is mislukt. Het bestand kan pas worden gebruikt als het gereed is.</p>}
      {image && <img className="cms-media-preview" src={image} alt={source.alt_text.nl ?? ""} style={{width:width || undefined}} />}
      {image && <div className="cms-fields">
        <label>Variant <Select value={variant} onChange={e => setVariant(e.target.value)}><option value="">Standaard</option>
          {readyVariants(source).map(v => <option key={v.id} value={v.id}>{v.recipe?.profile} · {v.width}×{v.height} · {v.format} · {v.id.slice(-6)}</option>)}
        </Select></label>
        <label>Voorbeeldformaat <Select value={width} onChange={e => setWidth(Number(e.target.value))}><option value={0}>Volledig</option><option value={320}>Mobiel</option><option value={540}>Desktop</option></Select></label>
      </div>}
      {source.variants.some(v => v.status !== "ready") && <ul>{source.variants.filter(v => v.status !== "ready").map(v => <li key={v.id}>{v.recipe?.profile} · {v.format} · {v.status}</li>)}</ul>}
      {original && <a href={original}>Ongewijzigd origineel downloaden</a>}
      {source.usages && <details className="cms-card">
        <summary>Gebruik ({source.usages.total})</summary>
        <ul>{source.usages.data.map(use => <li key={use.id}>{use.field_key} · {use.locale} · {use.document_id ?? "Merkpositie"}{use.revision_id ? " · " + use.revision_id : ""}</li>)}</ul>
        <div className="cms-actions"><button type="button" disabled={usagePage <= 1} onClick={() => setUsagePage(usagePage-1)}>Vorige</button>
          <span>{source.usages.current_page} / {source.usages.last_page}</span><button type="button" disabled={usagePage >= source.usages.last_page} onClick={() => setUsagePage(usagePage+1)}>Volgende</button></div>
      </details>}
      {(canEdit || (route.editing && can("media.archive"))) && <label>Reden van wijziging <input value={reason} disabled={busy} maxLength={500} onChange={e => setReason(e.target.value)} /></label>}
      {canEdit && <ReplacementHistory key={source.id} assetId={source.id} disabled={busy} reason={reason} onBusyChange={setBusy} onChange={() => {setImpact(undefined); setRefresh(n => n + 1);}} />}
      {canEdit && source.status === "ready" && <>
        <MediaTransform key={source.id} asset={source} disabled={busy} generate={async recipe => {
          if (reason.trim().length < 3) {setError("Vul een reden in van minstens drie tekens.");return;}
          await act(async change_reason => {
            const {data} = await mutation<Asset & {variant_id:string}>(path + "/variants","POST",{...recipe,change_reason},source.version);
            setAsset(previous => previous ? {...previous, ...data} : data);
            setVariant(data.variant_id);setStatus("Variant aangevraagd. Het origineel blijft behouden.");
          });
        }} />
        <details className="cms-card">
          <summary>Alt-tekst, labels en zichtbaarheid</summary>
          {!metadata ? <button type="button" onClick={() => setMetadata({alt:{...source.alt_text},tags:source.tags.join(", "),visibility:source.visibility})}>Metadata bewerken</button> : <fieldset className="cms-fields cms-fieldset" disabled={busy}>
            <label>Alt-tekst taal <Select value={altLocale} onChange={e => setAltLocale(e.target.value as CmsLocale)}>{cmsLocales.map(l => <option key={l}>{l}</option>)}</Select></label>
            <label>Alt-tekst <input value={metadata.alt[altLocale] ?? ""} maxLength={500} onChange={e => setMetadata({...metadata,alt:{...metadata.alt,[altLocale]:e.target.value}})} /></label>
            <label>Labels, gescheiden door komma’s <input value={metadata.tags} onChange={e => setMetadata({...metadata,tags:e.target.value})} /></label>
            <label>Zichtbaarheid <Select disabled={source.visibility === "public"} value={metadata.visibility} onChange={e => setMetadata({...metadata,visibility:e.target.value as Asset["visibility"]})}><option value="private">Privé</option><option value="public">Openbaar</option></Select></label>
            <button type="button" disabled={reason.trim().length < 3} onClick={() => void act(async change_reason => {
              if (source.visibility === "private" && metadata.visibility === "public" && !window.confirm("Deze afbeelding openbaar maken?")) return;
              await mutation(path,"PATCH",{change_reason,alt_text:metadata.alt,tags:[...new Set(metadata.tags.split(",").map(t => t.trim()).filter(Boolean))],visibility:metadata.visibility},source.version);
              setMetadata(undefined);setStatus("Metadata opgeslagen.");
            })}>Metadata opslaan</button>
            <button type="button" onClick={() => setMetadata(undefined)}>Annuleren</button>
          </fieldset>}
        </details>
        {source.visibility === "public" && source.purpose !== "brand_logo" && <details className="cms-card" onToggle={e => setReplaceOpen(e.currentTarget.open)}>
          <summary>Gedeelde afbeelding vervangen</summary>
          {replaceOpen && <fieldset className="cms-stack cms-fieldset" disabled={busy}>
            <MediaPicker scope={source} context={scopeQuery} exclude={source.id} variants={false} onPick={target => { setReplacement(target);setImpact(undefined); }} />
            {replacement && <p>Vervanger: {replacement.filename}</p>}
            <button type="button" disabled={!replacement || reason.trim().length < 3} onClick={() => void act(async change_reason => {
              const {data} = await mutation<Impact>(path + "/replace","POST",{replacement_asset_id:replacement!.id,change_reason,apply:false},source.version);
              setImpact({...data,version:source.version,replacementId:replacement!.id});
            })}>Impact tonen</button>
            {impact && <>
              <p>{impact.documents.length} actieve documenten worden geraakt. Eerdere revisies blijven behouden.</p>
              <ul>{impact.documents.map(item => <li key={item.document_id}>{item.document_id} · {item.locales.join(", ")} · versie {item.version}</li>)}</ul>
              <button type="button" disabled={!impact.documents.length || reason.trim().length < 3 || source.version !== impact.version} onClick={() => void act(async change_reason => {
                if (!window.confirm("De getoonde concepten en live versies bijwerken?")) return;
                await mutation(path + "/replace","POST",{replacement_asset_id:impact.replacementId,change_reason,apply:true,
                  document_versions:Object.fromEntries(impact.documents.map(item => [item.document_id,item.version]))},impact.version);
                setImpact(undefined);setStatus("Afbeelding vervangen.");
              })}>Vervanging toepassen</button>
            </>}
          </fieldset>}
        </details>}
      </>}
      <div className="cms-actions">
        {canEdit && source.status === "failed" && <button type="button" disabled={busy || reason.trim().length < 3} onClick={() => void act(async change_reason => {
          await mutation(path + "/retry","POST",{change_reason},source.version);setStatus("Verwerking opnieuw aangevraagd.");
        })}>Opnieuw verwerken</button>}
        {route.editing && can("media.archive") && source.status !== "archived" && <button type="button" disabled={busy || reason.trim().length < 3 || Boolean(source.usages?.total)}
          onClick={() => void act(async change_reason => {if (window.confirm("Bestand archiveren?")) {await mutation(path + "/archive","POST",{change_reason},source.version);setStatus("Bestand gearchiveerd.");}})}>Archiveren</button>}
      </div>
    </>}
  </section>;
}
