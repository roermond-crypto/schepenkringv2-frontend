"use client";

import { Select } from "./ui-select";
import { useState } from "react";
import { api, ApiError, errorMessage, mutation } from "../api-client";
import type { CmsLocale, Snapshot } from "../cms";
import { revisionPreview } from "./cms-editor";
import { SnapshotDetails } from "./cms-sections";

type Review = { id: string; document_id: string; document_key: string; locale: CmsLocale; revision_id: string; revision_no: number; status: string; is_stale: boolean; requested_by: {id: string; name: string}; request_note?: string; decision_note?: string };

export function CmsReviews({actorId}: {actorId: string}) {
  const [rows, setRows] = useState<Review[]>();
  const [status, setStatus] = useState("pending");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<{id: string; snapshot: Snapshot}>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function failure(e: unknown) {
    setError(errorMessage(e)); setPreview(undefined);
    if (e instanceof ApiError && [401,403,404].includes(e.status)) setRows(undefined);
  }
  async function load() {
    setBusy(true); setError(""); setPreview(undefined);
    try { setRows((await api<Review[]>("/content/reviews?status=" + status + "&limit=100")).data); }
    catch (e) { setError(errorMessage(e)); setRows(undefined); }
    finally { setBusy(false); }
  }
  async function decide(review: Review, action: "approve" | "request-changes") {
    if (busy || !window.confirm(action === "approve" ? "Deze revisie goedkeuren? Dit publiceert niet." : "Wijzigingen aanvragen?")) return;
    setBusy(true); setError("");
    try {
      await mutation(`/content/${review.document_id}/reviews/${review.id}/${action}`, "POST", {note: notes[review.id]?.trim(), publish: false});
      setRows(previous => previous?.filter(row => row.id !== review.id)); setPreview(undefined);
    } catch (e) { failure(e); }
    finally { setBusy(false); }
  }
  return <details className="cms-card"><summary>Redactionele reviewqueue</summary><div className="cms-stack">
    <label>Reviewstatus <Select disabled={busy} value={status} onChange={e => {setStatus(e.target.value); setRows(undefined); setPreview(undefined);}}>
      <option value="pending">In beoordeling</option><option value="approved">Goedgekeurd</option><option value="changes_requested">Wijzigingen gevraagd</option><option value="withdrawn">Ingetrokken</option>
    </Select></label>
    <button type="button" disabled={busy} onClick={load}>Reviews laden</button>
    {error && <p role="alert">{error}</p>}
    {rows?.length === 0 && <p>Geen reviews gevonden.</p>}
    {rows?.map(review => <article className="cms-card cms-stack" key={review.id}>
      <h3>{review.document_key} · {review.locale.toUpperCase()} · versie {review.revision_no}</h3>
      <p>{review.requested_by.name} · {review.status}</p><p>{review.request_note}</p><p>{review.decision_note}</p>
      {review.is_stale && <p role="status">Het concept is gewijzigd sinds de aanvraag. Vraag wijzigingen of een nieuwe review aan.</p>}
      <button type="button" disabled={busy} onClick={async () => {
        setBusy(true); setError(""); setPreview(undefined);
        try { const snapshot = await revisionPreview(review.document_id, review.revision_id); if (snapshot.locale !== review.locale) throw new Error("Incorrect preview locale"); setPreview({id: review.id, snapshot}); }
        catch (e) {failure(e);} finally {setBusy(false);}
      }}>Reviewrevisie bekijken</button>
      {preview?.id === review.id && <SnapshotDetails snapshot={preview.snapshot} />}
      {review.status === "pending" && review.requested_by.id !== actorId && <>
        <label>Reviewnotitie <textarea maxLength={1000} disabled={busy} value={notes[review.id] ?? ""} onChange={e => setNotes({...notes, [review.id]: e.target.value})}/></label>
        <div className="cms-actions"><button type="button" disabled={busy || review.is_stale || preview?.id !== review.id} onClick={() => decide(review, "approve")}>Goedkeuren zonder publiceren</button>
          <button type="button" disabled={busy || (notes[review.id]?.trim().length ?? 0) < 3} onClick={() => decide(review, "request-changes")}>Wijzigingen aanvragen</button></div>
      </>}
      {review.status === "pending" && review.requested_by.id === actorId && <p>Een andere bevoegde redacteur moet deze aanvraag beoordelen.</p>}
    </article>)}
  </div></details>;
}
