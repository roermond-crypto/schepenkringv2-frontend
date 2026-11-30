"use client";

import {useEffect, useRef, useState} from "react";
import {api, ApiError, errorMessage, mutation} from "../api-client";
import type {Asset, Scope} from "../cms";
import {uploadImage, type ImageUploadIntent} from "./cms-upload";
import {useUnsavedChanges} from "./unsaved-changes";
import type { Locale } from "../i18n";

type Entry = {key: string; finalizeKey: string; file: File; assetId?: string; intent?: ImageUploadIntent; uploaded?: boolean; state: "pending" | "uploading" | "processing" | "attached" | "failed"; progress: number; error?: string};

export function YachtPhotoUpload({path, scope, locale, onChanged}: {path: string; scope: Scope; locale: Locale; onChanged: () => void}) {
  const nl = locale === "nl", t = (en: string, dutch: string) => nl ? dutch : en;
  const [entries, setEntries] = useState<Entry[]>([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  useUnsavedChanges(entries.some(row => row.state !== "attached"), nl);
  const update = (key: string, values: Partial<Entry>) => setEntries(rows => rows.map(row => row.key === key ? {...row, ...values} : row));
  // While the server scans and processes photos, re-check automatically so they attach without extra clicks.
  const waiting = !busy && reason.trim().length >= 3 && entries.some(row => row.state === "processing");
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => { void process(); }, 3000);
    return () => window.clearTimeout(timer);
  });

  async function process() {
    if (lock.current || reason.trim().length < 3) return;
    lock.current = true; setBusy(true); setError("");
    let changed = false;
    let stop = false;
    try {
      for (const entry of entries.filter(row => row.state !== "attached")) {
        let id = entry.assetId;
        let uploaded = entry.uploaded;
        // Transient server or network failures are retried with the same idempotency keys, so a retry never duplicates a photo.
        const transient = (failure: unknown) => !(failure instanceof ApiError) || failure.status === 429 || failure.status >= 500;
        for (let attempt = 0; ; attempt++) {
          try {
            if (!uploaded) {
              update(entry.key, {state: "uploading", error: undefined, progress: 0});
              id = await uploadImage(entry.file, scope, "yacht_image", "public", reason.trim(), progress => update(entry.key, {progress}), {
                intent: entry.intent, requestKey: entry.key, finalizeKey: entry.finalizeKey,
                onIntent: intent => {id = intent.id; update(entry.key, {assetId: intent.id, intent});},
              });
              update(entry.key, {assetId: id, uploaded: true, state: "processing", progress: 100}); uploaded = true;
            }
            if (!id) throw new Error(t("No upload receipt was returned.", "Geen uploadbevestiging ontvangen."));
            const {data: asset} = await api<Asset>("/media/" + encodeURIComponent(id));
            if (["failed", "rejected", "quarantined"].includes(asset.status)) throw new Error(t("Image processing blocked: ", "Afbeelding geblokkeerd: ") + asset.status);
            if (asset.status !== "ready") {update(entry.key, {state: "processing", error: undefined}); break;}
            // Fetch the authoritative version before every attachment; never reuse a stale batch version.
            const {data: linked} = await api<{media_asset_id: string}[]>(path + "/media");
            if (!linked.some(photo => photo.media_asset_id === id)) {
              const {data: yacht} = await api<{version: number}>(path);
              await mutation(path + "/media", "POST", {media_asset_id: id, usage: "gallery"}, yacht.version);
            }
            update(entry.key, {state: "attached", error: undefined}); changed = true;
            break;
          } catch (failure) {
            if (transient(failure) && attempt < 2 && !(failure instanceof Error && !(failure instanceof ApiError) && failure.message.startsWith(t("Image processing blocked: ", "Afbeelding geblokkeerd: ")))) {
              await new Promise(resolve => window.setTimeout(resolve, 1500 * (attempt + 1)));
              continue;
            }
            update(entry.key, {assetId: id, state: "failed", error: failure instanceof ApiError ? errorMessage(failure) : failure instanceof Error ? failure.message : errorMessage(failure)});
            // Stop on security, concurrency or uncertain network failures. Retain receipts for retry.
            if (!(failure instanceof ApiError) || [401, 403, 409, 419, 429].includes(failure.status) || failure.status >= 500) {
              setError(failure instanceof ApiError ? errorMessage(failure) : failure instanceof Error ? failure.message : errorMessage(failure)); stop = true;
            }
            break;
          }
        }
        if (stop) break;
      }
    } finally {
      if (changed) onChanged();
      lock.current = false; setBusy(false);
    }
  }

  const labels = {pending: t("Waiting", "Wachtend"), uploading: t("Uploading", "Uploaden"), processing: t("Processing — not attached yet", "Verwerken — nog niet gekoppeld"), attached: t("Saved to yacht", "Opgeslagen bij jacht"), failed: t("Failed", "Mislukt")};
  return <section className="cms-card cms-stack">
    <h3>{t("Upload yacht photographs", "Jachtfoto’s uploaden")}</h3>
    <p>{t("Select up to 50 images. Each photo is scanned before it is attached to the yacht.", "Selecteer maximaal 50 afbeeldingen. Elke foto wordt gecontroleerd voordat deze aan het jacht wordt gekoppeld.")}</p>
    <fieldset className="workspace-form" disabled={busy}>
      <label>{t("Photographs (up to 50)", "Foto’s (maximaal 50)")}<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={event => {
        const files = Array.from(event.target.files ?? []);
        if (files.length > 50) {setError(t("Choose at most 50 photographs.", "Kies maximaal 50 foto’s.")); event.target.value = ""; return;}
        setError("");
        setEntries(previous => {
          const unique = files.filter(file => !previous.some(row => row.file.name === file.name && row.file.size === file.size && row.file.lastModified === file.lastModified));
          if (previous.length + unique.length > 50) {setError(t("The queue is limited to 50 photographs.", "De wachtrij is beperkt tot 50 foto’s.")); return previous;}
          return [...previous, ...unique.map(file => ({key: crypto.randomUUID(), finalizeKey: crypto.randomUUID(), file, state: "pending" as const, progress: 0}))];
        });
        event.target.value = "";
      }}/></label>
      <label>{t("Reason for upload", "Reden voor upload")}<input required minLength={3} maxLength={500} value={reason} onChange={event => setReason(event.target.value)}/></label>
      <button type="button" disabled={reason.trim().length < 3 || !entries.some(row => row.state !== "attached")} onClick={() => void process()}>{t("Upload / check processing / retry", "Uploaden / verwerking controleren / opnieuw proberen")}</button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    <p role="status">{entries.filter(row => row.state === "attached").length} / {entries.length} {t("photos saved to yacht", "foto’s opgeslagen bij jacht")}{busy ? t(" · Working…", " · Bezig…") : ""}</p>
    <ol>{entries.map(row => <li key={row.key}><strong>{row.file.name}</strong> · {labels[row.state]}{row.state === "uploading" && <progress aria-label={t("Upload progress: ", "Uploadvoortgang: ") + row.file.name} value={row.progress} max={100}/>} {row.error && <span role="alert">{row.error}</span>}
      {!busy && row.state !== "attached" && <button type="button" onClick={() => setEntries(rows => rows.filter(item => item.key !== row.key))}>{t("Remove from queue", "Uit wachtrij verwijderen")}</button>}
    </li>)}</ol>
  </section>;
}
