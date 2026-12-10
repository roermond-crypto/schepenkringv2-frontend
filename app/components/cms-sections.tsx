"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import { fieldText, internalHref, type CmsLocale, type Section, type Snapshot } from "../cms";
import { CmsPicture } from "./cms-image";
import { RichView } from "./cms-rich-view";
import { RichTextEditor } from "./cms-rich-text";
import { contractText, type ContractBlock, type ContractLocale, type ContractVariable } from "../contracts";

export function StructuredDocumentEditor({blocks, update, locale, tokens, signerRoles = ["buyer", "seller", "broker", "marina", "witness"]}: {blocks: ContractBlock[]; update: (blocks: ContractBlock[]) => void; locale: ContractLocale; tokens: ContractVariable[]; signerRoles?: string[]}) {
  const t = (en: string, nl: string, de: string) => contractText(locale, en, nl, de);
  const edit = (index: number, patch: Partial<ContractBlock>) => update(blocks.map((block, i) => i === index ? {...block, ...patch} : block));
  const types = ["heading", "paragraph", "list", "table", "page_break", "signature", "initials", "date_signed", "spacer"];
  function add(type: string) {update([...blocks, type === "heading" ? {type, level: 2, text: ""} : type === "paragraph" ? {type, text: "", style: "normal", align: "left"} : type === "list" ? {type, ordered: false, items: [""]} : type === "table" ? {type, header: true, rows: [["", ""]]} : ["signature", "initials", "date_signed"].includes(type) ? {type, role: "buyer"} : type === "spacer" ? {type, height_mm: 10} : {type}]);}
  return <div className="contract-blocks">{blocks.map((block, index) => <fieldset key={index}><legend>{index + 1}. {block.type.replaceAll("_", " ")}</legend>
    {block.text !== undefined && <><label>{t("Text", "Tekst", "Text")}<textarea value={block.text} maxLength={5000} onChange={e => edit(index, {text: e.target.value})} /></label><label>{t("Insert approved token", "Toegestane variabele invoegen", "Zugelassene Variable einfügen")}<Select value="" onChange={e => {if (e.target.value) edit(index, {text: block.text + "{{" + e.target.value + "}}"});}}><option value="">—</option>{tokens.map(token => <option key={token.key} value={token.key}>{token.key}</option>)}</Select></label></>}
    {block.type === "heading" && <label>{t("Heading level", "Kopniveau", "Überschriftenebene")}<Select value={block.level} onChange={e => edit(index, {level: Number(e.target.value)})}>{[1, 2, 3].map(value => <option key={value}>{value}</option>)}</Select></label>}
    {block.type === "paragraph" && <div className="workspace-actions"><label>{t("Style", "Stijl", "Stil")}<Select value={block.style ?? "normal"} onChange={e => edit(index, {style: e.target.value})}>{["normal", "bold", "italic"].map(value => <option key={value}>{value}</option>)}</Select></label><label>{t("Alignment", "Uitlijning", "Ausrichtung")}<Select value={block.align ?? "left"} onChange={e => edit(index, {align: e.target.value})}>{["left", "center", "right", "justify"].map(value => <option key={value}>{value}</option>)}</Select></label></div>}
    {block.type === "list" && <><label>{t("One item per line", "Eén item per regel", "Ein Eintrag pro Zeile")}<textarea value={block.items?.join("\n") ?? ""} onChange={e => edit(index, {items: e.target.value.split("\n")})} /></label><label><input type="checkbox" checked={block.ordered ?? false} onChange={e => edit(index, {ordered: e.target.checked})} />{t("Numbered list", "Genummerde lijst", "Nummerierte Liste")}</label></>}
    {block.type === "table" && <><label>{t("One row per line, columns separated by tabs", "Eén rij per regel, kolommen gescheiden door tabs", "Eine Zeile pro Zeile, Spalten durch Tabulatoren getrennt")}<textarea value={block.rows?.map(row => row.join("\t")).join("\n") ?? ""} onChange={e => edit(index, {rows: e.target.value.split("\n").map(row => row.split("\t"))})} /></label><label><input type="checkbox" checked={block.header ?? false} onChange={e => edit(index, {header: e.target.checked})} />{t("Header row", "Kopregel", "Kopfzeile")}</label></>}
    {["signature", "initials", "date_signed"].includes(block.type) && <label>{t("Signer role", "Ondertekenaarsrol", "Unterzeichnerrolle")}<Select value={block.role} onChange={e => edit(index, {role: e.target.value})}>{signerRoles.map(value => <option key={value}>{value}</option>)}</Select></label>}
    {block.type === "spacer" && <label>mm<input type="number" min={1} max={200} value={block.height_mm} onChange={e => edit(index, {height_mm: Number(e.target.value)})} /></label>}
    <div className="workspace-actions"><button type="button" aria-label={t("Move block up", "Blok omhoog", "Block nach oben")} disabled={index === 0} onClick={() => {const next = [...blocks]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; update(next);}}>↑</button><button type="button" aria-label={t("Move block down", "Blok omlaag", "Block nach unten")} disabled={index === blocks.length - 1} onClick={() => {const next = [...blocks]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; update(next);}}>↓</button><button type="button" onClick={() => update(blocks.filter((_, i) => i !== index))}>{t("Remove block", "Blok verwijderen", "Block entfernen")}</button></div>
  </fieldset>)}<label>{t("Add document block", "Documentblok toevoegen", "Dokumentblock hinzufügen")}<Select value="" onChange={e => {if (e.target.value) add(e.target.value);}}><option value="">—</option>{types.map(type => <option key={type}>{type}</option>)}</Select></label></div>;
}

