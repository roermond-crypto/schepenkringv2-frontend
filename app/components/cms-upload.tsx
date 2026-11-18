"use client";

import { useState, type FormEvent } from "react";
import { ApiError, csrfToken, errorMessage, mutation, signedApiPath } from "../api-client";
import type { Asset, Scope } from "../cms";

type Intent = Asset & { upload_url: string; required_headers: Record<string, string> };

function transfer(file: File, intent: Intent, progress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signedApiPath(intent.upload_url, "/media/" + intent.id + "/upload"));
    xhr.timeout = 180_000;
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("X-XSRF-TOKEN", csrfToken());
    if (intent.required_headers["Content-Type"]) xhr.setRequestHeader("Content-Type", intent.required_headers["Content-Type"]);
    xhr.upload.onprogress = event => { if (event.lengthComputable) progress(Math.round(event.loaded / event.total * 100)); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let failure;
      try { failure = JSON.parse(xhr.responseText); } catch { /* Ignore a non-JSON error response. */ }
      reject(new ApiError(xhr.status, failure?.error?.code ?? "UPLOAD_FAILED", failure?.error?.message ?? "Upload mislukt.", undefined, xhr.getResponseHeader("X-Request-ID") ?? undefined));
    };
    xhr.onerror = xhr.ontimeout = () => reject(new Error("Upload interrupted"));
    xhr.send(file);
  });
}

export function CmsUpload({scope, brand, onAsset, fixed}: {scope: Scope; brand: boolean; onAsset: (id: string) => void;
  fixed?: {purpose: "yacht_image"; visibility: Asset["visibility"]}}) {
  const [file, setFile] = useState<File>();
  const [visibility, setVisibility] = useState<Asset["visibility"]>(fixed?.visibility ?? "private");
  const [purpose, setPurpose] = useState(fixed?.purpose ?? "cms_image");
  const [reason, setReason] = useState("");
  const [progress, setProgress] = useState<number>();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const busy = progress !== undefined;
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) return;
    setError(""); setStatus("");
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 20 * 1024 * 1024 || !file.size) {
      setError("Kies een JPEG, PNG of WebP van maximaal 20 MB."); return;
    }
    setProgress(0); setStatus("Bestand controleren…");
    try {
      const buffer = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      const sha256 = Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2,"0")).join("");
      const change_reason = reason.trim();
      const {data} = await mutation<Intent>("/media/upload-intents", "POST", {...scope, filename:file.name, mime:file.type,
        bytes:file.size, sha256, visibility: purpose === "brand_logo" ? "public" : visibility, purpose, change_reason});
      if (data.status === "uploading") {
        setStatus("Uploaden…");
        await transfer(file, data, setProgress);
        setStatus("Verwerking starten…");
        await mutation("/media/" + data.id + "/finalize", "POST", {change_reason}, data.version);
      }
      onAsset(data.id); setStatus("Bestand ontvangen. Controleren en verwerken gebeurt op de achtergrond.");
    } catch (e) { setError(errorMessage(e)); setStatus(""); }
    finally { setProgress(undefined); }
  }
  return <form className="cms-card cms-stack" onSubmit={upload}>
    <h2>Afbeelding uploaden</h2>
    <fieldset className="cms-fields cms-fieldset" disabled={busy}>
      <label>Bestand (JPEG, PNG, WebP) <input type="file" accept="image/jpeg,image/png,image/webp" required onChange={e => setFile(e.target.files?.[0])}/></label>
      {!fixed && <>
        <label>Gebruik <select value={purpose} onChange={e => setPurpose(e.target.value)}><option value="cms_image">Websitefoto</option><option value="yacht_image">Jachtfoto</option><option value="avatar">Profielfoto</option>{brand && <option value="brand_logo">Officieel logo</option>}</select></label>
        <label>Zichtbaarheid <select disabled={purpose === "brand_logo"} value={purpose === "brand_logo" ? "public" : visibility} onChange={e => setVisibility(e.target.value as Asset["visibility"])}><option value="private">Privé</option><option value="public">Openbaar</option></select></label>
      </>}
      <label>Reden <input required minLength={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>
    </fieldset>
    <button type="submit" disabled={busy || reason.trim().length < 3 || !file}>Uploaden</button>
    {busy && <progress value={progress} max={100} aria-label="Uploadvoortgang"/>}
    {status && <p role="status">{status}</p>}{error && <p role="alert">{error}</p>}
  </form>;
}
