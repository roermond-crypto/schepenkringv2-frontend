"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {ResourcePage,useResourcePage} from "./resource-page";
import {ApiState,useApi} from "./api-state";
import {AdminStatus} from "./admin-module";
import type {CmsDocument} from "../cms";
import { useEffect, useState } from "react";
import { api, errorMessage } from "../api-client";
import { cmsLocales, platformScope, query, type CmsLocale, type DocumentRow, type Scope } from "../cms";
import { CmsEditor } from "./cms-editor";
import { CmsReviews } from "./cms-reviews";
import { useSession } from "./session-workspace";
import { useCmsCopy } from "./cms-copy";
import { Blocks, ChevronRight, Image as ImageIcon, LayoutTemplate, Plus, Search } from "lucide-react";
import { EmptyState, Skeleton, StatusBadge, statusTone } from "./ui";
import "../admin-center.css";

export function ContentManager() {
  const {scopeQuery, revision} = useSession();
  return <ScopedContentManager key={scopeQuery + ":" + revision} />;
}

function ScopedContentManager() {
  const {account, scopeQuery, platformAdmin} = useSession();
  const can = (key: string) => account.capabilities.includes(key);
  const c = useCmsCopy();
  const allowed = can("pages.view");
  const scope = account.active_context ?? platformScope;
  const requestedLocale=useSearchParams().get("locale");
  const [locale, setLocale] = useState<CmsLocale>(cmsLocales.includes(requestedLocale as CmsLocale) ? requestedLocale as CmsLocale : "nl");
  const [type, setType] = useState<"page" | "block">("page");
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [last, setLast] = useState(1);
  const [rows, setRows] = useState<DocumentRow[]>([]);
  const route = useResourcePage("content");
  const detail = useApi<CmsDocument>(route.id ? "/content/"+encodeURIComponent(route.id)+"?locale="+locale : null);
  const selected = route.creating ? "new" : detail.result?.data;
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!allowed || route.id || route.creating) return;
    const controller = new AbortController();
    const params = new URLSearchParams(scopeQuery);
    new URLSearchParams(query({type,status,q:term,page})).forEach((value,key) => params.set(key,value));
    setLoading(true); setError("");
    api<DocumentRow[]>("/content?" + params, {signal: controller.signal}).then(({data,meta}) => {
      if (controller.signal.aborted) return;
      setRows(data); setLast(meta?.last_page ?? 1);
    }).catch(e => { if (!controller.signal.aborted) setError(errorMessage(e)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [allowed, scopeQuery, status, type, page, term, refresh, route.id, route.creating]);
  if (!allowed) return <p role="alert">{c("Je hebt geen toegang tot de inhoudswerkruimte.")}</p>;

  if (route.id && !selected) return <ResourcePage title={c("Inhoud")} back={route.href()}><ApiState error={detail.error} retry={detail.reload}/></ResourcePage>;
  if (selected && selected !== "new" && !route.editing) return <ResourcePage title={selected.key} back={route.href()} edit={can("pages.update") ? route.href(selected.id,true) : undefined}><section className="cms-card"><AdminStatus value={selected.status}/><dl className="ns-detail"><div><dt>Route</dt><dd>{selected.path}</dd></div><div><dt>Versie</dt><dd>{selected.version}</dd></div><div><dt>Taal</dt><dd>{locale}</dd></div></dl><h3>{typeof selected.draft?.fields["hero.title"] === "string" ? selected.draft.fields["hero.title"] : selected.key}</h3><p>{typeof selected.draft?.fields["hero.description"] === "string" ? selected.draft.fields["hero.description"] : ""}</p><p>{selected.publications.length} publicaties</p></section></ResourcePage>;
  if (selected) {
    const row = selected === "new" ? undefined : selected;
    const target: Scope = row ?? scope;
    return <section className="cms-ui cms-stack">
      <Link className="ag-btn" href={route.href(row?.id)} style={{ justifySelf: "start" }}>← {c("Annuleren")}</Link>
      <div className="ag-hero"><span className="ag-hero-icon ui-chip-rose" aria-hidden="true">{row?.type === "block" ? <Blocks size={24} /> : <LayoutTemplate size={24} />}</span><div className="ag-hero-main"><h2 className="ag-title">{row?.key ?? c("Nieuw inhoudsitem")}</h2><div className="ag-hero-meta">{row && <><span className="ag-code">{row.path}</span><StatusBadge tone="neutral" dot={false}>{locale.toUpperCase()}</StatusBadge><span className="ag-muted">{c("versie")} {row.version}</span></>}</div></div></div>
      <CmsEditor key={row?.id ?? "new"} row={row} scope={{scope_type:target.scope_type, scope_id:target.scope_id}}
        locale={locale} context={scopeQuery} capabilities={account.capabilities} platformAdmin={platformAdmin} onChange={() => setRefresh(n => n + 1)}
        onCreated={id => route.open(id,true,{locale})} close={() => route.open(row?.id,false,{locale})} />
    </section>;
  }

  return <section className="cms-ui ag-stack">
    {can("pages.publish") && <CmsReviews actorId={account.id} />}
    <form className="ag-toolbar" role="search" onSubmit={e => {e.preventDefault(); setPage(1); setTerm(q);}}>
      <label className="ag-search"><Search size={16} aria-hidden="true" /><input type="search" value={q} maxLength={100} onChange={e => setQ(e.target.value)} placeholder={c("Zoek een pagina of blok…")} aria-label={c("Zoeken")} /></label>
      <nav className="ag-seg" aria-label={c("Weergave")}>{(["page", "block"] as const).map(value => <button key={value} type="button" aria-pressed={type === value} onClick={() => { setPage(1); setType(value); }}>{value === "page" ? c("Pagina’s") : c("Blokken")}</button>)}</nav>
      <Select className="ag-select" aria-label={c("Status")} value={status} onChange={e => {setPage(1); setStatus(e.target.value as typeof status);}}><option value="active">{c("Actief")}</option><option value="archived">{c("Gearchiveerd")}</option></Select>
      <Select className="ag-select" aria-label={c("Bewerktaal")} value={locale} onChange={e => setLocale(e.target.value as CmsLocale)}>{cmsLocales.map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}</Select>
      <span className="ag-spacer" />
      {can("media.view") && <Link className="ag-btn" href={"/admin/media" + scopeQuery}><ImageIcon size={16} aria-hidden="true" />{c("Media Studio openen")}</Link>}
      {can("pages.create") && can("pages.update") && <button type="button" className="ag-btn ag-btn-primary" onClick={() => route.open("new",false,{locale})}><Plus size={16} aria-hidden="true" />{c("Nieuw item")}</button>}
    </form>
    {error ? <p role="alert">{error}</p> : loading ? <Skeleton rows={4} height={48} /> : !rows.length ? <EmptyState icon={<LayoutTemplate size={22} />} title={c("Geen resultaten.")} /> :
      <div className="ag-list" style={{ ["--ag-cols" as string]: "minmax(0,2fr) minmax(0,1.4fr) 120px 24px" }}>
        {rows.map(row => <Link className="ag-list-row" key={row.id} href={route.href(row.id,false,{locale})}>
          <span className="ag-person"><span className="ag-tile-icon ui-chip-rose" aria-hidden="true">{row.type === "block" ? <Blocks size={17} /> : <LayoutTemplate size={17} />}</span><span style={{ minWidth: 0 }}><strong>{row.key}</strong><span className="ag-muted">{row.type === "block" ? c("Blok") : c("Pagina")} · {c(row.scope_type === "platform" ? "Platform" : row.scope_type === "organization" ? "Organisatie" : "Locatie")} · {c("versie")} {row.version}</span></span></span>
          <span className="ag-code" style={{ justifySelf: "start" }}>{row.path}</span>
          <span><StatusBadge tone={statusTone(row.status)}>{c(row.status === "active" ? "Actief" : "Gearchiveerd")}</StatusBadge></span>
          <ChevronRight size={16} className="ag-chevron" aria-hidden="true" />
        </Link>)}
      </div>}
    {last > 1 && <div className="ag-pager ui-card">
      <button type="button" className="ag-btn" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>{c("Vorige")}</button><span>{page} / {last}</span>
      <button type="button" className="ag-btn" disabled={loading || page >= last} onClick={() => setPage(page + 1)}>{c("Volgende")}</button>
    </div>}
  </section>;
}
