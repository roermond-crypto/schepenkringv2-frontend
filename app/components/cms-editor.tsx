"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import {useUnsavedChanges} from "./unsaved-changes";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, errorMessage, mutation } from "../api-client";
import { fieldText, previewImage, query, seoFields, textFields, type Binding, type CmsDocument, type CmsImage, type CmsLocale, type DocumentRow, type Fields, type HistoryRow, type Scope, type Section, type Seo, type Snapshot } from "../cms";
import { MediaPicker } from "./cms-media-picker";
import { SectionsEditor, SnapshotDetails } from "./cms-sections";
import { CmsConflict } from "./cms-conflict";
import { useCmsCopy } from "./cms-copy";
import { RichTextEditor } from "./cms-rich-text";

export type EditorProps = {
  row?: DocumentRow; binding?: Binding; initialSeo?: Seo; locale: CmsLocale; scope: Scope; context?: string; capabilities: string[];
  focus?: string; onPreview?: (snapshot?: Snapshot) => void; onChange: () => void; close: () => void;
  onCreated?: (id: string) => void;
  platformAdmin?: boolean; onGuardChange?: (guard: {dirty: boolean; busy: boolean}) => void;
  /** "panel": the inline editor beside the live page (all of the page's fields at once, sections open, image upload). */
  layout?: "page" | "panel";
  /** The text fields this page shows (default: all CMS text fields). */
  textKeys?: readonly string[];
};
const initialReason = "Redactionele wijziging";

export async function revisionPreview(id: string, revision: string): Promise<Snapshot> {
  const {data} = await api<Snapshot>(`/content/${id}/preview` + query({revision_id: revision}));
  const references: {id: string; variant?: string; key: string}[] = [];
  if (typeof data.fields["hero.image"] === "string") references.push({id: data.fields["hero.image"], variant: fieldText(data.fields, "hero.image_variant"), key: "hero.image"});
  if (Array.isArray(data.fields.sections)) for (const section of data.fields.sections) {
    if (section.image_id) references.push({ id: section.image_id, variant: section.variant_id, key: `sections.${section.id}.image` });
  }
  const ids = [...new Set(references.map(ref => ref.id))];
  const assets = new Map(await Promise.all(ids.map(async asset => [asset, (await api<import("../cms").Asset>("/media/" + asset)).data] as const)));
  const media = references.flatMap(({id, key, variant}) => {
    const asset = assets.get(id);
    const image = asset && previewImage(asset, key, variant || undefined);
    return image ? [image] : [];
  });
  return {...data, media};
}

