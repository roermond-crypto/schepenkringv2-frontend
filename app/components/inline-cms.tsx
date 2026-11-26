"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, errorMessage, type Account } from "../api-client";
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
  const [account, setAccount] = useState<Account>();
  const [editing, setEditing] = useState(false);
  const [focus, setFocus] = useState<string>();
  const [preview, setPreview] = useState<Snapshot>();
  const [row, setRow] = useState<DocumentRow>();
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState("");
  const [guard, setGuard] = useState({dirty: false, busy: false});
  const authorized = Boolean(account?.capabilities.includes("pages.view") && account.capabilities.includes("pages.update") &&
    account.roles.some(role => role.scope_type === "platform") && account.active_context?.scope_type === "platform");

  useEffect(() => {
    let controller: AbortController | undefined;
    function refresh() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      api<Account>("/me", {signal: request.signal}).then(({data}) => {
        if (!request.signal.aborted) setAccount(data);
      }).catch(() => { if (!request.signal.aborted) setAccount(undefined); });
    }
    refresh();
    const session = typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel("nauticsecure.session");
    session?.addEventListener("message", refresh);
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => { controller?.abort(); session?.close(); window.removeEventListener("focus", refresh); window.clearInterval(timer); };
  }, []);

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
  const requestClose = () => { if (!guard.dirty || window.confirm("Niet opgeslagen wijzigingen weggooien?")) close(); };
  const activePreview = authorized ? preview : undefined;
  const snapshot = activePreview ? {...activePreview, fields: {...binding.fields, ...activePreview.fields}} : published;
  if(authorized && focus && !activePreview) return <main className="workspace cms-ui cms-stack"><header className="ns-page-head"><h1>Pagina bewerken</h1><button type="button" disabled={guard.busy} onClick={requestClose}>Terug naar pagina</button></header>
      {error ? <p role="alert">{error}</p> : !resolved ? <p role="status">Inhoud laden…</p> : !row && !account?.capabilities.includes("pages.create") ? <p>Voor deze pagina bestaat nog geen concept.</p> :
        <CmsEditor row={row} binding={binding} initialSeo={published?.locale === locale ? published.seo : undefined} scope={platformScope} locale={locale} capabilities={account!.capabilities}
          platformAdmin={account?.roles.some(role => role.scope_type === "platform" && role.key === "super_admin")}
          onGuardChange={setGuard} focus={focus} close={close} onPreview={value => {setPreview(value); close();}} onChange={() => router.refresh()}/>}
  </main>;
  return <Inline.Provider value={{snapshot, fallbackLocale: nativeFallback ? locale : "nl", editing: authorized && editing && !activePreview, preview: Boolean(activePreview),
    canUseMedia: account?.capabilities.includes("media.view") && account.capabilities.includes("media.edit"), open: openField}}>
    {authorized && <div className="cms-ui cms-toolbar">
      {activePreview ? <><strong>Privévoorbeeld · {locale.toUpperCase()}</strong><button type="button" onClick={() => {setPreview(undefined); openField("hero.title");}}>Terug naar bewerken</button></> :
        <><button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Bewerken stoppen" : "Pagina bewerken"}</button>
          {editing && <><button type="button" onClick={() => openField("seo.title")}>SEO en publicatie</button><Link href="/admin/content">Inhoud beheren</Link></>}</>}
    </div>}
    {locale !== "nl" && (!nativeFallback || (published && published.locale !== locale)) && <p className="cms-translation-note" role="status" lang={locale}>
      {locale === "en" ? (published?.locale === locale || activePreview ? "CMS fields are in English. Additional site content may still be in Dutch." : "English translation missing. Showing Dutch fallback content.") : (published?.locale === locale || activePreview ? "CMS-Felder auf Deutsch. Weitere Seiteninhalte können noch auf Niederländisch sein." : "Deutsche Übersetzung fehlt. Niederländische Inhalte werden angezeigt.")}
    </p>}
    {children}
  </Inline.Provider>;
}
