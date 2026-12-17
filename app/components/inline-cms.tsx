"use client";

import dynamic from "next/dynamic";
import { Pencil } from "lucide-react";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePublicSession } from "./public-site-chrome";
import { cmsLocales, fieldText, type Binding, type CmsLocale, type DocumentRow, type Snapshot } from "../cms";
import { PublishedSections } from "./cms-published-sections";
import { RichView } from "./cms-rich-view";
import type { InlineCmsChromeProps } from "./inline-cms-chrome";
import "../cms.css";

/**
 * The editing chrome (toolbar, editor panel with CmsEditor, mobile preview frame) is only loaded for a signed-in editor:
 * visitors download none of it. It renders client-side after the session is known, exactly as before (the session itself
 * is only known client-side).
 */
const InlineCmsChrome = dynamic<InlineCmsChromeProps>(() => import("./inline-cms-chrome").then(module => module.InlineCmsChrome), { ssr: false });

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
 * State lives here (so the page never remounts when the chrome arrives); the chrome module holds everything editor-only.
 */
export function InlineCms({ binding, published, children, locale = "nl", nativeFallback = false }: {binding: Binding; published?: Snapshot; children: ReactNode; locale?: CmsLocale; nativeFallback?: boolean}) {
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

  useEffect(() => {
    if (!authorized) { setEditing(false); setFocus(undefined); setPreview(undefined); setResolved(false); setRow(undefined); }
  }, [authorized]);

  // Inside the phone-sized preview frame: show the private preview the editor handed over, without the editing chrome.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("cms_frame") !== "preview") return;
    setFrame(true);
    try { const stored = sessionStorage.getItem(frameKey(binding.path, editLocale)); if (stored) setPreview(JSON.parse(stored) as Snapshot); } catch { /* No preview to show. */ }
  }, [binding.path, editLocale]);

  function openField(key:string) {
    const url=new URL(window.location.href);url.searchParams.set("cms_edit",key);
    window.history.pushState(null,"",url.pathname+url.search+url.hash);setFocus(key);
  }
  useEffect(()=>{
    const sync=()=>{const value=new URLSearchParams(window.location.search).get("cms_edit");setFocus(value && /^[a-z][a-z0-9_.-]{0,80}$/i.test(value)?value:undefined);};
    sync();window.addEventListener("popstate",sync);return()=>window.removeEventListener("popstate",sync);
  },[]);
  const close = () => {const url=new URL(window.location.href);url.searchParams.delete("cms_edit");window.history.replaceState(null,"",url.pathname+url.search+url.hash); setFocus(undefined); setResolved(false); setError(""); setGuard({dirty:false,busy:false}); };
  const activePreview = authorized ? preview : undefined;
  const panelOpen = Boolean(authorized && focus && !activePreview && !frame);

  // A page with its own text per language never shows another language's wording; that publication only lends its photo.
  const own = nativeFallback && published && published.locale !== editLocale
    ? {...published, fields: Object.fromEntries(Object.entries(published.fields).filter(([key]) => key.startsWith("hero.image"))), media: published.media?.filter(item => item.field_key === "hero.image"), seo: {}}
    : published;
  const snapshot = activePreview ? {...activePreview, fields: {...binding.fields, ...activePreview.fields}} : own;
  const editMode = editing || Boolean(focus);

  function showPreview(value?: Snapshot) {
    setPreview(value); close();
    if (value) try { sessionStorage.setItem(frameKey(binding.path, editLocale), JSON.stringify(value)); } catch { /* Mobile preview unavailable; desktop preview still works. */ }
  }

  const chrome: Omit<InlineCmsChromeProps, "slot"> | undefined = authorized && !frame && account ? {
    binding, published, locale, nativeFallback, account, pathname, uiLocale, editLocale, editMode, activePreview, panelOpen, focus, device, row, resolved, error, guard,
    setEditing, setPreview, setDevice, setRow, setResolved, setError, setGuard, openField, close, showPreview,
  } : undefined;

  return <Inline.Provider value={{snapshot, fallbackLocale: nativeFallback ? editLocale : "nl", editing: authorized && editMode && !activePreview && !frame, preview: Boolean(activePreview),
    canUseMedia: account?.capabilities.includes("media.view") && account.capabilities.includes("media.edit"), open: openField}}>
    {chrome && <InlineCmsChrome slot="top" {...chrome} />}
    {children}
    {chrome && <InlineCmsChrome slot="bottom" {...chrome} />}
  </Inline.Provider>;
}
