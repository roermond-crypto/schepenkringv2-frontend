"use client";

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

export function ContentManager() {
  const {scopeQuery, revision} = useSession();
  return <ScopedContentManager key={scopeQuery + ":" + revision} />;
}

function ScopedContentManager() {
  const {account, scopeQuery, platformAdmin} = useSession();
  const can = (key: string) => account.capabilities.includes(key);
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
  if (!allowed) return <p role="alert">Je hebt geen toegang tot de inhoudswerkruimte.</p>;

  if (route.id && !selected) return <ResourcePage title="Inhoud" back={route.href()}><ApiState error={detail.error} retry={detail.reload}/></ResourcePage>;
  if (selected && selected !== "new" && !route.editing) return <ResourcePage title={selected.key} back={route.href()} edit={can("pages.update") ? route.href(selected.id,true) : undefined}><section className="cms-card"><AdminStatus value={selected.status}/><dl className="ns-detail"><div><dt>Route</dt><dd>{selected.path}</dd></div><div><dt>Versie</dt><dd>{selected.version}</dd></div><div><dt>Taal</dt><dd>{locale}</dd></div></dl><h3>{typeof selected.draft?.fields["hero.title"] === "string" ? selected.draft.fields["hero.title"] : selected.key}</h3><p>{typeof selected.draft?.fields["hero.description"] === "string" ? selected.draft.fields["hero.description"] : ""}</p><p>{selected.publications.length} publicaties</p></section></ResourcePage>;
  if (selected) {
    const row = selected === "new" ? undefined : selected;
    const target: Scope = row ?? scope;
    return <section className="cms-ui cms-stack">
      <Link className="ns-button" href={route.href(row?.id)}>Annuleren</Link>
      <header className="ns-page-head"><div><p className="ns-kicker">Inhoud &amp; marketing</p><h1>{row?.key ?? "Nieuw inhoudsitem"}</h1></div></header>
      <CmsEditor key={row?.id ?? "new"} row={row} scope={{scope_type:target.scope_type, scope_id:target.scope_id}}
        locale={locale} context={scopeQuery} capabilities={account.capabilities} platformAdmin={platformAdmin} onChange={() => setRefresh(n => n + 1)}
        onCreated={id => route.open(id,true,{locale})} close={() => route.open(row?.id,false,{locale})} />
    </section>;
  }

  return <section className="cms-ui cms-stack">
    <header className="ns-page-head"><div><p className="ns-kicker">Inhoud &amp; marketing</p><h1>Inhoud beheren</h1><p className="ns-muted">Beheer pagina’s, blokken, vertalingen en versiegeschiedenis in NL, EN en DE.</p></div></header>
    {can("pages.publish") && <CmsReviews actorId={account.id} />}
    {can("media.view") && <Link href={"/admin/media" + scopeQuery}>Media Studio openen</Link>}
    <FilterPanel><form className="cms-actions" onSubmit={e => {e.preventDefault(); setPage(1); setTerm(q);}}>
      <label>Weergave <select value={type} onChange={e => {setPage(1); setType(e.target.value as typeof type);}}><option value="page">Pagina’s</option><option value="block">Blokken</option></select></label>
      <label>Status <select value={status} onChange={e => {setPage(1); setStatus(e.target.value as typeof status);}}><option value="active">Actief</option><option value="archived">Gearchiveerd</option></select></label>
      <label>Bewerktaal <select value={locale} onChange={e => setLocale(e.target.value as CmsLocale)}>{cmsLocales.map(l => <option key={l}>{l}</option>)}</select></label>
      <label>Zoeken <input type="search" value={q} maxLength={100} onChange={e => setQ(e.target.value)} /></label>
      <button type="submit">Zoeken</button>
      {can("pages.create") && can("pages.update") && <button type="button" onClick={() => route.open("new",false,{locale})}>Nieuw item</button>}
    </form></FilterPanel>
    {error ? <p role="alert">{error}</p> : loading ? <p role="status">Inhoud laden…</p> : <>
      {!rows.length && <p>Geen resultaten.</p>}
      <ul className="cms-list">{rows.map(row => <li key={row.id}>
        <Link href={route.href(row.id,false,{locale})}>{row.key}</Link> <span>{row.path} · {row.scope_type} · versie {row.version}</span>
      </li>)}</ul>
    </>}
    <div className="cms-actions">
      <button type="button" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Vorige</button><span>{page} / {last}</span>
      <button type="button" disabled={loading || page >= last} onClick={() => setPage(page + 1)}>Volgende</button>
    </div>
  </section>;
}
