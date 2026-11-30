"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError, signedApiPath } from "../api-client";
import { ApiState } from "./api-state";
import type { Locale } from "../i18n";


type Attachment = { id: string; filename: string; scan_status: string; bytes: number; mime?: string; media_asset_id?: string | null; inline_cid?: string | null };
export type EvidenceMessage = { id: string; direction: string; author_id: string | number | null; text: string | null; html?: string | null; created_at: string | null; received_at?: string | null; sent_at?: string | null; channel?: string; subject?: string; from?: { name?: string; address?: string } | null; to?: unknown; status?: string; attachments?: Attachment[] };

// Rebuild only semantic markup. No attributes, links, styles, images, or active content survive.
function safeDocument(html: string) {
  const parsed = document.createElement("template");
  parsed.innerHTML = html;
  const allowed = new Set(["P", "DIV", "SPAN", "BR", "HR", "STRONG", "B", "EM", "I", "U", "UL", "OL", "LI", "BLOCKQUOTE", "PRE", "H1", "H2", "H3", "H4", "TABLE", "THEAD", "TBODY", "TR", "TD", "TH"]);
  const dropped = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH", "FORM", "INPUT", "BUTTON", "TEMPLATE", "NOSCRIPT", "HEAD"]);
  function copy(node: Node, target: Node) {
    if (node.nodeType === Node.TEXT_NODE) { target.appendChild(document.createTextNode(node.textContent || "")); return; }
    if (!(node instanceof Element) || dropped.has(node.tagName)) return;
    if (node.tagName === "IMG") { target.appendChild(document.createTextNode(" [Image: see attachments] ")); return; }
    const next = allowed.has(node.tagName) ? document.createElement(node.tagName.toLowerCase()) : document.createDocumentFragment();
    node.childNodes.forEach(child => copy(child, next)); target.appendChild(next);
  }
  const body = document.createElement("div"); parsed.content.childNodes.forEach(child => copy(child, body));
  return '<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><style>body{font:14px/1.6 system-ui;color:#162b42;padding:12px;overflow-wrap:anywhere}table{max-width:100%;border-collapse:collapse}td,th{border:1px solid #d6e1e7;padding:6px}pre{white-space:pre-wrap}blockquote{border-left:3px solid #d6e1e7;padding-left:12px;margin-left:0}</style></head><body>' + body.innerHTML + "</body></html>";
}

function SafeEmail({ html, locale }: { html: string; locale: Locale }) {
  const [source, setSource] = useState("");
  useEffect(() => { setSource(safeDocument(html)); }, [html]);
  return <><p className="mail-safety-note">{locale === "nl" ? "Veilige e-mailweergave. Externe afbeeldingen zijn geblokkeerd; open bijlagen hieronder." : "Safe email view. Remote images are blocked; open attachments below."}</p>{source && <iframe className="mail-html-preview" title={locale === "nl" ? "Originele e-mail" : "Original email"} sandbox="" referrerPolicy="no-referrer" srcDoc={source} />}</>;
}

export function MessageEvidence({ message, locale }: { message: EvidenceMessage; locale: Locale }) {
  const nl = locale === "nl";
  const [html, setHtml] = useState(!message.text && !!message.html);
  return <article className="mail-message-evidence">
    <div className="deal-message-meta">{message.channel?.replaceAll("_", " ")} · {message.status}</div>
    {message.channel === "email" && <details className="mail-headers" open><summary>{nl ? "E-mailgegevens" : "Email details"}</summary><dl>
      <dt>{nl ? "Van" : "From"}</dt><dd>{message.from ? [message.from.name, message.from.address].filter(Boolean).join(" · ") : nl ? "Contactgegevens afgeschermd" : "Contact details withheld"}</dd>
      {!!message.to && <><dt>{nl ? "Aan" : "To"}</dt><dd>{Array.isArray(message.to) ? message.to.map(value => typeof value === "string" ? value : [value?.name, value?.address].filter(Boolean).join(" · ")).join(", ") : typeof message.to === "string" ? message.to : JSON.stringify(message.to)}</dd></>}
      <dt>{nl ? "Onderwerp" : "Subject"}</dt><dd>{message.subject || "—"}</dd>
      <dt>{nl ? "Datum" : "Date"}</dt><dd>{(message.received_at || message.sent_at || message.created_at) ? new Date((message.received_at || message.sent_at || message.created_at)!).toLocaleString(locale) : "—"}</dd>
    </dl></details>}
    {message.html && message.text && <button type="button" aria-pressed={html} onClick={() => setHtml(!html)}>{html ? nl ? "Platte tekst tonen" : "Show plain text" : nl ? "Originele e-mail tonen" : "Show original email"}</button>}
    {html && message.html ? <SafeEmail html={message.html} locale={locale} /> : <p>{message.text || (nl ? "Geen berichttekst beschikbaar. Controleer de bijlagen." : "No message body available. Check the attachments.")}</p>}
    <div className="deal-attachments">{message.attachments?.map(attachment => <AttachmentEvidence key={attachment.id} messageId={message.id} attachment={attachment} locale={locale} />)}</div>
  </article>;
}