export function CmsEditor({ row, binding, initialSeo, locale, scope, context, capabilities, focus, onPreview, onChange, close, platformAdmin, onGuardChange, onCreated, layout = "page", textKeys }: EditorProps) {
  const panel = layout === "panel";
  const c = useCmsCopy();
  const [record, setRecord] = useState<CmsDocument>();
  const [fields, setFields] = useState<Fields>(binding?.fields ?? {});
  const [seo, setSeo] = useState<Seo>({});
  const [reason, setReason] = useState(initialReason);
  const [newPath, setPath] = useState(binding?.path ?? "");
  const [newKey, setKey] = useState(binding?.key ?? "");
  const [newType, setType] = useState<"page"|"block">(row?.type ?? "page");
  const [ready, setReady] = useState(!row);
  const [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty,locale === "nl");
  const [history, setHistory] = useState<HistoryRow[]>();
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLast, setHistoryLast] = useState(1);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [preview, setPreview] = useState<Snapshot>();
  const [picker, setPicker] = useState<string>();
  const [selectedImage, setSelectedImage] = useState<CmsImage>();
  const [reload, setReload] = useState(0);
  const saved = useRef<{ fields: Fields; seo: Seo }>({fields: binding?.fields ?? {}, seo: {}});
  const inFlight = useRef(false);
  const form = useRef<HTMLFieldSetElement>(null);
  const localeQuery = query({locale});
  const can = (cap: string) => capabilities.includes(cap);
  const editable = !blocked && can("pages.update") && (record !== undefined || can("pages.create")) && (record?.status ?? row?.status) !== "archived";
  const hasMedia = can("media.view") && can("media.edit");
  const live = record?.publications.find(item => item.locale === locale);
  const title = fieldText(fields, "hero.title");
  const showSections = !panel || Array.isArray(binding?.fields.sections) || Array.isArray(fields.sections);

  useEffect(() => {
    onGuardChange?.({dirty, busy});
  }, [dirty, busy, onGuardChange]);

  useEffect(() => {
    if (!row) return;
    const controller = new AbortController();
    setReady(false);
    api<CmsDocument>(`/content/${row.id}${localeQuery}`, {signal: controller.signal}).then(({data}) => {
      if (controller.signal.aborted) return;
      const next = {fields: {...binding?.fields, ...data.draft?.fields}, seo: data.draft?.seo ?? {}};
      saved.current = next; setRecord(data); setFields(next.fields); setSeo(next.seo); setSelectedImage(undefined);
      setDirty(false); setReady(true); setConflict(false); setBlocked(false); setError(""); setHistory(undefined);
    }).catch(e => { if (!controller.signal.aborted) setError(errorMessage(e)); });
    return () => controller.abort();
  }, [row, localeQuery, binding, reload]);

  useEffect(() => {
    if (!focus || !ready) return;
    const field = form.current?.querySelector<HTMLElement>(`[data-cms-field="${focus}"]`);
    if (panel) field?.scrollIntoView({block: "center"});
    field?.focus({preventScroll: panel});
  }, [focus, ready, panel]);

  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);

  function failure(e: unknown) {
    setError(errorMessage(e)); setStatus("");
    if (e instanceof ApiError) {
      if (e.status === 409 && e.code === "CONTENT_VERSION_CONFLICT") setConflict(true);
      if ([401,403,404].includes(e.status) && e.code !== "MFA_REQUIRED") {
        setBlocked(true); setPreview(undefined); setFields({}); setSeo({}); setDirty(false); onPreview?.();
      }
    }
  }

  function update(key: string, value: Fields[string]) {
    setFields(previous => ({...previous, [key]: value})); setDirty(true);
  }

  async function save() {
    if (inFlight.current || !editable || !ready || conflict || reason.trim().length < 3) return;
    const baseline = saved.current;
    const changes = Object.entries(fields)
      .filter(([key,value]) => (!record && key === "hero.title")
        // A language's draft stores that language's complete text, so publishing it never depends on another language.
        || (record?.draft?.fields[key] === undefined && typeof value === "string" && value.trim() !== "" && textFields.some(([name]) => name === key)) || JSON.stringify(value) !== JSON.stringify(baseline.fields[key]))
      .map(([field_key,value]) => ({field_key,value}));
    const changedSeo = Object.fromEntries(seoFields.flatMap(([key]) => seo[key] !== undefined && seo[key] !== baseline.seo[key] ? [[key, seo[key]]] : []));
    if (!changes.length && !Object.keys(changedSeo).length) { setDirty(false); return; }
    if (!record && !title.trim()) { setError("Vul eerst een paginakop in."); return; }

    inFlight.current = true; setBusy(true); setError(""); setStatus("Concept opslaan…");
    try {
      const data = {locale, base_revision_id: record?.draft?.revision_id, change_reason: reason.trim(), ...(changes.length ? {changes} : {}), ...(Object.keys(changedSeo).length ? {seo: changedSeo} : {})};
      const {data: result} = record
        ? await mutation<CmsDocument>(`/content/${record.id}${localeQuery}`, "PATCH", data, record.version)
        : await mutation<CmsDocument>("/content" + localeQuery, "POST", {...data, ...scope, path: newPath, key: newKey, type: newType});
      setRecord(result); saved.current = {fields, seo}; setDirty(false);
      setStatus("Concept opgeslagen. De live pagina is niet gewijzigd.");
      setHistory(undefined);
      if (!record) onCreated?.(result.id);
    } catch (e) { failure(e); }
    finally { inFlight.current = false; setBusy(false); }
  }

  useEffect(() => {
    // A new document is created only by the explicit Save action.
    if (!record || !dirty || busy || error || conflict || !editable || reason.trim().length < 3) return;
    const timer = window.setTimeout(() => void save(), 1500);
    return () => window.clearTimeout(timer);
    // Save captures the current fields, SEO, locale and optimistic version.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record, fields, seo, dirty, busy, error, conflict, editable, reason]);

  async function loadHistory(page: number) {
    if (!record || inFlight.current) return;
    inFlight.current = true; setBusy(true); setError("");
    try {
      const {data, meta} = await api<HistoryRow[]>(`/content/${record.id}/revisions` + query({locale, page}));
      setHistory(data); setHistoryPage(page); setHistoryLast(meta?.last_page ?? 1);
    } catch (e) { failure(e); }
    finally { inFlight.current = false; setBusy(false); }
  }

  async function showPreview(id: string) {
    if (!record || inFlight.current) return;
    inFlight.current = true; setBusy(true); setError("");
    try {
      const snapshot = await revisionPreview(record.id, id);
      if (snapshot.locale !== locale) throw new Error("Incorrect preview locale");
      if (onPreview) onPreview(snapshot);
      else setPreview(snapshot);
    } catch (e) { failure(e); }
    finally { inFlight.current = false; setBusy(false); }
  }

  async function lifecycle(action: "publish"|"rollback"|"archive", revision_id?: string) {
    if (!record || inFlight.current || conflict || dirty || reason.trim().length < 3) return;
    const question = action === "publish" ? c("Deze versie publiceren?") : action === "rollback" ? c("Deze eerder gepubliceerde versie weer live zetten?") : c("Dit item archiveren en eventuele live versies verwijderen?");
    if (!window.confirm(question)) return;
    inFlight.current = true; setBusy(true); setError("");
    try {
      const {data} = await mutation<CmsDocument>(`/content/${record.id}/${action}${localeQuery}`, "POST",
        {locale, revision_id, change_reason: reason.trim()}, record.version);
      setRecord(data); setStatus(action === "archive" ? c("Gearchiveerd") : c("Live versie bijgewerkt")); setPreview(undefined); onChange();
    } catch (e) { failure(e); }
    finally { inFlight.current = false; setBusy(false); }
  }

  function discard() {
    if (busy || (dirty && !window.confirm("Niet opgeslagen wijzigingen weggooien?"))) return;
    close();
  }

  async function submitReview() {
    if (!record?.draft || inFlight.current || dirty || conflict || reason.trim().length < 3) return;
    inFlight.current = true; setBusy(true); setError(""); setStatus("");
    try {
      await mutation(`/content/${record.id}/reviews`, "POST", {locale, revision_id: record.draft.revision_id, note: reason.trim()}, record.version);
      setStatus("Concept ingediend voor review. De live pagina is niet gewijzigd.");
    } catch (e) {failure(e);}
    finally {inFlight.current = false; setBusy(false);}
  }

  const canPublish = can("pages.publish") && (platformAdmin || scope.scope_type !== "platform");
  return <div className="cms-stack">
    {error && <p className="cms-error" role="alert">{error}</p>}
    {conflict && record && !blocked && <CmsConflict id={record.id} locale={locale} base={saved.current} local={{fields, seo}} defaults={binding?.fields}
      revoke={failure} reconcile={(current, baseline, merged) => {
        setRecord(current); saved.current = baseline; setFields(merged.fields); setSeo(merged.seo);
        setSelectedImage(undefined); setPicker(undefined); setPreview(undefined); setHistory(undefined);
        setDirty(JSON.stringify(baseline) !== JSON.stringify(merged)); setConflict(false); setError(""); setStatus("Keuzes toegepast op concept.");
      }} />}
    {conflict && <button type="button" disabled={busy} onClick={() => {
      if (window.confirm("Laatste versie laden en lokale wijzigingen weggooien?")) {
        setPreview(undefined); setStatus(""); if (row) setReload(reload + 1); else close();
      }
    }}>{c("Laatste versie laden")}</button>}
    {blocked ? <button type="button" onClick={close}>{c("Sluiten")}</button> : !ready ? (!error && <p role="status">{c("Concept laden…")}</p>) : <>
      <p>{locale.toUpperCase()} · {record?.path ?? binding?.path ?? c("Nieuw item")} · {live ? c("Gepubliceerd") : c("Geen live vertaling")}
        {record?.draft && live?.revision_id !== record.draft.revision_id ? " · Nieuw concept" : ""}</p>
      {record && !record.draft && <p>{c("Er is nog geen concept voor deze taal. De website behoudt haar bestaande inhoud.")}</p>}
      <fieldset className="cms-stack cms-fieldset" ref={form} disabled={busy || !editable || conflict} onChange={()=>setDirty(true)}>
        {!record && !binding && <div className="cms-fields">
          <label>{c("Type")} <Select value={newType} onChange={e => setType(e.target.value as typeof newType)}><option value="page">{c("Pagina")}</option><option value="block">{c("Blok")}</option></Select></label>
          <label>{c("Route")} <input placeholder="/voorbeeld" value={newPath} onChange={e => setPath(e.target.value)} /></label>
          <label>{c("Sleutel")} <input value={newKey} onChange={e => setKey(e.target.value)} /></label>
        </div>}
        {panel && <h3 className="cms-group-title">{c("Tekst bovenaan de pagina")}</h3>}
        {(panel || !focus || focus !== "hero.image") && <div className="cms-fields">
          {textFields.filter(([key]) => !textKeys || textKeys.includes(key)).map(([key, label, max]) => {
            const value = fieldText(fields, key);
            if (key === "body.description") return <RichTextEditor key={key} disabled={!ready || busy || !editable || conflict} fieldKey={key} label={c(label)} locale={locale} value={value} onChange={html => update(key, html)} />;
            return <label key={key}>{c(label)}{max > 2048
              ? <textarea data-cms-field={key} maxLength={max} value={value} onChange={e => update(key, e.target.value)} />
              : <input data-cms-field={key} maxLength={max} value={value} onChange={e => update(key, e.target.value)} />}</label>;
          })}
        </div>}
        {panel && hasMedia && <h3 className="cms-group-title">{c("Hoofdfoto")}</h3>}
        {hasMedia && <div className="cms-actions">
          <button data-cms-field="hero.image" type="button" onClick={() => setPicker(picker === "hero.image" ? undefined : "hero.image")}>{c("Kies hoofdfoto")}</button>
          <span>{selectedImage ? c("Nieuwe variant geselecteerd") : fields["hero.image"] ? c("CMS-afbeelding geselecteerd") : c("Bestaande sitefoto")}</span>
        </div>}
        {picker && panel && <p className="cms-picker-for" ref={element => element?.scrollIntoView({block: "nearest"})}><strong>{picker === "hero.image" ? c("Hoofdfoto") : (Array.isArray(fields.sections) ? fields.sections : []).find(section => section.id === picker)?.title ?? c("Sectie")}</strong> · {c("Kies een afbeelding of upload een nieuwe")} <button type="button" onClick={() => setPicker(undefined)}>{c("Sluiten")}</button></p>}
        {picker && <MediaPicker scope={scope} context={context} upload={panel ? reason : undefined} onPick={(asset, variant) => {
          if (picker === "hero.image") {
            const image = previewImage(asset, picker, variant.id);
            setSelectedImage(image); setFields(previous => ({...previous, "hero.image": asset.id, "hero.image_variant": variant.id})); setDirty(true);
          } else {
            update("sections", (Array.isArray(fields.sections) ? fields.sections : []).map(s => s.id === picker ? {...s, image_id: asset.id, variant_id: variant.id} : s));
          }
          setPicker(undefined);
        }} />}
        {(panel || focus !== "hero.image") && <>
          {panel && showSections && <h3 className="cms-group-title" data-cms-field="sections" tabIndex={-1}>{c("Secties")}</h3>}
          {panel && showSections && <SectionsEditor locale={locale} sections={Array.isArray(fields.sections) ? fields.sections : []} update={s => update("sections", s)} chooseImage={hasMedia ? setPicker : undefined} />}
          {panel && <h3 className="cms-group-title">SEO</h3>}
          <div className="cms-fields">{seoFields.map(([key, label, max]) => <label key={key}>{c(label)}<input data-cms-field={"seo." + key} maxLength={max} value={seo[key] ?? initialSeo?.[key] ?? ""} onChange={e => {setSeo(previous => ({...previous, [key]: e.target.value})); setDirty(true);}}/></label>)}</div>
          {!panel && <details open={focus === "sections"}><summary data-cms-field="sections">{c("Secties")}</summary><SectionsEditor locale={locale} sections={Array.isArray(fields.sections) ? fields.sections : []} update={s => update("sections", s)} chooseImage={hasMedia ? setPicker : undefined} /></details>}
        </>}
      </fieldset>
      <label>{c("Reden van wijziging")} <input value={reason} minLength={3} maxLength={500} disabled={busy} onChange={e => setReason(e.target.value)}/></label>
      <div className="cms-actions">
        {editable && <button type="button" disabled={busy || conflict || reason.trim().length < 3 || (record && !dirty) || (!record && (!title.trim() || !newPath || !newKey))} onClick={save} className="ag-btn">{c("Concept opslaan")}</button>}
        {record?.draft && <button type="button" disabled={busy || dirty} onClick={() => showPreview(record.draft!.revision_id)} className="ag-btn">{c("Concept bekijken")}</button>}
        {editable && record?.draft && record.draft.revision_id !== live?.revision_id && <button type="button" disabled={busy || dirty || conflict || reason.trim().length < 3} onClick={submitReview} className="ag-btn">{c("Indienen voor review")}</button>}
        {canPublish && record?.draft && record.status === "active" && record.draft.revision_id !== live?.revision_id && <button type="button"
          disabled={busy || dirty || conflict || reason.trim().length < 3} onClick={() => lifecycle("publish", record.draft!.revision_id)} className="ag-btn ag-btn-primary">{c("Publiceren")}</button>}
        {record && <button type="button" disabled={busy} onClick={() => loadHistory(1)} className="ag-btn">{c("Geschiedenis")}</button>}
        {record?.status === "active" && can("pages.archive") && <button type="button" disabled={busy || dirty || conflict || reason.trim().length < 3} onClick={() => lifecycle("archive")} className="ag-btn ag-btn-danger">{c("Archiveren")}</button>}
        <button type="button" disabled={busy} onClick={discard} className="ag-btn ag-btn-ghost">{dirty ? c("Annuleren") : c("Sluiten")}</button>
      </div>
      <p role="status">{status || (dirty ? c("Niet opgeslagen wijzigingen") : "")}</p>
      {history && <div className="cms-stack">
        {history.map(s => <div className="cms-card" key={s.id}>
          <p>Versie {s.revision_no} · auteur {s.author_id} · {new Date(s.created_at).toLocaleString("nl-NL")}</p><p>{s.change_reason}</p>
          <div className="cms-actions">
            <button type="button" disabled={busy || dirty} onClick={() => showPreview(s.id)}>{c("Bekijken")}</button>
            {canPublish && live && live.revision_id !== s.id && record?.status === "active" && <button type="button"
              title={c("Alleen eerder gepubliceerde versies kunnen worden teruggezet")} disabled={busy || dirty || conflict || reason.trim().length < 3} onClick={() => lifecycle("rollback", s.id)}>{c("Terugzetten indien eerder live")}</button>}
          </div>
        </div>)}
        <div className="cms-actions"><button type="button" disabled={busy || historyPage <= 1} onClick={() => loadHistory(historyPage - 1)}>{c("Vorige")}</button>
          <span>{historyPage} / {historyLast}</span><button type="button" disabled={busy || historyPage >= historyLast} onClick={() => loadHistory(historyPage + 1)}>{c("Volgende")}</button></div>
      </div>}
      {preview && <section className="cms-card"><h3>{c("Privévoorbeeld")} · {preview.locale.toUpperCase()}</h3><SnapshotDetails snapshot={preview}/><button type="button" onClick={() => setPreview(undefined)}>{c("Voorbeeld sluiten")}</button></section>}
      {row?.type === "page" && row.scope_type === "platform" && ["/","/aankopen","/verkopen"].includes(row.path) && <Link href={"/" + locale + (row.path === "/" ? "" : row.path)}>{c("Op de website openen")}</Link>}
    </>}
  </div>;
}
