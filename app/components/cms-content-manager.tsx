"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorMessage } from "../api-client";
import { cmsLocales, platformScope, query, type CmsLocale, type DocumentRow, type Scope } from "../cms";
import { CmsEditor } from "./cms-editor";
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
  const [locale, setLocale] = useState<CmsLocale>("nl");
  const [type, setType] = useState<"page" | "block">("page");
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [last, setLast] = useState(1);
  const [rows, setRows] = useState<DocumentRow[]>([]);
  const [selected, setSelected] = useState<DocumentRow | "new">();
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!allowed) return;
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
  }, [allowed, scopeQuery, status, type, page, term, refresh]);
  if (!allowed) return <p role="alert">Je hebt geen toegang tot de inhoudswerkruimte.</p>;

  if (selected) {
    const row = selected === "new" ? undefined : selected;
    const target: Scope = row ?? scope;
    return <section className="cms-ui cms-stack">
      <header className="ns-page-head"><div><p className="ns-kicker">Inhoud &amp; marketing</p><h1>{row?.key ?? "Nieuw inhoudsitem"}</h1></div></header>
      <CmsEditor key={row?.id ?? "new"} row={row} scope={{scope_type:target.scope_type, scope_id:target.scope_id}}
        locale={locale} context={scopeQuery} capabilities={account.capabilities} platformAdmin={platformAdmin} onChange={() => setRefresh(n => n + 1)}
        close={() => { setSelected(undefined); setRefresh(n => n + 1); }} />
    </section>;
  }

  return <section className="cms-ui cms-stack">
    <header className="ns-page-head"><div><p className="ns-kicker">Inhoud &amp; marketing</p><h1>Inhoud beheren</h1><p className="ns-muted">Beheer pagina’s, blokken, vertalingen en versiegeschiedenis. De lokale publieke website toont momenteel alleen Nederlands.</p></div></header>
    {can("media.view") && <Link href={"/admin/media" + scopeQuery}>Media Studio openen</Link>}
    <form className="cms-actions" onSubmit={e => {e.preventDefault(); setPage(1); setTerm(q);}}>
      <label>Weergave <select value={type} onChange={e => {setPage(1); setType(e.target.value as typeof type);}}><option value="page">Pagina’s</option><option value="block">Blokken</option></select></label>
      <label>Status <select value={status} onChange={e => {setPage(1); setStatus(e.target.value as typeof status);}}><option value="active">Actief</option><option value="archived">Gearchiveerd</option></select></label>
      <label>Bewerktaal <select value={locale} onChange={e => setLocale(e.target.value as CmsLocale)}>{cmsLocales.map(l => <option key={l}>{l}</option>)}</select></label>
      <label>Zoeken <input type="search" value={q} maxLength={100} onChange={e => setQ(e.target.value)} /></label>
      <button type="submit">Zoeken</button>
      {can("pages.create") && can("pages.update") && <button type="button" onClick={() => setSelected("new")}>Nieuw item</button>}
    </form>
    {error ? <p role="alert">{error}</p> : loading ? <p role="status">Inhoud laden…</p> : <>
      {!rows.length && <p>Geen resultaten.</p>}
      <ul className="cms-list">{rows.map(row => <li key={row.id}>
        <button type="button" onClick={() => setSelected(row)}>{row.key}</button> <span>{row.path} · {row.scope_type} · versie {row.version}</span>
      </li>)}</ul>
    </>}
    <div className="cms-actions">
      <button type="button" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Vorige</button><span>{page} / {last}</span>
      <button type="button" disabled={loading || page >= last} onClick={() => setPage(page + 1)}>Volgende</button>
    </div>
  </section>;
}