function AttachmentEvidence({ messageId, attachment, locale }: { messageId: string; attachment: Attachment; locale: Locale }) {
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<unknown>();
  const [preview, setPreview] = useState<{ url: string; mime: string }>();
  const controller = useRef<AbortController | null>(null);
  const lock = useRef(false);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);
  const nl = locale === "nl";
  const previewable = ["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(attachment.mime || "");
  async function load(show: boolean) {
    if (lock.current || attachment.scan_status !== "clean") return;
    lock.current = true; setBusy(true); setFault(undefined);
    const request = new AbortController(); controller.current = request;
    try {
      const path = "/messages/" + encodeURIComponent(messageId) + "/attachments/" + encodeURIComponent(attachment.id);
      const { data } = await api<{ download_url: string; preview_url?: string | null }>(path, { signal: request.signal });
      const response = await fetch(signedApiPath(show && data.preview_url ? data.preview_url : data.download_url, path + "/download"), { credentials: "same-origin", cache: "no-store", signal: request.signal });
      if (!response.ok) throw new ApiError(response.status, "ATTACHMENT_UNAVAILABLE", nl ? "Bijlage niet beschikbaar." : "Attachment unavailable.");
      const blob = await response.blob();
      if (request.signal.aborted) return;
      if (show) {
        if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(blob.type)) throw new Error(nl ? "Voorbeeld niet beschikbaar. Download de bijlage." : "Preview unavailable. Download the attachment.");
        setPreview({ url: URL.createObjectURL(blob), mime: blob.type });
      } else {
        const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = attachment.filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) { if (!request.signal.aborted) setFault(error); }
    finally { lock.current = false; if (!request.signal.aborted) setBusy(false); }
  }
  const clean = attachment.scan_status === "clean";
  return <section className="mail-attachment" aria-label={attachment.filename}>
    <strong>{attachment.filename}</strong><span>{Math.ceil(attachment.bytes / 1024)} KB{attachment.inline_cid ? nl ? " · Ingesloten afbeelding" : " · Inline image" : ""}</span>
    {!clean && <p role="status">{["pending", "scanning"].includes(attachment.scan_status) ? nl ? "Wachten op veiligheidscontrole" : "Waiting for safety scan" : nl ? "Bijlage geblokkeerd door veiligheidscontrole" : "Attachment blocked by safety scan"}</p>}
    <div className="workspace-actions">{previewable && <button type="button" disabled={busy || !clean} aria-expanded={!!preview} onClick={() => preview ? setPreview(undefined) : void load(true)}>{preview ? nl ? "Voorbeeld sluiten" : "Close preview" : nl ? "Voorbeeld openen" : "Preview attachment"}</button>}<button type="button" disabled={busy || !clean} onClick={() => void load(false)}>{busy ? nl ? "Laden…" : "Loading…" : nl ? "Downloaden" : "Download"}</button></div>
    {preview && (preview.mime === "application/pdf" ? <iframe className="mail-pdf-preview" title={attachment.filename} src={preview.url} /> : <img className="mail-image-preview" alt={attachment.filename} src={preview.url} />)}
    {!!fault && <ApiState error={fault} />}
  </section>;
}
