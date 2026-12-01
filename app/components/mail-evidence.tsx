"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye, EyeOff, FileText, Image as ImageIcon, Loader2, ShieldAlert, X } from "lucide-react";
import { api, ApiError, signedApiPath } from "../api-client";
import { ApiState } from "./api-state";
import { intlLocale, translator, type Locale } from "../i18n";


export type Attachment = { id: string; filename: string; scan_status: string; bytes: number; mime?: string; media_asset_id?: string | null; inline_cid?: string | null };
export type EvidenceMessage = { id: string; direction: string; author_id: string | number | null; text: string | null; html?: string | null; created_at: string | null; received_at?: string | null; sent_at?: string | null; channel?: string; subject?: string; from?: { name?: string; address?: string } | null; to?: unknown; status?: string; language?: string | null; contact_masked?: boolean; attachments?: Attachment[] };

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
  return '<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><style>body{font:14px/1.6 system-ui;color:#162b42;padding:12px;margin:0;overflow-wrap:anywhere}table{max-width:100%;border-collapse:collapse}td,th{border:1px solid #d6e1e7;padding:6px}pre{white-space:pre-wrap}blockquote{border-left:3px solid #d6e1e7;padding-left:12px;margin-left:0}</style></head><body>' + body.innerHTML + "</body></html>";
}

/** Sandboxed rendering of an email's original HTML (no scripts, links, styles or remote images). */
export function SafeEmail({ html, locale }: { html: string; locale: Locale }) {
  const t = translator(locale);
  const [source, setSource] = useState("");
  useEffect(() => { setSource(safeDocument(html)); }, [html]);
  return <div className="inbox-safe-email">
    <p className="inbox-safe-note">{t({ nl: "Veilige e-mailweergave. Externe afbeeldingen zijn geblokkeerd; open bijlagen hieronder.", en: "Safe email view. Remote images are blocked; open attachments below.", de: "Sichere E-Mail-Ansicht. Externe Bilder sind blockiert; öffnen Sie Anhänge unten.", fr: "Affichage sécurisé de l’e-mail. Les images externes sont bloquées ; ouvrez les pièces jointes ci-dessous." })}</p>
    {source && <iframe className="mail-html-preview" title={t({ nl: "Originele e-mail", en: "Original email", de: "Original-E-Mail", fr: "E-mail d’origine" })} sandbox="" referrerPolicy="no-referrer" srcDoc={source} />}
  </div>;
}

/** Full evidence view of one message (headers, body, attachments) — used by the email review panel. */
export function MessageEvidence({ message, locale }: { message: EvidenceMessage; locale: Locale }) {
  const t = translator(locale);
  const [html, setHtml] = useState(!message.text && !!message.html);
  const when = message.received_at || message.sent_at || message.created_at;
  return <article className="mail-message-evidence">
    {message.channel === "email" && <dl className="inbox-mail-headers">
      <div><dt>{t({ nl: "Van", en: "From", de: "Von", fr: "De" })}</dt><dd>{message.from ? [message.from.name, message.from.address].filter(Boolean).join(" · ") : t({ nl: "Contactgegevens afgeschermd", en: "Contact details withheld", de: "Kontaktdaten verborgen", fr: "Coordonnées masquées" })}</dd></div>
      {!!message.to && <div><dt>{t({ nl: "Aan", en: "To", de: "An", fr: "À" })}</dt><dd>{recipients(message.to)}</dd></div>}
      <div><dt>{t({ nl: "Onderwerp", en: "Subject", de: "Betreff", fr: "Objet" })}</dt><dd>{message.subject || "—"}</dd></div>
      <div><dt>{t({ nl: "Datum", en: "Date", de: "Datum", fr: "Date" })}</dt><dd>{when ? new Date(when).toLocaleString(intlLocale[locale]) : "—"}</dd></div>
    </dl>}
    {message.html && message.text && <button type="button" className="inbox-link-button" aria-pressed={html} onClick={() => setHtml(!html)}>{html ? t({ nl: "Platte tekst tonen", en: "Show plain text", de: "Klartext anzeigen", fr: "Afficher le texte brut" }) : t({ nl: "Originele e-mail tonen", en: "Show original email", de: "Original-E-Mail anzeigen", fr: "Afficher l’e-mail d’origine" })}</button>}
    {html && message.html ? <SafeEmail html={message.html} locale={locale} /> : <p className="inbox-plain">{message.text || t({ nl: "Geen berichttekst beschikbaar. Controleer de bijlagen.", en: "No message body available. Check the attachments.", de: "Kein Nachrichtentext verfügbar. Prüfen Sie die Anhänge.", fr: "Aucun texte disponible. Consultez les pièces jointes." })}</p>}
    <AttachmentList messageId={message.id} attachments={message.attachments} locale={locale} />
  </article>;
}

export function recipients(value: unknown): string {
  if (Array.isArray(value)) return value.map(item => typeof item === "string" ? item : [item?.name, item?.address].filter(Boolean).join(" · ")).join(", ");
  if (typeof value === "string") return value;
  if (value && typeof value === "object") { const item = value as { name?: string; address?: string }; return [item.name, item.address].filter(Boolean).join(" · "); }
  return "";
}

