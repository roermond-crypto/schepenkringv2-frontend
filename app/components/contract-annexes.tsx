"use client";

import {useRef, useState} from "react";
import {api, ApiError, csrfToken, errorMessage} from "../api-client";
import {contractText, type ContractLocale} from "../contracts";

export type DraftAnnex = {file_id: string; title: string; sha256: string};
export function ContractAnnexes({locale, items, update, disabled, uploading}: {locale: ContractLocale; items: DraftAnnex[]; update: (items: DraftAnnex[]) => void; disabled: boolean; uploading: (busy: boolean) => void}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const lock = useRef(false);
  const t = (en: string, nl: string, de: string) => contractText(locale, en, nl, de);
  async function upload(file: File) {
    if (lock.current || disabled || items.length >= 10) return;
    lock.current = true; setBusy(true); uploading(true); setError(undefined);
    try {
      if (!csrfToken()) await api("/auth/csrf");
      const form = new FormData(); form.set("file", file);
      const response = await fetch("/api/v1/contract-annexes", {method: "POST", credentials: "same-origin", headers: {Accept: "application/json", "X-XSRF-TOKEN": csrfToken(), "Idempotency-Key": crypto.randomUUID()}, body: form});
      const result = response.headers.get("content-type")?.includes("json") ? await response.json() : null;
      if (!response.ok || !result?.data) throw new ApiError(response.status, result?.error?.code ?? "UPLOAD_FAILED", result?.error?.message ?? "The annex upload failed.");
      update([...items, {file_id: result.data.id, title: result.data.filename.slice(0, 160), sha256: result.data.sha256}]);
    } catch (failure) {setError(failure);} finally {lock.current = false; setBusy(false); uploading(false);}
  }
  return <fieldset disabled={disabled || busy}><legend>{t("PDF annexes", "PDF-bijlagen", "PDF-Anlagen")}</legend>
    <label>{t("Upload PDF annex (maximum 10)", "PDF-bijlage uploaden (maximaal 10)", "PDF-Anlage hochladen (maximal 10)")}<input type="file" accept="application/pdf,.pdf" disabled={items.length >= 10} onChange={e => {const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(file);}} /></label>
    {busy && <p role="status">{t("Uploading annex…", "Bijlage uploaden…", "Anlage wird hochgeladen…")}</p>}
    {error != null && <p role="alert">{errorMessage(error)}</p>}
    {items.map((item, index) => <div key={item.file_id}><label>{t("Annex title", "Bijlagetitel", "Anlagentitel")}<input value={item.title} minLength={2} maxLength={160} onChange={e => update(items.map((value, i) => i === index ? {...value, title: e.target.value} : value))} /></label><code>{item.sha256}</code><button type="button" onClick={() => update(items.filter(value => value.file_id !== item.file_id))}>{t("Remove annex", "Bijlage verwijderen", "Anlage entfernen")}</button></div>)}
  </fieldset>;
}
