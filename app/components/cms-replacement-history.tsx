"use client";

import { useEffect, useState } from "react";
import { api, ApiError, errorMessage, mutation } from "../api-client";

type Batch = {id: string; old_asset_id: string; new_asset_id: string; status: string; change_reason: string; created_at: string; items: number};
type Item = {document_id: string; locale: string; kind: string; restores_revision_id: string};
type Plan = {applied: boolean; revertible: boolean; items: Item[]; drifted: {document_id: string; locale: string; live_changed: boolean; draft_changed: boolean}[]};

export function ReplacementHistory({assetId, disabled, reason, onChange, onBusyChange}: {assetId: string; disabled: boolean; reason: string; onChange: () => void; onBusyChange: (busy: boolean) => void}) {
  const [rows, setRows] = useState<Batch[]>();
  const [preview, setPreview] = useState<{batch: Batch; plan: Plan}>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [blocked, setBlocked] = useState(false);
  useEffect(() => { onBusyChange(busy); }, [busy, onBusyChange]);
  function failure(e: unknown) {
    setError(errorMessage(e)); setPreview(undefined);
    if (e instanceof ApiError && [401,403,404].includes(e.status)) {setRows(undefined); setBlocked(true);}
  }
  async function load() {
    setBusy(true); setError(""); setPreview(undefined); setMessage("");
    try {setRows((await api<Batch[]>(`/media/${assetId}/replacements`)).data);}
    catch (e) {failure(e);} finally {setBusy(false);}
  }
  async function revert(batch: Batch, apply: boolean) {
    if (busy || disabled || blocked || reason.trim().length < 3) return;
    if (apply && !window.confirm("De volledige vervanging terugdraaien voor alle getoonde pagina’s en talen?")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const {data} = await mutation<Plan>(`/media/${batch.old_asset_id}/replacements/${batch.id}/revert`, "POST", {apply, change_reason: reason.trim()});
      if (apply) {
        if (!data.applied) throw new Error("De vervanging is niet teruggedraaid. Laad de impact opnieuw.");
        setRows(previous => previous?.map(row => row.id === batch.id ? {...row, status: "reverted"} : row));
        setPreview(undefined); setMessage("Volledige vervanging teruggedraaid."); onChange();
      } else setPreview({batch, plan: data});
    } catch (e) {failure(e);} finally {setBusy(false);}
  }
  return <details className="cms-card"><summary>Vervangingsgeschiedenis en ongedaan maken</summary><div className="cms-stack">
    <button type="button" disabled={busy || disabled || blocked} onClick={load}>Vervangingen laden</button>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    {rows?.length === 0 && <p>Geen vervangingen gevonden.</p>}
    {rows?.map(batch => <article className="cms-card" key={batch.id}>
      <p>{new Date(batch.created_at).toLocaleString("nl-NL")} · {batch.status} · {batch.items} wijzigingen</p><p>{batch.change_reason}</p>
      <p>{batch.old_asset_id} → {batch.new_asset_id}</p>
      {batch.status === "applied" && <button type="button" disabled={busy || disabled || blocked || reason.trim().length < 3} onClick={() => revert(batch, false)}>Terugdraaien bekijken</button>}
    </article>)}
    {preview && <section className="cms-stack" aria-label="Impact van terugdraaien">
      <h3>Alle pagina’s en talen herstellen</h3>
      <ul>{preview.plan.items.map((item, index) => <li key={index}>{item.document_id} · {item.locale.toUpperCase()} · {item.kind} · revisie {item.restores_revision_id}</li>)}</ul>
      {!preview.plan.revertible && <><p role="alert">Pagina’s zijn gewijzigd na de vervanging. Er wordt niets teruggedraaid.</p><ul>{preview.plan.drifted.map(item => <li key={item.document_id + item.locale}>{item.document_id} · {item.locale} · {item.live_changed ? "Live gewijzigd " : ""}{item.draft_changed ? "Concept gewijzigd" : ""}</li>)}</ul></>}
      <button type="button" disabled={busy || disabled || blocked || !preview.plan.revertible || reason.trim().length < 3} onClick={() => revert(preview.batch, true)}>Volledige vervanging ongedaan maken</button>
    </section>}
  </div></details>;
}