const types = ["text", "image_text", "steps", "cta"] as const;

export function PublishedSections({ snapshot, privatePreview = false }: {snapshot?: Snapshot; privatePreview?: boolean}) {
  const sections = snapshot?.fields.sections;
  if (!snapshot || !Array.isArray(sections) || !sections.length) return null;
  return <div className="reference-width cms-sections">
    {sections.map(section => {
      const image = snapshot.media?.find(i => i.field_key === `sections.${section.id}.image`);
      const href = section.cta && internalHref(section.cta.href, "");
      return <section key={section.id} className={image ? "reference-split" : undefined}>
        {image && <figure className="cms-section-image"><CmsPicture image={image} locale={snapshot.locale} privatePreview={privatePreview} /></figure>}
        <div><h2>{section.title}</h2>
          {section.body && <RichView value={section.body} />}
          {section.type === "steps" && <ol>{section.items?.map((step, i) => <li key={i}><h3>{step.title}</h3><RichView value={step.body ?? ""} /></li>)}</ol>}
          {href && <Link className="button button-dark" href={href}>{section.cta?.label}</Link>}
        </div>
      </section>;
    })}
  </div>;
}

export function SectionsEditor({ sections, update, chooseImage, textOnly = false, locale = "nl" }: {
  locale?: CmsLocale; sections: Section[]; update: (sections: Section[]) => void; chooseImage?: (id: string) => void; textOnly?: boolean;
}) {
  const edit = (index: number, patch: Partial<Section>) => update(sections.map((s, i) => i === index ? {...s, ...patch} : s));
  function move(index: number, offset: number) {
    const ordered = [...sections]; [ordered[index], ordered[index + offset]] = [ordered[index + offset], ordered[index]]; update(ordered);
  }
  return <div className="cms-stack">
    {sections.map((s, i) => <details key={s.id} className="cms-card">
      <summary>{i + 1}. {s.title || "Nieuwe sectie"} · {s.type}</summary>
      <div className="cms-fields">
        <label>Type <Select value={s.type} onChange={e => {
          const type = e.target.value as Section["type"];
          update(sections.map((item, j) => j === i ? {id: s.id, title: s.title, body: s.body, type, ...(s.hide_title ? {hide_title: true} : {}),
            ...(type === "steps" ? {items: []} : type === "cta" ? {cta: {label: "", href: "/"}} : {})} : item));
        }}>{types.filter(type => !textOnly || type !== "image_text").map(type => <option key={type}>{type}</option>)}</Select></label>
        <label>{s.id.endsWith("-nohead") ? "Sectienaam (alleen in het CMS, kop niet zichtbaar)" : "Sectiekop"} <input data-cms-field={"sections." + s.id + ".title"} value={s.title} maxLength={500} onChange={e => edit(i, {title: e.target.value})} /></label>
        <label className="cms-check"><input type="checkbox" checked={Boolean(s.hide_title) || s.id.endsWith("-nohead")} disabled={s.id.endsWith("-nohead")} onChange={e => edit(i, {hide_title: e.target.checked || undefined})} /> Kop niet tonen op de pagina</label>
      </div>
      {textOnly ? <label>Tekst <textarea value={s.body ?? ""} maxLength={10000} onChange={e => edit(i, {body: e.target.value})} /></label> : <RichTextEditor key={s.id} fieldKey={"sections." + s.id + ".body"} label="Tekst" locale={locale} value={s.body ?? ""} onChange={body => edit(i, {body})} />}
      {(s.type === "image_text" || (chooseImage && !textOnly)) && <p className="cms-actions">{s.image_id ? "Afbeelding geselecteerd" : s.type === "image_text" ? "Afbeelding vereist" : "Geen CMS-afbeelding (de pagina toont haar eigen foto, als ze die heeft)"} {chooseImage && <button type="button" onClick={() => chooseImage(s.id)}>Kies afbeelding</button>}
        {s.image_id && s.type !== "image_text" && <button type="button" onClick={() => update(sections.map((item, j) => { if (j !== i) return item; const rest = {...item}; delete rest.image_id; delete rest.variant_id; return rest; }))}>Afbeelding verwijderen</button>}</p>}
      {(s.type === "cta" || s.cta) && <div className="cms-fields">
        <label>Knoptekst <input maxLength={160} value={s.cta?.label ?? ""} onChange={e => edit(i, {cta: {label: e.target.value, href: s.cta?.href ?? "/"}})} /></label>
        <label>Interne link <input value={s.cta?.href ?? ""} placeholder="/nl/contact" onChange={e => edit(i, {cta: {label: s.cta?.label ?? "", href: e.target.value}})} /></label>
        {s.type !== "cta" && <button type="button" onClick={() => update(sections.map((item, j) => { if (j !== i) return item; const rest = {...item}; delete rest.cta; return rest; }))}>Knop verwijderen</button>}
      </div>}
      {s.type !== "cta" && !s.cta && !textOnly && <p><button type="button" onClick={() => edit(i, {cta: {label: "", href: "/"}})}>Knop toevoegen</button></p>}
      {s.type === "steps" && <div className="cms-stack">
        {s.items?.map((step, j) => <div className="cms-fields" key={j}>
          <label>Stap {j + 1} <input value={step.title} maxLength={500} onChange={e => edit(i, {items: s.items?.map((item, k) => k === j ? {...item, title: e.target.value} : item)})} /></label>
          {textOnly ? <label>Uitleg <textarea value={step.body ?? ""} maxLength={10000} onChange={e => edit(i, {items: s.items?.map((item, k) => k === j ? {...item, body: e.target.value} : item)})} /></label>
            : <RichTextEditor key={s.id + "-" + j} fieldKey={"sections." + s.id + ".items." + j + ".body"} label="Uitleg" locale={locale} value={step.body ?? ""} onChange={body => edit(i, {items: s.items?.map((item, k) => k === j ? {...item, body} : item)})} />}
          <button type="button" onClick={() => edit(i, {items: s.items?.filter((_, k) => k !== j)})}>Stap verwijderen</button>
        </div>)}
        <button type="button" disabled={(s.items?.length ?? 0) >= 10} onClick={() => edit(i, {items: [...s.items ?? [], {title:"", body:""}]})}>Stap toevoegen</button>
      </div>}
      <div className="cms-actions">
        <button type="button" disabled={!i} onClick={() => move(i, -1)}>Omhoog</button>
        <button type="button" disabled={i === sections.length - 1} onClick={() => move(i, 1)}>Omlaag</button>
        <button type="button" disabled={Boolean(s.image_id && !chooseImage)} onClick={() => update(sections.filter(section => section.id !== s.id))}>Sectie verwijderen</button>
      </div>
    </details>)}
    <button type="button" disabled={sections.length >= 30} onClick={() => update([...sections, {id: "sectie-" + crypto.randomUUID().slice(0, 12), type: "text", title: ""}])}>Sectie toevoegen</button>
  </div>;
}

export function SnapshotDetails({ snapshot }: {snapshot: Snapshot}) {
  return <>
    <h3>{fieldText(snapshot.fields, "hero.title")}</h3>
    <p>{fieldText(snapshot.fields, "hero.description")}</p>
    {snapshot.media?.filter(i => i.field_key === "hero.image").map(image => <CmsPicture key={image.field_key} image={image} locale={snapshot.locale} privatePreview />)}
    <p>{fieldText(snapshot.fields, "cta.label")} · {fieldText(snapshot.fields, "cta.href")}</p>
    <h4>{fieldText(snapshot.fields, "body.title")}</h4>
    <RichView value={fieldText(snapshot.fields, "body.description")} />
    <PublishedSections snapshot={snapshot} privatePreview />
  </>;
}
