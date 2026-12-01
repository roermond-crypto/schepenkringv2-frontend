"use client";

import { Select } from "./ui-select";
import { useEffect, useState } from "react";
import { api, errorMessage } from "../api-client";
import { chosenVariant, mediaPath, query, readyVariants, type Asset, type Scope, type Variant } from "../cms";

export function MediaPicker({ scope, context, onPick, logos = false, exclude, variants = true }: {
  scope: Scope; context?: string; onPick: (asset: Asset, variant: Variant) => void; logos?: boolean; exclude?: string; variants?: boolean;
}) {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [last, setLast] = useState(1);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState<Asset>();
  const scopeType = scope.scope_type;
  const scopeId = scope.scope_id;
  useEffect(() => {
    const cancel = new AbortController();
    const params = new URLSearchParams(context);
    new URLSearchParams(query({q: term, page, status: "ready", per_page: 12})).forEach((value, key) => params.set(key, value));
    setLoading(true); setError(""); setPicked(undefined);
    api<Asset[]>("/media?" + params, {signal: cancel.signal}).then(({ data, meta }) => {
      if (cancel.signal.aborted) return;
      setAssets(data.filter(a => a.id !== exclude && a.scope_type === scopeType && a.scope_id === scopeId &&
        a.visibility === "public" && (logos ? a.purpose === "brand_logo" : a.purpose !== "brand_logo") && chosenVariant(a)));
      setLast(meta?.last_page ?? 1);
    }).catch(e => { if (!cancel.signal.aborted) setError(errorMessage(e)); })
      .finally(() => { if (!cancel.signal.aborted) setLoading(false); });
    return () => cancel.abort();
  }, [context, exclude, logos, page, scopeId, scopeType, term]);

  return <div className="cms-picker">
    <div className="cms-actions">
      <label>Zoek afbeeldingen <input type="search" value={q} onChange={e => setQ(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); setPage(1); setTerm(q); } }} /></label>
      <button type="button" onClick={() => {setPage(1); setTerm(q);}}>Zoeken</button>
    </div>
    {error ? <p role="alert">{error}</p> : loading ? <p role="status">Afbeeldingen laden…</p> : <>
      {!assets.length && <p>Geen geschikte openbare afbeeldingen op deze pagina. Upload of bewerk bestanden in de <a href={"/admin/media" + (context ?? "")} target="_blank" rel="noreferrer">Media Studio</a>.</p>}
      <div className="cms-grid">
        {assets.map(asset => <button type="button" key={asset.id} aria-pressed={picked?.id === asset.id}
          onClick={() => variants ? setPicked(asset) : onPick(asset, chosenVariant(asset)!)}>
          <img src={mediaPath(chosenVariant(asset)?.url)} alt="" loading="lazy" /><span>{asset.filename}</span>
        </button>)}
      </div>
      <div className="cms-actions">
        <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1}>Vorige</button>
        <span>{page} / {last}</span>
        <button type="button" onClick={() => setPage(page + 1)} disabled={page >= last}>Volgende</button>
      </div>
    </>}
    {picked && <label>Gebruik een variant van {picked.filename}
      <Select value="" onChange={e => { const variant = readyVariants(picked).find(v => v.id === e.target.value); if (variant) onPick(picked, variant); }}>
        <option value="">Kies formaat en afmetingen</option>
        {readyVariants(picked).map(v => <option key={v.id} value={v.id}>{v.recipe?.profile} · {v.width}×{v.height} · {v.format} · {v.id.slice(-6)}</option>)}
      </Select>
    </label>}
  </div>;
}
