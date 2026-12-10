"use client";

import Link from "next/link";
import { Eye, Monitor, Pencil, Smartphone, X } from "lucide-react";
import { useRouter , usePathname} from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, errorMessage } from "../api-client";
import { usePublicSession } from "./public-site-chrome";
import { cmsLocales, fieldText, platformScope, query, textFields, type Binding, type CmsLocale, type DocumentRow, type Snapshot } from "../cms";
import { CmsEditor } from "./cms-editor";
import { PublishedSections } from "./cms-sections";
import { RichView } from "./cms-rich-view";
import "../cms.css";

const Inline = createContext<{snapshot?: Snapshot; fallbackLocale?: CmsLocale; editing?: boolean; preview?: boolean; canUseMedia?: boolean; open?: (key: string) => void}>({});
export const useInlineCms = () => useContext(Inline);

export function EditField({ name, label }: {name: string; label: string}) {
  const {editing, open, canUseMedia} = useInlineCms();
  if (!editing || (name === "hero.image" && !canUseMedia)) return null;
  return <button type="button" className="cms-pencil" aria-label={label + " bewerken"} title={label + " bewerken"} onClick={() => open?.(name)}><Pencil size={14} aria-hidden="true" /></button>;
}

/** A formatted CMS text shown in a one-line spot (heading, lead): its words without the markup. */
const plain = (value: string) => /<\/?[a-z]/i.test(value) ? value.replace(/<\/(p|h2|h3|li)>/gi, " ").replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim() : value;

export function InlineText({ name, fallback, label, rich = false, className }: {name: string; fallback: string; label: string; rich?: boolean; className?: string}) {
  const {snapshot, fallbackLocale} = useInlineCms();
  if (rich) return <><RichView className={className} lang={typeof snapshot?.fields[name] === "string" ? snapshot.locale : fallbackLocale ?? "nl"} value={fieldText(snapshot?.fields, name, fallback)} as="div" /><EditField name={name} label={label}/></>;
  return <><span lang={typeof snapshot?.fields[name] === "string" ? snapshot.locale : fallbackLocale ?? "nl"}>{plain(fieldText(snapshot?.fields, name, fallback))}</span><EditField name={name} label={label}/></>;
}

export function InlineSections() {
  const {snapshot, preview} = useInlineCms();
  return <PublishedSections snapshot={snapshot} privatePreview={preview} />;
}

const isCmsLocale = (value?: string): value is CmsLocale => (cmsLocales as readonly string[]).includes(value ?? "");
/** A private preview handed to the phone-sized preview frame (same tab, same origin). */
const frameKey = (path: string, locale: string) => `cms-preview:${locale}:${path}`;

/**
 * Inline CMS for a public page. Editors (platform super admin) switch between Bewerken and Bekijken; a pencil opens the
 * editor as a panel beside the page, so the page itself stays visible. A saved draft can be previewed in place (desktop)
 * or in a phone-sized frame (mobile) before it is published.
 * `nativeFallback`: the page carries its own text in every language, so the editor works in the language shown and another
 * language's publication contributes its photo only.
 */