export function AttachmentList({ messageId, attachments, locale }: { messageId: string; attachments?: Attachment[]; locale: Locale }) {
  if (!attachments?.length) return null;
  return <div className="inbox-attachments">{attachments.map(attachment => <AttachmentChip key={attachment.id} messageId={messageId} attachment={attachment} locale={locale} />)}</div>;
}

const previewTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/** Compact attachment chip: name, size, scan state, preview and download (signed, scanned files only). */
export function AttachmentChip({ messageId, attachment, locale }: { messageId: string; attachment: Attachment; locale: Locale }) {
  const t = translator(locale);
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<unknown>();
  const [preview, setPreview] = useState<{ url: string; mime: string }>();
  const controller = useRef<AbortController | null>(null);
  const lock = useRef(false);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);
  const previewable = previewTypes.includes(attachment.mime || "");
  const clean = attachment.scan_status === "clean";
  const scanning = ["pending", "scanning"].includes(attachment.scan_status);
  async function load(show: boolean) {
    if (lock.current || !clean) return;
    lock.current = true; setBusy(true); setFault(undefined);
    const request = new AbortController(); controller.current = request;
    try {
      const path = "/messages/" + encodeURIComponent(messageId) + "/attachments/" + encodeURIComponent(attachment.id);
      const { data } = await api<{ download_url: string; preview_url?: string | null }>(path, { signal: request.signal });
      const response = await fetch(signedApiPath(show && data.preview_url ? data.preview_url : data.download_url, path + "/download"), { credentials: "same-origin", cache: "no-store", signal: request.signal });
      if (!response.ok) throw new ApiError(response.status, "ATTACHMENT_UNAVAILABLE", t({ nl: "Bijlage niet beschikbaar.", en: "Attachment unavailable.", de: "Anhang nicht verfügbar.", fr: "Pièce jointe indisponible." }));
      const blob = await response.blob();
      if (request.signal.aborted) return;
      if (show) {
        if (!previewTypes.includes(blob.type)) throw new Error(t({ nl: "Voorbeeld niet beschikbaar. Download de bijlage.", en: "Preview unavailable. Download the attachment.", de: "Vorschau nicht verfügbar. Laden Sie den Anhang herunter.", fr: "Aperçu indisponible. Téléchargez la pièce jointe." }));
        setPreview({ url: URL.createObjectURL(blob), mime: blob.type });
      } else {
        const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = attachment.filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) { if (!request.signal.aborted) setFault(error); }
    finally { lock.current = false; if (!request.signal.aborted) setBusy(false); }
  }
  const Icon = !clean && !scanning ? ShieldAlert : (attachment.mime ?? "").startsWith("image/") ? ImageIcon : FileText;
  return <div className="inbox-attachment" data-state={clean ? "clean" : scanning ? "scanning" : "blocked"}>
    <div className="inbox-attachment-row">
      <span className="inbox-attachment-icon" aria-hidden="true"><Icon size={16} /></span>
      <span className="inbox-attachment-name"><strong title={attachment.filename}>{attachment.filename}</strong>
        <small>{formatBytes(attachment.bytes, locale)}{attachment.inline_cid ? " · " + t({ nl: "ingesloten afbeelding", en: "inline image", de: "eingebettetes Bild", fr: "image intégrée" }) : ""}
          {!clean && " · " + (scanning ? t({ nl: "wacht op veiligheidscontrole", en: "waiting for safety scan", de: "wartet auf Sicherheitsprüfung", fr: "en attente du contrôle de sécurité" }) : t({ nl: "geblokkeerd door veiligheidscontrole", en: "blocked by safety scan", de: "durch Sicherheitsprüfung blockiert", fr: "bloquée par le contrôle de sécurité" }))}</small></span>
      {clean && <span className="inbox-attachment-actions">
        {previewable && <button type="button" className="inbox-icon-button" disabled={busy} aria-expanded={!!preview} aria-label={preview ? t({ nl: "Voorbeeld sluiten", en: "Close preview", de: "Vorschau schließen", fr: "Fermer l’aperçu" }) : t({ nl: "Voorbeeld openen", en: "Preview", de: "Vorschau", fr: "Aperçu" })} onClick={() => preview ? setPreview(undefined) : void load(true)}>{preview ? <EyeOff size={15} /> : <Eye size={15} />}</button>}
        <button type="button" className="inbox-icon-button" disabled={busy} aria-label={t({ nl: "Downloaden", en: "Download", de: "Herunterladen", fr: "Télécharger" })} onClick={() => void load(false)}>{busy ? <Loader2 size={15} className="inbox-spin" /> : <Download size={15} />}</button>
      </span>}
    </div>
    {preview && <div className="inbox-attachment-preview">
      <button type="button" className="inbox-icon-button" aria-label={t({ nl: "Voorbeeld sluiten", en: "Close preview", de: "Vorschau schließen", fr: "Fermer l’aperçu" })} onClick={() => setPreview(undefined)}><X size={15} /></button>
      {preview.mime === "application/pdf" ? <iframe className="mail-pdf-preview" title={attachment.filename} src={preview.url} /> : <img className="mail-image-preview" alt={attachment.filename} src={preview.url} />}
    </div>}
    {!!fault && <ApiState error={fault} />}
  </div>;
}

function formatBytes(bytes: number, locale: Locale) {
  const format = new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: 1 });
  return bytes >= 1048576 ? format.format(bytes / 1048576) + " MB" : format.format(Math.max(1, Math.ceil(bytes / 1024))) + " KB";
}
