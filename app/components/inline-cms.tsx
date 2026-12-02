"use client";

import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import { useRouter , usePathname} from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, errorMessage } from "../api-client";
import { usePublicSession } from "./public-site-chrome";
import { fieldText, platformScope, query, type Binding, type CmsLocale, type DocumentRow, type Snapshot } from "../cms";
import { CmsEditor } from "./cms-editor";
import { PublishedSections } from "./cms-sections";
import "../cms.css";

const Inline = createContext<{snapshot?: Snapshot; fallbackLocale?: CmsLocale; editing?: boolean; preview?: boolean; canUseMedia?: boolean; open?: (key: string) => void}>({});
export const useInlineCms = () => useContext(Inline);

export function EditField({ name, label }: {name: string; label: string}) {
  const {editing, open, canUseMedia} = useInlineCms();
  if (!editing || (name === "hero.image" && !canUseMedia)) return null;
  return <button type="button" className="cms-pencil" aria-label={label + " bewerken"} title={label + " bewerken"} onClick={() => open?.(name)}><Pencil size={14} aria-hidden="true" /></button>;
}

export function InlineText({ name, fallback, label }: {name: string; fallback: string; label: string}) {
  const {snapshot, fallbackLocale} = useInlineCms();
  return <><span lang={typeof snapshot?.fields[name] === "string" ? snapshot.locale : fallbackLocale ?? "nl"}>{fieldText(snapshot?.fields, name, fallback)}</span><EditField name={name} label={label}/></>;
}

export function InlineSections() {
  const {snapshot, preview} = useInlineCms();
  return <PublishedSections snapshot={snapshot} privatePreview={preview} />;
}

export function InlineCms({ binding, published, children, locale = "nl", nativeFallback = false }: {binding: Binding; published?: Snapshot; children: ReactNode; locale?: CmsLocale; nativeFallback?: boolean}) {
  const router = useRouter();
  const {account} = usePublicSession();
  const [editing, setEditing] = useState(false);
  const [focus, setFocus] = useState<string>();
  const [preview, setPreview] = useState<Snapshot>();
  const [row, setRow] = useState<DocumentRow>();
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState("");
  const [guard, setGuard] = useState({dirty: false, busy: false});
  const authorized = Boolean(account?.capabilities.includes("pages.view") && account.capabilities.includes("pages.update") &&
    account.roles.some(role => role.scope_type === "platform" && role.key === "super_admin") && account.active_context?.scope_type === "platform");
  const uiLocale = usePathname()?.split("/")[1] ?? locale;
  const t = uiLocale === "fr" ? {edit:"Modifier",view:"Voir",seo:"SEO et publication",manage:"Gérer le contenu",preview:"Aperçu privé",discard:"Abandonner les modifications non enregistrées ?"} : locale === "de" ? {edit:"Bearbeiten",view:"Ansehen",seo:"SEO und Veröffentlichung",manage:"Inhalte verwalten",preview:"Private Vorschau",discard:"Nicht gespeicherte Änderungen verwerfen?"} : locale === "en" ? {edit:"Edit",view:"View",seo:"SEO and publishing",manage:"Manage content",preview:"Private preview",discard:"Discard unsaved changes?"} : {edit:"Bewerken",view:"Bekijken",seo:"SEO en publicatie",manage:"Inhoud beheren",preview:"Privévoorbeeld",discard:"Niet opgeslagen wijzigingen weggooien?"};

  useEffect(() => {
    if (!authorized) { setEditing(false); setFocus(undefined); setPreview(undefined); setResolved(false); setRow(undefined); }
  }, [authorized]);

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
  const snapshot = activePreview ? {...activePreview, fields: {...binding.fields, ...activePreview.fields}} : published;
  const editMode = editing || Boolean(focus);
  const toolbar = authorized && <div className="cms-ui cms-toolbar" role="toolbar" aria-label="Inline CMS">
    <strong>Inline CMS</strong>
    <button type="button" aria-pressed={editMode && !activePreview} disabled={guard.busy} onClick={() => { setEditing(true); if (activePreview) {setPreview(undefined); openField("hero.title");} }}><Pencil size={16} aria-hidden="true" /> {t.edit}</button>
    <button type="button" aria-pressed={!editMode || Boolean(activePreview)} disabled={guard.busy} onClick={() => { if (guard.dirty && !window.confirm(t.discard)) return; setEditing(false); setPreview(undefined); close(); }}><Eye size={16} aria-hidden="true" /> {t.view}</button>
    {activePreview && <strong>{t.preview} · {locale.toUpperCase()}</strong>}
    {editMode && !activePreview && <><button type="button" onClick={() => openField("seo.title")} disabled={guard.busy}>{t.seo}</button><Link href={`/${locale === "de" ? "en" : locale}/dashboard/admin?section=content`}>{t.manage}</Link></>}
  </div>;
  if(authorized && focus && !activePreview) return <main className="workspace cms-ui cms-stack">{toolbar}<header className="ns-page-head"><h1>Pagina bewerken</h1><button type="button" disabled={guard.busy} onClick={requestClose}>Terug naar pagina</button></header>
      {error ? <p role="alert">{error}</p> : !resolved ? <p role="status">Inhoud laden…</p> : !row && !account?.capabilities.includes("pages.create") ? <p>Voor deze pagina bestaat nog geen concept.</p> :
        <CmsEditor row={row} binding={binding} initialSeo={published?.locale === locale ? published.seo : undefined} scope={platformScope} locale={locale} capabilities={account!.capabilities}
          platformAdmin={account?.roles.some(role => role.scope_type === "platform" && role.key === "super_admin")}
          onGuardChange={setGuard} focus={focus} close={close} onPreview={value => {setPreview(value); close();}} onChange={() => router.refresh()}/>}
  </main>;
  return <Inline.Provider value={{snapshot, fallbackLocale: nativeFallback ? locale : "nl", editing: authorized && editing && !activePreview, preview: Boolean(activePreview),
    canUseMedia: account?.capabilities.includes("media.view") && account.capabilities.includes("media.edit"), open: openField}}>
    {toolbar}
    {locale !== "nl" && (!nativeFallback || (published && published.locale !== locale)) && <p className="cms-translation-note" role="status" lang={locale}>
      {locale === "fr" ? (published?.locale === locale || activePreview ? "Champs CMS en français. D’autres contenus du site peuvent encore être en anglais." : "Traduction française manquante. Contenu de secours affiché.") : locale === "en" ? (published?.locale === locale || activePreview ? "CMS fields are in English. Additional site content may still be in Dutch." : "English translation missing. Showing Dutch fallback content.") : (published?.locale === locale || activePreview ? "CMS-Felder auf Deutsch. Weitere Seiteninhalte können noch auf Niederländisch sein." : "Deutsche Übersetzung fehlt. Niederländische Inhalte werden angezeigt.")}
    </p>}
    {children}
  </Inline.Provider>;
}
