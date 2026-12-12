"use client";

import { Bold, Italic, Link2, List, ListOrdered, Sparkles, Unlink } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { errorMessage, mutation } from "../api-client";
import type { CmsLocale } from "../cms";
import { useCmsCopy } from "./cms-copy";

const renamed: Record<string, string> = {B: "STRONG", I: "EM", H1: "H2", H4: "H3", H5: "H3", H6: "H3", DIV: "P"};
const allowed = new Set(["H2", "H3", "P", "STRONG", "EM", "OL", "UL", "LI", "A"]);
const blockTags = new Set(["H2", "H3", "P", "OL", "UL", "LI"]);
const dropped = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "TEMPLATE", "SVG", "FORM", "TEXTAREA", "SELECT", "BUTTON"]);
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const flat = (html: string) => html.replace(/<\/?(p|h2|h3|ul|ol|li)>/g, " ");
const empty = (html: string) => html.replace(/<[^>]*>/g, "").trim() === "";

export function safeHref(value: string) {
  const href = value.trim();
  return /^(https?:\/\/[^/\s]|mailto:[^@\s]+@|tel:\+?[\d ()-]+$|\/(?!\/)|#)/i.test(href) && !/[\s<>"\\]/.test(href) ? href : undefined;
}

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return escape(node.textContent ?? "");
  if (!(node instanceof HTMLElement) || dropped.has(node.tagName)) return "";
  if (node.tagName === "BR") return " ";
  const tag = renamed[node.tagName] ?? node.tagName;
  let inner = Array.from(node.childNodes).map(inline).join("");
  if (!allowed.has(tag)) return inner;
  if (empty(inner)) return tag === "OL" || tag === "UL" ? "" : "";
  const lower = tag.toLowerCase();
  if (tag === "A") { const href = safeHref(node.getAttribute("href") ?? ""); return href ? `<a href="${href.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">${inner}</a>` : inner; }
  if (tag === "OL" || tag === "UL") {
    inner = Array.from(node.childNodes).map(child => child instanceof HTMLElement && child.tagName === "LI" ? inline(child) : empty(inline(child)) ? "" : `<li>${flat(inline(child))}</li>`).join("");
    return inner ? `<${lower}>${inner}</${lower}>` : "";
  }
  return `<${lower}>${blockTags.has(tag) ? flat(inner).trim() : inner}</${lower}>`;
}

/** Same allow-list as the backend (ContentHtml): h2, h3, p, strong, em, ol, ul, li, a[href]. The server stays authoritative. */
export function cleanHtml(html: string): string {
  if (!/<\/?[a-z]/i.test(html)) return plainToHtml(html);
  const doc = new DOMParser().parseFromString(html, "text/html");
  let out = "", run = "";
  const flush = () => { if (!empty(run)) out += `<p>${run.trim()}</p>`; run = ""; };
  for (const child of Array.from(doc.body.childNodes)) {
    const piece = inline(child);
    if (child instanceof HTMLElement && blockTags.has(renamed[child.tagName] ?? child.tagName)) { flush(); out += piece; } else run += piece;
  }
  flush();
  return out;
}

/** Text stored before formatting existed is plain; show it as paragraphs. */
export function plainToHtml(text: string) {
  return text.trim() ? text.split(/\n{2,}/).map(part => `<p>${part.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, " ")}</p>`).join("") : "";
}