export function InlineCms({ binding, published, children, locale = "nl", nativeFallback = false }: {binding: Binding; published?: Snapshot; children: ReactNode; locale?: CmsLocale; nativeFallback?: boolean}) {
  const router = useRouter();
  const {account} = usePublicSession();
  const [editing, setEditing] = useState(false);
  const [focus, setFocus] = useState<string>();
  const [preview, setPreview] = useState<Snapshot>();
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [frame, setFrame] = useState(false);
  const [row, setRow] = useState<DocumentRow>();
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState("");
  const [guard, setGuard] = useState({dirty: false, busy: false});
  const authorized = Boolean(account?.capabilities.includes("pages.view") && account.capabilities.includes("pages.update") &&
    account.roles.some(role => role.scope_type === "platform" && role.key === "super_admin") && account.active_context?.scope_type === "platform");
  const pathname = usePathname();
  const segment = pathname?.split("/")[1];
  const uiLocale = segment ?? locale;
  const editLocale: CmsLocale = nativeFallback && isCmsLocale(segment) ? segment : locale;
  const t = uiLocale === "fr" ? {edit:"Modifier",view:"Voir",seo:"SEO et publication",manage:"Gérer le contenu",preview:"Aperçu privé",discard:"Abandonner les modifications non enregistrées ?",panel:"Modifier la page",close:"Fermer l’éditeur",all:"Tous les champs",loading:"Chargement du contenu…",none:"Aucun brouillon n’existe encore pour cette page.",desktop:"Ordinateur",mobile:"Mobile",frame:"Aperçu mobile"}
    : uiLocale === "de" ? {edit:"Bearbeiten",view:"Ansehen",seo:"SEO und Veröffentlichung",manage:"Inhalte verwalten",preview:"Private Vorschau",discard:"Nicht gespeicherte Änderungen verwerfen?",panel:"Seite bearbeiten",close:"Editor schließen",all:"Alle Felder",loading:"Inhalte werden geladen…",none:"Für diese Seite gibt es noch keinen Entwurf.",desktop:"Desktop",mobile:"Mobil",frame:"Mobile Vorschau"}
    : uiLocale === "en" ? {edit:"Edit",view:"View",seo:"SEO and publishing",manage:"Manage content",preview:"Private preview",discard:"Discard unsaved changes?",panel:"Edit page",close:"Close editor",all:"All fields",loading:"Loading content…",none:"There is no draft for this page yet.",desktop:"Desktop",mobile:"Mobile",frame:"Mobile preview"}
    : {edit:"Bewerken",view:"Bekijken",seo:"SEO en publicatie",manage:"Inhoud beheren",preview:"Privévoorbeeld",discard:"Niet opgeslagen wijzigingen weggooien?",panel:"Pagina bewerken",close:"Editor sluiten",all:"Alle velden",loading:"Inhoud laden…",none:"Voor deze pagina bestaat nog geen concept.",desktop:"Desktop",mobile:"Mobiel",frame:"Mobiel voorbeeld"};

  useEffect(() => {
    if (!authorized) { setEditing(false); setFocus(undefined); setPreview(undefined); setResolved(false); setRow(undefined); }
  }, [authorized]);

  // Inside the phone-sized preview frame: show the private preview the editor handed over, without the editing chrome.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("cms_frame") !== "preview") return;
    setFrame(true);
    try { const stored = sessionStorage.getItem(frameKey(binding.path, editLocale)); if (stored) setPreview(JSON.parse(stored) as Snapshot); } catch { /* No preview to show. */ }
  }, [binding.path, editLocale]);

  useEffect(() => {
    if (!focus || !authorized) return;
    const controller = new AbortController();
    async function find() {
      setResolved(false); setError("");
      let page = 1;
      while (!controller.signal.aborted) {
        const result = await api<DocumentRow[]>("/content" + query({type:"page", q: binding.path, per_page: 100, page}), {signal: controller.signal});
        if (controller.signal.aborted) return;
        const found = result.data.find(item => item.path === binding.path && item.scope_type === "platform");
        if (found || page >= (result.meta?.last_page ?? 1)) { setRow(found); setResolved(true); return; }
        page++;
      }
    }
    void find().catch(e => { if (!controller.signal.aborted) setError(errorMessage(e)); });
    return () => controller.abort();
  }, [focus, authorized, binding.path]);

  function openField(key:string) {
    const url=new URL(window.location.href);url.searchParams.set("cms_edit",key);
    window.history.pushState(null,"",url.pathname+url.search+url.hash);setFocus(key);
  }
  useEffect(()=>{
    const sync=()=>{const value=new URLSearchParams(window.location.search).get("cms_edit");setFocus(value && /^[a-z][a-z0-9_.-]{0,80}$/i.test(value)?value:undefined);};
    sync();window.addEventListener("popstate",sync);return()=>window.removeEventListener("popstate",sync);
  },[]);
  const close = () => {const url=new URL(window.location.href);url.searchParams.delete("cms_edit");window.history.replaceState(null,"",url.pathname+url.search+url.hash); setFocus(undefined); setResolved(false); setError(""); setGuard({dirty:false,busy:false}); };
  const requestClose = () => { if (!guard.dirty || window.confirm(t.discard)) close(); };
  const activePreview = authorized ? preview : undefined;
  const panelOpen = Boolean(authorized && focus && !activePreview && !frame);

  useEffect(() => {
    document.body.classList.toggle("cms-panel-open", panelOpen);
    if (!panelOpen) return;
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape" && !guard.busy && (!guard.dirty || window.confirm(t.discard))) close(); };
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("keydown", escape); document.body.classList.remove("cms-panel-open"); };
    // close() only clears local state and the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelOpen, guard, t.discard]);

  // A page with its own text per language never shows another language's wording; that publication only lends its photo.
  const own = nativeFallback && published && published.locale !== editLocale
    ? {...published, fields: Object.fromEntries(Object.entries(published.fields).filter(([key]) => key.startsWith("hero.image"))), media: published.media?.filter(item => item.field_key === "hero.image"), seo: {}}
    : published;
  const snapshot = activePreview ? {...activePreview, fields: {...binding.fields, ...activePreview.fields}} : own;
  const editMode = editing || Boolean(focus);
  const textKeys = textFields.map(([key]) => key).filter(key => key in binding.fields);

  function showPreview(value?: Snapshot) {
    setPreview(value); close();
    if (value) try { sessionStorage.setItem(frameKey(binding.path, editLocale), JSON.stringify(value)); } catch { /* Mobile preview unavailable; desktop preview still works. */ }
  }

  const toolbar = authorized && !frame && <div className="cms-ui cms-toolbar" role="toolbar" aria-label="Inline CMS">
    <strong>Inline CMS · {editLocale.toUpperCase()}</strong>
    <button type="button" aria-pressed={editMode && !activePreview} disabled={guard.busy} onClick={() => { setEditing(true); if (activePreview) {setPreview(undefined); openField("hero.title");} }}><Pencil size={16} aria-hidden="true" /> {t.edit}</button>
    <button type="button" aria-pressed={!editMode || Boolean(activePreview)} disabled={guard.busy} onClick={() => { if (guard.dirty && !window.confirm(t.discard)) return; setEditing(false); setPreview(undefined); close(); }}><Eye size={16} aria-hidden="true" /> {t.view}</button>
    {activePreview && <>
      <strong className="cms-toolbar-preview">{t.preview} · {activePreview.locale.toUpperCase()}</strong>
      <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}><Monitor size={16} aria-hidden="true" /> {t.desktop}</button>
      <button type="button" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}><Smartphone size={16} aria-hidden="true" /> {t.mobile}</button>
    </>}
    {editMode && !activePreview && <>
      <button type="button" onClick={() => openField("hero.title")} disabled={guard.busy}>{t.all}</button>
      <button type="button" onClick={() => openField("seo.title")} disabled={guard.busy}>{t.seo}</button>
      <Link href={`/${uiLocale}/dashboard/admin?section=content`}>{t.manage}</Link>
    </>}
  </div>;

  return <Inline.Provider value={{snapshot, fallbackLocale: nativeFallback ? editLocale : "nl", editing: authorized && editMode && !activePreview && !frame, preview: Boolean(activePreview),
    canUseMedia: account?.capabilities.includes("media.view") && account.capabilities.includes("media.edit"), open: openField}}>
    {toolbar}
    {authorized && !frame && locale !== "nl" && (!nativeFallback || (published && published.locale !== editLocale)) && <p className="cms-translation-note" role="status" lang={editLocale}>
      {editLocale === "fr" ? (published?.locale === editLocale || activePreview ? "Champs CMS en français. D’autres contenus du site peuvent encore être en anglais." : "Pas encore de publication CMS en français. Le texte du site est affiché.") : editLocale === "en" ? (published?.locale === editLocale || activePreview ? "CMS fields are in English. Additional site content may still be in Dutch." : "No English CMS publication yet. Showing the site’s own text.") : (published?.locale === editLocale || activePreview ? "CMS-Felder auf Deutsch. Weitere Seiteninhalte können noch auf Niederländisch sein." : "Noch keine deutsche CMS-Veröffentlichung. Der eigene Seitentext wird angezeigt.")}
    </p>}
    {children}
    {activePreview && device === "mobile" && !frame && <div className="cms-ui cms-device" role="dialog" aria-label={t.frame}>
      <div className="cms-device-bar"><strong>{t.frame} · {activePreview.locale.toUpperCase()}</strong><button type="button" onClick={() => setDevice("desktop")}><X size={16} aria-hidden="true" /> {t.desktop}</button></div>
      <iframe title={t.frame} src={`${pathname}?cms_frame=preview`} />
    </div>}
    {panelOpen && <aside className="cms-ui cms-panel" aria-label={t.panel}>
      <header className="cms-panel-head"><h2>{t.panel} <span>{editLocale.toUpperCase()}</span></h2>
        <button type="button" className="cms-panel-close" disabled={guard.busy} onClick={requestClose} aria-label={t.close} title={t.close}><X size={18} aria-hidden="true" /></button></header>
      <div className="cms-panel-body">
        {error ? <p className="cms-error" role="alert">{error}</p> : !resolved ? <p role="status">{t.loading}</p> : !row && !account?.capabilities.includes("pages.create") ? <p>{t.none}</p> :
          <CmsEditor layout="panel" textKeys={textKeys} row={row} binding={binding} initialSeo={published?.locale === editLocale ? published.seo : undefined} scope={platformScope} locale={editLocale} capabilities={account!.capabilities}
            platformAdmin={account?.roles.some(role => role.scope_type === "platform" && role.key === "super_admin")}
            onGuardChange={setGuard} focus={focus} close={close} onPreview={showPreview} onChange={() => router.refresh()}/>}
      </div>
    </aside>}
  </Inline.Provider>;
}
