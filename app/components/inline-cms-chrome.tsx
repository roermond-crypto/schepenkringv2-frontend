"use client";

import Link from "next/link";
import { Eye, Monitor, Pencil, Smartphone, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, type Dispatch, type SetStateAction } from "react";
import { api, errorMessage, type Account } from "../api-client";
import { platformScope, query, textFields, type Binding, type CmsLocale, type DocumentRow, type Snapshot } from "../cms";
import { CmsEditor } from "./cms-editor";

type Guard = { dirty: boolean; busy: boolean };
export type InlineCmsChromeProps = {
  slot: "top" | "bottom";
  binding: Binding; published?: Snapshot; locale: CmsLocale; nativeFallback: boolean; account: Account; pathname: string | null;
  uiLocale: string; editLocale: CmsLocale; editMode: boolean; activePreview?: Snapshot; panelOpen: boolean; focus?: string;
  device: "desktop" | "mobile"; row?: DocumentRow; resolved: boolean; error: string; guard: Guard;
  setEditing: Dispatch<SetStateAction<boolean>>; setPreview: Dispatch<SetStateAction<Snapshot | undefined>>; setDevice: Dispatch<SetStateAction<"desktop" | "mobile">>;
  setRow: Dispatch<SetStateAction<DocumentRow | undefined>>; setResolved: Dispatch<SetStateAction<boolean>>; setError: Dispatch<SetStateAction<string>>; setGuard: Dispatch<SetStateAction<Guard>>;
  openField: (key: string) => void; close: () => void; showPreview: (value?: Snapshot) => void;
};

const copy = (uiLocale: string) => uiLocale === "fr" ? {edit:"Modifier",view:"Voir",seo:"SEO et publication",manage:"Gérer le contenu",preview:"Aperçu privé",discard:"Abandonner les modifications non enregistrées ?",panel:"Modifier la page",close:"Fermer l’éditeur",all:"Tous les champs",loading:"Chargement du contenu…",none:"Aucun brouillon n’existe encore pour cette page.",desktop:"Ordinateur",mobile:"Mobile",frame:"Aperçu mobile"}
  : uiLocale === "de" ? {edit:"Bearbeiten",view:"Ansehen",seo:"SEO und Veröffentlichung",manage:"Inhalte verwalten",preview:"Private Vorschau",discard:"Nicht gespeicherte Änderungen verwerfen?",panel:"Seite bearbeiten",close:"Editor schließen",all:"Alle Felder",loading:"Inhalte werden geladen…",none:"Für diese Seite gibt es noch keinen Entwurf.",desktop:"Desktop",mobile:"Mobil",frame:"Mobile Vorschau"}
  : uiLocale === "en" ? {edit:"Edit",view:"View",seo:"SEO and publishing",manage:"Manage content",preview:"Private preview",discard:"Discard unsaved changes?",panel:"Edit page",close:"Close editor",all:"All fields",loading:"Loading content…",none:"There is no draft for this page yet.",desktop:"Desktop",mobile:"Mobile",frame:"Mobile preview"}
  : {edit:"Bewerken",view:"Bekijken",seo:"SEO en publicatie",manage:"Inhoud beheren",preview:"Privévoorbeeld",discard:"Niet opgeslagen wijzigingen weggooien?",panel:"Pagina bewerken",close:"Editor sluiten",all:"Alle velden",loading:"Inhoud laden…",none:"Voor deze pagina bestaat nog geen concept.",desktop:"Desktop",mobile:"Mobiel",frame:"Mobiel voorbeeld"};

/**
 * Editor-only part of the inline CMS (loaded with next/dynamic only for a signed-in editor): the toolbar and translation
 * note above the page ("top"), and the editor panel and phone-sized preview frame below it ("bottom").
 */
export function InlineCmsChrome(props: InlineCmsChromeProps) {
  return props.slot === "top" ? <Top {...props} /> : <Bottom {...props} />;
}

function Top({ locale, nativeFallback, published, uiLocale, editLocale, editMode, activePreview, device, guard, setEditing, setPreview, setDevice, openField, close }: InlineCmsChromeProps) {
  const t = copy(uiLocale);
  return <>
    <div className="cms-ui cms-toolbar" role="toolbar" aria-label="Inline CMS">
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
    </div>
    {locale !== "nl" && (!nativeFallback || (published && published.locale !== editLocale)) && <p className="cms-translation-note" role="status" lang={editLocale}>
      {editLocale === "fr" ? (published?.locale === editLocale || activePreview ? "Champs CMS en français. D’autres contenus du site peuvent encore être en anglais." : "Pas encore de publication CMS en français. Le texte du site est affiché.") : editLocale === "en" ? (published?.locale === editLocale || activePreview ? "CMS fields are in English. Additional site content may still be in Dutch." : "No English CMS publication yet. Showing the site’s own text.") : (published?.locale === editLocale || activePreview ? "CMS-Felder auf Deutsch. Weitere Seiteninhalte können noch auf Niederländisch sein." : "Noch keine deutsche CMS-Veröffentlichung. Der eigene Seitentext wird angezeigt.")}
    </p>}
  </>;
}

function Bottom({ binding, published, account, pathname, uiLocale, editLocale, activePreview, panelOpen, focus, device, row, resolved, error, guard, setDevice, setRow, setResolved, setError, setGuard, close, showPreview }: InlineCmsChromeProps) {
  const router = useRouter();
  const t = copy(uiLocale);
  const textKeys = textFields.map(([key]) => key).filter(key => key in binding.fields);
  const requestClose = () => { if (!guard.dirty || window.confirm(t.discard)) close(); };

  useEffect(() => {
    if (!focus) return;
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
  }, [focus, binding.path, setRow, setResolved, setError]);

  useEffect(() => {
    document.body.classList.toggle("cms-panel-open", panelOpen);
    if (!panelOpen) return;
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape" && !guard.busy && (!guard.dirty || window.confirm(t.discard))) close(); };
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("keydown", escape); document.body.classList.remove("cms-panel-open"); };
    // close() only clears local state and the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelOpen, guard, t.discard]);

  return <>
    {activePreview && device === "mobile" && <div className="cms-ui cms-device" role="dialog" aria-label={t.frame}>
      <div className="cms-device-bar"><strong>{t.frame} · {activePreview.locale.toUpperCase()}</strong><button type="button" onClick={() => setDevice("desktop")}><X size={16} aria-hidden="true" /> {t.desktop}</button></div>
      <iframe title={t.frame} src={`${pathname}?cms_frame=preview`} />
    </div>}
    {panelOpen && <aside className="cms-ui cms-panel" aria-label={t.panel}>
      <header className="cms-panel-head"><h2>{t.panel} <span>{editLocale.toUpperCase()}</span></h2>
        <button type="button" className="cms-panel-close" disabled={guard.busy} onClick={requestClose} aria-label={t.close} title={t.close}><X size={18} aria-hidden="true" /></button></header>
      <div className="cms-panel-body">
        {error ? <p className="cms-error" role="alert">{error}</p> : !resolved ? <p role="status">{t.loading}</p> : !row && !account.capabilities.includes("pages.create") ? <p>{t.none}</p> :
          <CmsEditor layout="panel" textKeys={textKeys} row={row} binding={binding} initialSeo={published?.locale === editLocale ? published.seo : undefined} scope={platformScope} locale={editLocale} capabilities={account.capabilities}
            platformAdmin={account.roles.some(role => role.scope_type === "platform" && role.key === "super_admin")}
            onGuardChange={setGuard} focus={focus} close={close} onPreview={showPreview} onChange={() => router.refresh()}/>}
      </div>
    </aside>}
  </>;
}
