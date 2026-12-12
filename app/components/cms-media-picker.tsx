"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorMessage } from "../api-client";
import { uploadImage } from "./cms-upload";
import { useCmsCopy } from "./cms-copy";
import { chosenVariant, mediaPath, query, readyVariants, type Asset, type Scope, type Variant } from "../cms";

export function MediaPicker({ scope, context, onPick, logos = false, exclude, variants = true, upload }: {
  scope: Scope; context?: string; onPick: (asset: Asset, variant: Variant) => void; logos?: boolean; exclude?: string; variants?: boolean;
  /** Offer a public website-photo upload here; the value is the change reason recorded with it. */
  upload?: string;
}) {
  const c = useCmsCopy();
  const segment = usePathname()?.split("/")[1];
  const studioLocale = segment === "en" || segment === "de" || segment === "fr" ? segment : "nl";
  const [refresh, setRefresh] = useState(0);
  const [waiting, setWaiting] = useState<string>();
  const [progress, setProgress] = useState<number>();
  const [uploadStatus, setUploadStatus] = useState("");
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
      const uploaded = waiting && data.find(a => a.id === waiting && chosenVariant(a));
      if (uploaded) { setWaiting(undefined); setUploadStatus(c("Afbeelding klaar. Kies hieronder het formaat.")); setPicked(uploaded); }
    }).catch(e => { if (!cancel.signal.aborted) setError(errorMessage(e)); })
      .finally(() => { if (!cancel.signal.aborted) setLoading(false); });
    return () => cancel.abort();
    // The list reloads after an upload (refresh) until the new image is processed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context, exclude, logos, page, scopeId, scopeType, term, refresh]);

  useEffect(() => {
    if (!waiting) return;
    let tries = 0;
    const timer = window.setInterval(() => { tries++; if (tries > 30) { window.clearInterval(timer); setWaiting(undefined); setUploadStatus(c("De afbeelding wordt nog verwerkt. Probeer het later opnieuw of open de Media Studio.")); } else setRefresh(n => n + 1); }, 4000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);

  async function send(file: File) {
    setError(""); setUploadStatus(c("Bestand controleren…")); setProgress(0);
    try {
      const id = await uploadImage(file, scope, "cms_image", "public", (upload ?? "").trim().length >= 3 ? upload!.trim() : "Websitefoto via inline CMS", setProgress);
      setPage(1); setTerm(""); setQ(""); setWaiting(id);
      setUploadStatus(c("Bestand ontvangen. Controleren en verwerken gebeurt op de achtergrond; de afbeelding verschijnt hier zodra ze klaar is."));
    } catch (e) { setError(errorMessage(e)); setUploadStatus(""); }
    finally { setProgress(undefined); }
  }

  return <div className="cms-picker">
    {upload !== undefined && !logos && <div className="cms-picker-upload">
      <label>{c("Nieuwe foto uploaden (JPEG, PNG of WebP, max. 20 MB)")} <input type="file" accept="image/jpeg,image/png,image/webp" disabled={progress !== undefined || Boolean(waiting)} onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void send(file); }} /></label>
      {progress !== undefined && <progress value={progress} max={100} aria-label={c("Uploadvoortgang")} />}
      {uploadStatus && <p role="status">{uploadStatus}</p>}
    </div>}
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
    {picked && upload !== undefined && <p><Link href={`/${studioLocale}/dashboard/admin/media/${picked.id}/edit`} target="_blank" rel="noreferrer">{c("Bijsnijden of een nieuw formaat maken in de Media Studio")}</Link></p>}
  </div>;
}