export function RichTextEditor({ value, onChange, locale, fieldKey, label, ai = true, disabled = false }: {
  value: string; onChange: (html: string) => void; locale: CmsLocale; fieldKey: string; label: string; ai?: boolean; disabled?: boolean;
}) {
  const c = useCmsCopy();
  const box = useRef<HTMLDivElement>(null);
  const emitted = useRef<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [review, setReview] = useState<{original: string; suggestion: string}>();

  useEffect(() => {
    if (!box.current || value === emitted.current) return;
    box.current.innerHTML = cleanHtml(value); emitted.current = value;
  }, [value]);

  function emit() {
    if (!box.current) return;
    const html = cleanHtml(box.current.innerHTML);
    emitted.current = html; onChange(html);
  }
  function run(command: string, arg?: string) {
    box.current?.focus();
    document.execCommand(command, false, arg); // eslint-disable-line @typescript-eslint/no-deprecated -- the one built-in way to format a contentEditable
    emit();
  }
  function addLink() {
    const entered = window.prompt(c("Webadres of interne link (https://…, mailto:… of /pagina)"), "https://");
    if (entered === null) return;
    const href = safeHref(entered);
    if (!href) { setError(c("Dit adres is niet toegestaan.")); return; }
    setError(""); run("createLink", href);
  }
  async function improve() {
    setBusy(true); setError(""); setNote("");
    try {
      const result = await mutation<{original: string; suggestion: string}>("/content/improve", "POST", {locale, field_key: fieldKey, text: cleanHtml(box.current?.innerHTML ?? value)});
      setReview({original: result.data.original, suggestion: result.data.suggestion});
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  function decide(accept: boolean) {
    if (accept && review) { onChange(review.suggestion); emitted.current = undefined; if (box.current) { box.current.innerHTML = review.suggestion; emitted.current = review.suggestion; } setNote(c("Voorstel overgenomen in het concept. Sla het concept op om het te bewaren.")); }
    else setNote(c("Voorstel afgewezen. De tekst is ongewijzigd."));
    setReview(undefined);
  }
  const tool = (name: string, icon: React.ReactNode, action: () => void) => <button type="button" className="cms-rich-tool" disabled={disabled} title={name} aria-label={name} onMouseDown={e => e.preventDefault()} onClick={action}>{icon}</button>;
  return <div className="cms-rich" data-cms-rich={fieldKey}>
    <span className="cms-rich-label" id={`rich-${fieldKey}`}>{label}</span>
    <div className="cms-rich-toolbar" role="toolbar" aria-label={c("Opmaak")}>
      <select disabled={disabled} aria-label={c("Opmaak")} defaultValue="p" onChange={e => { run("formatBlock", e.target.value); e.target.value = "p"; }}>
        <option value="p">{c("Alinea")}</option><option value="h2">{c("Kop")}</option><option value="h3">{c("Subkop")}</option>
      </select>
      {tool(c("Vet"), <Bold size={15} aria-hidden="true" />, () => run("bold"))}
      {tool(c("Cursief"), <Italic size={15} aria-hidden="true" />, () => run("italic"))}
      {tool(c("Opsomming"), <List size={15} aria-hidden="true" />, () => run("insertUnorderedList"))}
      {tool(c("Genummerde lijst"), <ListOrdered size={15} aria-hidden="true" />, () => run("insertOrderedList"))}
      {tool(c("Link"), <Link2 size={15} aria-hidden="true" />, addLink)}
      {tool(c("Link verwijderen"), <Unlink size={15} aria-hidden="true" />, () => run("unlink"))}
      {ai && <button type="button" className="cms-rich-ai" data-cms-ai={fieldKey} disabled={disabled || busy || Boolean(review)} onClick={() => void improve()}><Sparkles size={15} aria-hidden="true" /> {busy ? c("AI verbetert de tekst…") : c("Verbeteren met AI")}</button>}
    </div>
    <div ref={box} className="cms-rich-body" contentEditable={!disabled} suppressContentEditableWarning role="textbox" aria-multiline="true" aria-labelledby={`rich-${fieldKey}`} lang={locale} data-cms-field={fieldKey}
      onInput={emit} onBlur={emit}
      onPaste={e => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }} />
    {error && <p className="cms-error" role="alert">{error}</p>}
    {note && <p role="status">{note}</p>}
    {review && <section className="cms-rich-review" aria-label={c("AI-voorstel controleren")}>
      <h4>{c("AI-voorstel controleren")}</h4>
      <div className="cms-conflict-values">
        <div><strong>{c("Origineel")}</strong><div className="cms-rich-view" lang={locale} dangerouslySetInnerHTML={{__html: cleanHtml(review.original)}} /></div>
        <div><strong>{c("Voorstel")}</strong><div className="cms-rich-view cms-rich-suggestion" lang={locale} dangerouslySetInnerHTML={{__html: cleanHtml(review.suggestion)}} /></div>
      </div>
      <div className="cms-actions"><button type="button" data-cms-ai-accept onClick={() => decide(true)}>{c("Voorstel overnemen")}</button><button type="button" data-cms-ai-reject onClick={() => decide(false)}>{c("Voorstel afwijzen")}</button></div>
    </section>}
  </div>;
}
