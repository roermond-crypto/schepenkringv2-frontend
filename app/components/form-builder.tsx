"use client";

import { Select } from "./ui-select";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, FolderPlus, GitBranch, ListPlus, Plus, Sparkles, Trash2, Type } from "lucide-react";
import { mutation } from "../api-client";
import { ApiState } from "./api-state";
import "../forms.css";
import "../admin-center.css";
import { FormInput, type Answer } from "./participant-kyc";
import { translate, type Locale } from "../i18n";
import { useLocale } from "./locale-context";
import { StatusBadge } from "./ui";

type Labels = Record<string, string>;
type Rule = boolean | { field: string; op: string; value: unknown } | { all: Rule[] } | { any: Rule[] };
type Section = { key: string; label_i18n: Labels; repeatable?: boolean; sort_order?: number; help_i18n?: Labels };
type BuilderField = { key: string; section_key: string; type: string; label_i18n: Labels; help_i18n?: Labels; classification: string; sort_order?: number;
  required_rule?: Rule; visible_rule?: Rule; options?: { key: string; label_i18n: Labels }[]; validation?: Record<string, unknown>;
  access_rule?: { read_roles?: string[]; write_roles?: string[] }; research?: { mode: string; purposes: string[]; domains?: string[]; query_terms?: string } };
export type FormSchema = { default_locale: string; sections: Section[]; fields: BuilderField[] };
const types = ["short_text", "long_text", "email", "phone", "number", "integer", "money", "date", "boolean", "single_select", "multi_select", "country", "address", "file", "image", "consent", "readonly_text"];
/** Languages the forms API stores (all four platform languages). */
const locales = ["nl", "en", "de", "fr"];
const researchTypes = ["short_text", "long_text", "country", "email", "phone", "integer", "number", "date", "single_select"];
function researchDenied(field: BuilderField, schema: FormSchema) {
  return field.classification === "sensitive" || !researchTypes.includes(field.type) || !!schema.sections.find(s => s.key === field.section_key)?.repeatable || /(^|_)(bsn|iban|dob|birth|birthdate|passport|id|biometric|health|politic|religion|crime)(_|$)/i.test(field.key);
}

type T4 = (nl: string, en: string, de: string, fr: string) => string;
function useT(): T4 { const locale = useLocale(); return (nl, en, de, fr) => translate(locale, { nl, en, de, fr }); }

const typeNames: Record<string, [string, string, string, string]> = {
  short_text: ["Korte tekst", "Short text", "Kurzer Text", "Texte court"], long_text: ["Lange tekst", "Long text", "Langer Text", "Texte long"],
  email: ["E-mailadres", "Email address", "E-Mail-Adresse", "Adresse e-mail"], phone: ["Telefoonnummer", "Phone number", "Telefonnummer", "Téléphone"],
  number: ["Getal", "Number", "Zahl", "Nombre"], integer: ["Geheel getal", "Whole number", "Ganzzahl", "Nombre entier"], money: ["Bedrag", "Amount", "Betrag", "Montant"],
  date: ["Datum", "Date", "Datum", "Date"], boolean: ["Ja / nee", "Yes / no", "Ja / Nein", "Oui / non"], single_select: ["Keuzelijst", "Dropdown", "Auswahlliste", "Liste déroulante"],
  multi_select: ["Meerkeuze", "Multiple choice", "Mehrfachauswahl", "Choix multiple"], country: ["Land", "Country", "Land", "Pays"], address: ["Adres", "Address", "Adresse", "Adresse"],
  file: ["Bestand", "File", "Datei", "Fichier"], image: ["Afbeelding", "Image", "Bild", "Image"], consent: ["Toestemming", "Consent", "Einwilligung", "Consentement"],
  readonly_text: ["Infotekst", "Information text", "Infotext", "Texte d’information"],
};
const classificationNames: Record<string, [string, string, string, string]> = {
  public: ["Openbaar", "Public", "Öffentlich", "Public"], personal: ["Persoonsgegeven", "Personal data", "Personenbezogen", "Donnée personnelle"], sensitive: ["Gevoelig", "Sensitive", "Sensibel", "Sensible"],
};
const opNames: Record<string, [string, string, string, string]> = {
  eq: ["is gelijk aan", "equals", "ist gleich", "est égal à"], ne: ["is niet", "is not", "ist nicht", "n’est pas"], in: ["is een van", "is one of", "ist eines von", "fait partie de"],
  not_in: ["is geen van", "is none of", "ist keines von", "ne fait pas partie de"], gt: ["groter dan", "greater than", "größer als", "supérieur à"], gte: ["minstens", "at least", "mindestens", "au moins"],
  lt: ["kleiner dan", "less than", "kleiner als", "inférieur à"], lte: ["hoogstens", "at most", "höchstens", "au plus"], exists: ["is ingevuld", "is filled in", "ist ausgefüllt", "est renseigné"],
};
const name4 = (names: [string, string, string, string] | undefined, t: T4, fallback: string) => names ? t(...names) : fallback.replaceAll("_", " ");
const labelOf = (labels: Labels | undefined, locale: string, fallback: string) => labels?.[locale] || labels?.en || labels?.nl || Object.values(labels ?? {})[0] || fallback;

function JsonSetting<T>({ name, value, onChange }: { name: string; value: T; onChange: (value: T) => void }) {
  const t = useT();
  const [text, setText] = useState(JSON.stringify(value, null, 2));
  const [invalid, setInvalid] = useState(false);
  const message = t("Vul geldige JSON in voordat je opslaat.", "Enter valid JSON before saving.", "Geben Sie vor dem Speichern gültiges JSON ein.", "Saisissez un JSON valide avant d’enregistrer.");
  return <label>{name}<textarea value={text} aria-invalid={invalid} onChange={e => {
    setText(e.target.value);
    try { onChange(JSON.parse(e.target.value)); setInvalid(false); e.target.setCustomValidity(""); } catch { setInvalid(true); e.target.setCustomValidity(message); }
  }} />{invalid && <span role="alert" className="fb-errors" style={{ listStyle: "none", paddingLeft: 14 }}>{message}</span>}
  </label>;
}

/** Labels in every interface language (NL, EN, DE, FR). */
function Languages({ title, value, onChange, multiline = false }: { title: string; value?: Labels; onChange: (value: Labels) => void; multiline?: boolean }) {
  const t = useT();
  return <div className="fb-box"><h4><Type size={15} aria-hidden="true" />{title}</h4><div className="fb-langs">
    {locales.map(locale => <label key={locale}><span><span className="fb-lang-tag">{locale.toUpperCase()}</span></span>
      {multiline ? <textarea style={{ fontFamily: "inherit", fontSize: 14 }} value={value?.[locale] ?? ""} maxLength={3000} onChange={e => { const next = { ...value }; if (e.target.value) next[locale] = e.target.value; else delete next[locale]; onChange(next); }} />
        : <input value={value?.[locale] ?? ""} maxLength={3000} onChange={e => { const next = { ...value }; if (e.target.value) next[locale] = e.target.value; else delete next[locale]; onChange(next); }} />}</label>)}
  </div></div>;
}

type Selection = { kind: "field"; index: number } | { kind: "section"; index: number };

export function FormBuilder({ schema, onChange }: { schema: FormSchema; onChange: (schema: FormSchema) => void }) {
  const t = useT();
  const uiLocale = useLocale();
  const [selection, setSelection] = useState<Selection>(schema.fields.length ? { kind: "field", index: 0 } : { kind: "section", index: 0 });
  const [previewLocale, setPreviewLocale] = useState<string>(locales.includes(uiLocale) ? uiLocale : "en");
  const [values, setValues] = useState<Record<string, unknown>>({});
  const update = (index: number, patch: Partial<BuilderField>) => onChange({ ...schema, fields: schema.fields.map((field, i) => i === index ? { ...field, ...patch, ...(patch.classification === "sensitive" ? { research: undefined } : {}) } : field) });
  const updateSection = (index: number, patch: Partial<Section>) => onChange({ ...schema, sections: schema.sections.map((section, i) => i === index ? { ...section, ...patch } : section) });
  const move = (group: "fields" | "sections", index: number, offset: number) => {
    const rows = [...schema[group]]; [rows[index], rows[index + offset]] = [rows[index + offset], rows[index]];
    onChange({ ...schema, [group]: rows.map((row, sort_order) => ({ ...row, sort_order })) });
    setSelection({ kind: group === "fields" ? "field" : "section", index: index + offset });
  };
  const addField = (sectionKey: string) => {
    const field: BuilderField = { key: "field_" + crypto.randomUUID().slice(0, 8), section_key: sectionKey, type: "short_text", classification: "personal", label_i18n: { nl: "Nieuw veld", en: "New field", de: "Neues Feld", fr: "Nouveau champ" }, sort_order: schema.fields.length };
    onChange({ ...schema, fields: [...schema.fields, field] }); setSelection({ kind: "field", index: schema.fields.length });
  };
  const addSection = () => {
    onChange({ ...schema, sections: [...schema.sections, { key: "group_" + crypto.randomUUID().slice(0, 8), label_i18n: { nl: "Nieuwe sectie", en: "New section", de: "Neuer Abschnitt", fr: "Nouvelle section" }, sort_order: schema.sections.length }] });
    setSelection({ kind: "section", index: schema.sections.length });
  };
  const required = schema.fields.filter(field => field.required_rule !== false && field.required_rule !== undefined).length;
  const conditional = schema.fields.filter(field => typeof field.visible_rule === "object").length;
  const field = selection.kind === "field" ? schema.fields[selection.index] : undefined;
  const section = selection.kind === "section" ? schema.sections[selection.index] : undefined;

  return <div className="form-builder fb-wrap">
    <div className="fb-summary">
      <StatusBadge tone="accent" dot={false}>{schema.sections.length} {t("secties", "sections", "Abschnitte", "sections")}</StatusBadge>
      <StatusBadge tone="info" dot={false}>{schema.fields.length} {t("velden", "fields", "Felder", "champs")}</StatusBadge>
      <StatusBadge tone="danger" dot={false}>{required} {t("verplicht", "required", "Pflicht", "obligatoires")}</StatusBadge>
      <StatusBadge tone="brass" dot={false}>{conditional} {t("voorwaardelijk", "conditional", "bedingt", "conditionnels")}</StatusBadge>
      <span className="ag-spacer" />
      <label className="ag-row" style={{ gap: 8, display: "flex" }}>{t("Standaardtaal", "Default language", "Standardsprache", "Langue par défaut")}<Select className="ag-select" value={schema.default_locale} onChange={e => onChange({ ...schema, default_locale: e.target.value })}>{locales.map(locale => <option key={locale} value={locale}>{locale.toUpperCase()}</option>)}</Select></label>
    </div>
    <p className="ag-muted" style={{ margin: "0 0 14px" }}>{t("Wijzigingen worden een nieuwe conceptversie. Gepubliceerde versies en bestaande inzendingen blijven ongewijzigd.", "Changes become a new draft version. Published versions and existing submissions stay unchanged.", "Änderungen werden zu einer neuen Entwurfsversion. Veröffentlichte Versionen und bestehende Einreichungen bleiben unverändert.", "Les modifications créent un nouveau brouillon. Les versions publiées et les soumissions existantes restent inchangées.")}</p>
    <div className="fb">
      <aside className="fb-pane" aria-label={t("Structuur", "Structure", "Struktur", "Structure")}>
        <div className="fb-pane-head">{t("Structuur", "Structure", "Struktur", "Structure")}<span className="ag-muted"><button type="button" className="ag-btn ag-btn-ghost" style={{ height: 28, minHeight: 28, padding: "0 6px" }} onClick={addSection}><FolderPlus size={15} aria-hidden="true" />{t("Sectie", "Section", "Abschnitt", "Section")}</button></span></div>
        <div className="fb-outline">
          {schema.sections.map((group, sectionIndex) => <div className="fb-section" key={group.key + sectionIndex}>
            <button type="button" className="fb-field-btn" aria-current={selection.kind === "section" && selection.index === sectionIndex} onClick={() => setSelection({ kind: "section", index: sectionIndex })} style={{ fontWeight: 600, color: "var(--ui-text)" }}>{labelOf(group.label_i18n, uiLocale, group.key)}{group.repeatable && <span className="fb-type">↻</span>}</button>
            {schema.fields.map((item, index) => item.section_key !== group.key ? null :
              <button type="button" key={item.key + index} className="fb-field-btn" style={{ paddingLeft: 20 }} aria-current={selection.kind === "field" && selection.index === index} onClick={() => setSelection({ kind: "field", index })}>
                {typeof item.visible_rule === "object" && <GitBranch size={13} aria-label={t("Voorwaardelijk", "Conditional", "Bedingt", "Conditionnel")} />}
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{labelOf(item.label_i18n, uiLocale, item.key)}</span>
                {item.required_rule !== false && item.required_rule !== undefined && <span className="fb-req" aria-label={t("verplicht", "required", "Pflicht", "obligatoire")}>*</span>}
                <span className="fb-type">{name4(typeNames[item.type], t, item.type)}</span>
              </button>)}
            <button type="button" className="fb-field-btn" style={{ paddingLeft: 20, color: "var(--ui-teal-600)" }} onClick={() => addField(group.key)}><Plus size={14} aria-hidden="true" />{t("Veld toevoegen", "Add field", "Feld hinzufügen", "Ajouter un champ")}</button>
          </div>)}
        </div>
      </aside>

      <section className="fb-pane" aria-label={t("Bewerken", "Edit", "Bearbeiten", "Modifier")}>
        {field && selection.kind === "field" && <FieldEditor key={selection.index} field={field} index={selection.index} schema={schema} update={update} move={move}
          remove={() => { onChange({ ...schema, fields: schema.fields.filter((_, i) => i !== selection.index) }); setSelection({ kind: "field", index: Math.max(0, selection.index - 1) }); }}
          duplicate={() => { const copy = { ...structuredClone(field), key: field.key + "_copy", sort_order: schema.fields.length }; onChange({ ...schema, fields: [...schema.fields, copy] }); setSelection({ kind: "field", index: schema.fields.length }); }} />}
        {section && selection.kind === "section" && <>
          <div className="fb-pane-head"><FolderPlus size={15} aria-hidden="true" />{labelOf(section.label_i18n, uiLocale, section.key)}<span className="ag-muted">{t("Sectie", "Section", "Abschnitt", "Section")} {selection.index + 1}</span></div>
          <div className="fb-editor">
            <Languages title={t("Titel van de sectie", "Section title", "Abschnittstitel", "Titre de la section")} value={section.label_i18n} onChange={label_i18n => updateSection(selection.index, { label_i18n })} />
            <div className="fb-grid">
              <label>{t("Technische sleutel", "Technical key", "Technischer Schlüssel", "Clé technique")}<input required pattern="[a-z][a-z0-9_]*" value={section.key} onChange={e => onChange({ ...schema, sections: schema.sections.map((s, i) => i === selection.index ? { ...s, key: e.target.value } : s), fields: schema.fields.map(f => f.section_key === section.key ? { ...f, section_key: e.target.value } : f) })} /></label>
              <label className="fb-check"><input type="checkbox" checked={!!section.repeatable} onChange={e => updateSection(selection.index, { repeatable: e.target.checked })} />{t("Herhaalbaar (bijv. meerdere motoren)", "Repeatable (e.g. several engines)", "Wiederholbar (z. B. mehrere Motoren)", "Répétable (p. ex. plusieurs moteurs)")}</label>
            </div>
            <div className="fb-actions">
              <button type="button" className="ag-btn" disabled={!selection.index} onClick={() => move("sections", selection.index, -1)}><ArrowUp size={15} aria-hidden="true" />{t("Omhoog", "Move up", "Nach oben", "Monter")}</button>
              <button type="button" className="ag-btn" disabled={selection.index === schema.sections.length - 1} onClick={() => move("sections", selection.index, 1)}><ArrowDown size={15} aria-hidden="true" />{t("Omlaag", "Move down", "Nach unten", "Descendre")}</button>
              <span className="ag-spacer" />
              <button type="button" className="ag-btn ag-btn-danger" disabled={schema.sections.length === 1 || schema.fields.some(f => f.section_key === section.key)} title={t("Alleen lege secties kunnen worden verwijderd.", "Only empty sections can be removed.", "Nur leere Abschnitte können entfernt werden.", "Seules les sections vides peuvent être supprimées.")} onClick={() => { onChange({ ...schema, sections: schema.sections.filter((_, i) => i !== selection.index) }); setSelection({ kind: "section", index: 0 }); }}><Trash2 size={15} aria-hidden="true" />{t("Sectie verwijderen", "Remove section", "Abschnitt entfernen", "Supprimer la section")}</button>
            </div>
          </div>
        </>}
      </section>

      <aside className="fb-pane fb-preview-pane" aria-label={t("Live voorbeeld", "Live preview", "Live-Vorschau", "Aperçu en direct")}>
        <div className="fb-pane-head"><Eye size={15} aria-hidden="true" />{t("Live voorbeeld", "Live preview", "Live-Vorschau", "Aperçu en direct")}<span className="ag-muted"><Select className="ag-select" style={{ height: 28 }} aria-label={t("Voorbeeldtaal", "Preview language", "Vorschausprache", "Langue de l’aperçu")} value={previewLocale} onChange={e => setPreviewLocale(e.target.value)}>{locales.map(locale => <option key={locale} value={locale}>{locale.toUpperCase()}</option>)}</Select></span></div>
        <LivePreview schema={schema} locale={previewLocale} values={values} setValues={setValues} current={field?.key} />
      </aside>
    </div>
    <input type="hidden" name="schema" value={JSON.stringify(schema)} />
  </div>;
}

function FieldEditor({ field, index, schema, update, move, remove, duplicate }: { field: BuilderField; index: number; schema: FormSchema; update: (index: number, patch: Partial<BuilderField>) => void; move: (group: "fields", index: number, offset: number) => void; remove: () => void; duplicate: () => void }) {
  const t = useT(); const uiLocale = useLocale();
  const select = ["single_select", "multi_select"].includes(field.type);
  const isRequired = field.required_rule !== false && field.required_rule !== undefined;
  return <>
    <div className="fb-pane-head"><Type size={15} aria-hidden="true" />{labelOf(field.label_i18n, uiLocale, field.key)}<span className="ag-muted"><StatusBadge tone="info" dot={false}>{name4(typeNames[field.type], t, field.type)}</StatusBadge></span></div>
    <div className="fb-editor">
      <Languages title={t("Vraag / label", "Question / label", "Frage / Bezeichnung", "Question / libellé")} value={field.label_i18n} onChange={label_i18n => update(index, { label_i18n })} />
      <div className="fb-grid">
        <label>{t("Soort veld", "Field type", "Feldtyp", "Type de champ")}<Select value={field.type} onChange={e => update(index, { type: e.target.value, options: ["single_select", "multi_select"].includes(e.target.value) ? field.options?.length ? field.options : [{ key: "option_one", label_i18n: { nl: "Optie", en: "Option", de: "Option" } }] : [] })}>{types.map(type => <option key={type} value={type}>{name4(typeNames[type], t, type)}</option>)}</Select></label>
        <label>{t("Sectie", "Section", "Abschnitt", "Section")}<Select value={field.section_key} onChange={e => update(index, { section_key: e.target.value })}>{schema.sections.map(s => <option key={s.key} value={s.key}>{labelOf(s.label_i18n, uiLocale, s.key)}</option>)}</Select></label>
        <label>{t("Gegevensklasse", "Data class", "Datenklasse", "Classe de données")}<Select value={field.classification} onChange={e => { const next = { ...field, classification: e.target.value }; if (e.target.value === "sensitive") delete next.research; update(index, next); }}>{["public", "personal", "sensitive"].map(value => <option key={value} value={value}>{name4(classificationNames[value], t, value)}</option>)}</Select></label>
        <label>{t("Technische sleutel", "Technical key", "Technischer Schlüssel", "Clé technique")}<input required pattern="[a-z][a-z0-9_]*" value={field.key} onChange={e => update(index, { key: e.target.value })} /></label>
      </div>
      <label className="fb-check"><input type="checkbox" checked={isRequired} onChange={e => update(index, { required_rule: e.target.checked ? field.visible_rule ?? true : false })} />{t("Verplicht (wanneer zichtbaar)", "Required (when visible)", "Pflichtfeld (wenn sichtbar)", "Obligatoire (si visible)")}</label>
      {select && <div className="fb-box"><h4><ListPlus size={15} aria-hidden="true" />{t("Keuzemogelijkheden", "Choices", "Auswahlmöglichkeiten", "Choix")}</h4>
        {field.options?.map((option, i) => <div className="fb-option" key={i}>
          <label>{t("Sleutel", "Key", "Schlüssel", "Clé")}<input required pattern="[a-z][a-z0-9_]*" value={option.key} onChange={e => update(index, { options: field.options!.map((o, n) => n === i ? { ...o, key: e.target.value } : o) })} /></label>
          {locales.map(l => <label key={l}><span className="fb-lang-tag">{l.toUpperCase()}</span><input value={option.label_i18n[l] ?? ""} onChange={e => { const label_i18n = { ...option.label_i18n }; if (e.target.value) label_i18n[l] = e.target.value; else delete label_i18n[l]; update(index, { options: field.options!.map((o, n) => n === i ? { ...o, label_i18n } : o) }); }} /></label>)}
          <button type="button" className="ag-btn ag-btn-danger" aria-label={t("Keuze verwijderen", "Remove choice", "Auswahl entfernen", "Supprimer le choix")} onClick={() => update(index, { options: field.options!.filter((_, n) => n !== i) })}><Trash2 size={15} aria-hidden="true" /></button>
        </div>)}
        <button type="button" className="ag-btn" onClick={() => update(index, { options: [...field.options ?? [], { key: "option_" + crypto.randomUUID().slice(0, 8), label_i18n: {} }] })}><Plus size={15} aria-hidden="true" />{t("Keuze toevoegen", "Add choice", "Auswahl hinzufügen", "Ajouter un choix")}</button>
      </div>}
      <Condition field={field} fields={schema.fields} onChange={rule => update(index, { visible_rule: rule, ...(field.required_rule ? { required_rule: rule } : {}) })} />
      <details className="fb-box"><summary style={{ cursor: "pointer", font: "600 13px var(--ui-font)" }}>{t("Hulptekst", "Help text", "Hilfetext", "Texte d’aide")}</summary><Languages title={t("Hulptekst onder de vraag", "Help text below the question", "Hilfetext unter der Frage", "Texte d’aide sous la question")} value={field.help_i18n} onChange={help_i18n => update(index, { help_i18n })} multiline /></details>
      <details className="fb-box"><summary style={{ cursor: "pointer", font: "600 13px var(--ui-font)" }}><Sparkles size={14} aria-hidden="true" /> {t("AI-onderzoek (optioneel)", "AI research (optional)", "KI-Recherche (optional)", "Recherche IA (facultatif)")}</summary>
        <p className="ag-muted">{t("Gevoelige verrijking is uitgesloten. Suggesties vereisen altijd menselijke controle.", "Sensitive enrichment is denied. Suggestions always require human review.", "Sensible Anreicherung ist ausgeschlossen. Vorschläge erfordern immer eine menschliche Prüfung.", "L’enrichissement sensible est exclu. Les suggestions exigent toujours une vérification humaine.")}</p>
        <label>{t("Onderzoeksmodus", "Research mode", "Recherchemodus", "Mode de recherche")}<Select disabled={researchDenied(field, schema)} value={field.research?.mode ?? "disabled"} onChange={e => { const next = { ...field }; if (e.target.value === "disabled") next.research = undefined; else next.research = { mode: e.target.value, purposes: ["kyc_due_diligence"], domains: [], query_terms: "" }; update(index, next); }}>
          <option value="disabled">{t("Uit", "Off", "Aus", "Désactivé")}</option><option value="public_name">{t("Openbare naam", "Public name", "Öffentlicher Name", "Nom public")}</option><option value="private_match">{t("Alleen privé-matching", "Private matching only", "Nur privater Abgleich", "Correspondance privée uniquement")}</option><option value="suggest">{t("Suggesties met bronnen", "Cited suggestions", "Vorschläge mit Quellen", "Suggestions sourcées")}</option></Select></label>
        {field.research && <>
          <label>{t("Toegestaan doel", "Allowed purpose", "Zulässiger Zweck", "Finalité autorisée")}<Select value={field.research.purposes[0]} onChange={e => update(index, { research: { ...field.research!, purposes: [e.target.value] } })}><option value="kyc_due_diligence">{t("KYC-onderzoek", "KYC due diligence", "KYC-Prüfung", "Vérification KYC")}</option><option value="crm_enrichment">{t("CRM-verrijking", "CRM enrichment", "CRM-Anreicherung", "Enrichissement CRM")}</option></Select></label>
          {field.research.mode === "suggest" && <><label>{t("Goedgekeurde bronnen (komma-gescheiden)", "Approved source domains (comma separated)", "Zugelassene Quellen (kommagetrennt)", "Domaines sources approuvés (séparés par des virgules)")}<input required value={field.research.domains?.join(", ") ?? ""} onChange={e => update(index, { research: { ...field.research!, domains: e.target.value.split(",").map(s => s.trim()).filter(Boolean) } })} /></label>
            <label>{t("Vaste zoektermen", "Fixed public query terms", "Feste Suchbegriffe", "Termes de recherche fixes")}<input required pattern="[a-zA-Z ]+" maxLength={80} value={field.research.query_terms ?? ""} onChange={e => update(index, { research: { ...field.research!, query_terms: e.target.value } })} /></label></>}
        </>}
      </details>
      <details className="fb-box"><summary style={{ cursor: "pointer", font: "600 13px var(--ui-font)" }}>{t("Geavanceerd: validatie en rollen", "Advanced: validation and roles", "Erweitert: Validierung und Rollen", "Avancé : validation et rôles")}</summary>
        <JsonSetting key={field.key + "validation"} name={t("Validatieregels", "Validation rules", "Validierungsregeln", "Règles de validation")} value={field.validation ?? {}} onChange={validation => update(index, { validation })} />
        <JsonSetting key={field.key + "access"} name={t("Lees-/schrijfrechten per rol", "Read/write access per role", "Lese-/Schreibrechte je Rolle", "Accès lecture/écriture par rôle")} value={field.access_rule ?? {}} onChange={access_rule => update(index, { access_rule })} />
      </details>
      <div className="fb-actions">
        <button type="button" className="ag-btn" disabled={!index} onClick={() => move("fields", index, -1)}><ArrowUp size={15} aria-hidden="true" />{t("Omhoog", "Move up", "Nach oben", "Monter")}</button>
        <button type="button" className="ag-btn" disabled={index === schema.fields.length - 1} onClick={() => move("fields", index, 1)}><ArrowDown size={15} aria-hidden="true" />{t("Omlaag", "Move down", "Nach unten", "Descendre")}</button>
        <button type="button" className="ag-btn" onClick={duplicate}><Copy size={15} aria-hidden="true" />{t("Dupliceren", "Duplicate", "Duplizieren", "Dupliquer")}</button>
        <span className="ag-spacer" />
        <button type="button" className="ag-btn ag-btn-danger" disabled={schema.fields.length === 1} onClick={remove}><Trash2 size={15} aria-hidden="true" />{t("Veld verwijderen", "Remove field", "Feld entfernen", "Supprimer le champ")}</button>
      </div>
    </div>
  </>;
}

function Condition({ field, fields, onChange }: { field: BuilderField; fields: BuilderField[]; onChange: (rule: Rule) => void }) {
  const t = useT(); const uiLocale = useLocale();
  const rule = field.visible_rule ?? true;
  const simple = typeof rule === "object" && "field" in rule ? rule : undefined;
  const reference = fields.find(f => f.key === simple?.field);
  return <div className="fb-box"><h4><GitBranch size={15} aria-hidden="true" />{t("Wanneer tonen?", "When to show?", "Wann anzeigen?", "Quand afficher ?")}</h4>
    <div className="fb-grid">
      <label>{t("Toon dit veld", "Show this field", "Feld anzeigen", "Afficher ce champ")}<Select value={simple ? simple.field : typeof rule === "boolean" ? String(rule) : "advanced"} onChange={e => onChange(e.target.value === "true" ? true : e.target.value === "false" ? false : { field: e.target.value, op: "eq", value: fields.find(f => f.key === e.target.value)?.options?.[0]?.key ?? "" })}>
        <option value="true">{t("Altijd", "Always", "Immer", "Toujours")}</option><option value="false">{t("Verborgen", "Hidden", "Ausgeblendet", "Masqué")}</option>
        {!simple && typeof rule === "object" && <option value="advanced">{t("Geavanceerde voorwaarde", "Advanced condition", "Erweiterte Bedingung", "Condition avancée")}</option>}
        {fields.filter(f => f.key !== field.key).map(f => <option key={f.key} value={f.key}>{t("Als", "When", "Wenn", "Si")} “{labelOf(f.label_i18n, uiLocale, f.key)}”</option>)}</Select></label>
      {simple && <label>{t("Voorwaarde", "Condition", "Bedingung", "Condition")}<Select value={simple.op} onChange={e => onChange({ ...simple, op: e.target.value, value: e.target.value === "exists" ? true : "" })}>{Object.keys(opNames).map(op => <option key={op} value={op}>{name4(opNames[op], t, op)}</option>)}</Select></label>}
      {simple && simple.op !== "exists" && (reference?.options?.length && ["eq", "ne"].includes(simple.op)
        ? <label>{t("Waarde", "Value", "Wert", "Valeur")}<Select value={String(simple.value)} onChange={e => onChange({ ...simple, value: e.target.value })}>{reference.options.map(option => <option key={option.key} value={option.key}>{labelOf(option.label_i18n, uiLocale, option.key)}</option>)}</Select></label>
        : <label>{t("Waarde", "Value", "Wert", "Valeur")}<input value={typeof simple.value === "object" ? JSON.stringify(simple.value) : String(simple.value)} onChange={e => {
          let value: unknown = e.target.value;
          if (["in", "not_in"].includes(simple.op)) { try { value = JSON.parse(e.target.value); } catch { return; } }
          else if (["boolean", "consent"].includes(reference?.type ?? "")) value = e.target.value === "true";
          else if (["number", "integer"].includes(reference?.type ?? "")) value = Number(e.target.value);
          onChange({ ...simple, value });
        }} /></label>)}
    </div>
    <details><summary className="ag-muted" style={{ cursor: "pointer" }}>{t("Geavanceerde regel (alle / een van)", "Advanced rule (all / any)", "Erweiterte Regel (alle / eine)", "Règle avancée (toutes / une)")}</summary><JsonSetting key={JSON.stringify(rule)} name="JSON" value={rule} onChange={onChange} /></details>
  </div>;
}

/** Evaluates simple visibility rules locally so the preview reacts while you type. The server stays authoritative. */
function visible(rule: Rule | undefined, values: Record<string, unknown>): boolean {
  if (rule === undefined || rule === true) return true;
  if (rule === false) return false;
  if ("all" in rule) return rule.all.every(item => visible(item, values));
  if ("any" in rule) return rule.any.some(item => visible(item, values));
  const value = values[rule.field];
  switch (rule.op) {
    case "eq": return value === rule.value || String(value ?? "") === String(rule.value);
    case "ne": return String(value ?? "") !== String(rule.value);
    case "in": return Array.isArray(rule.value) && rule.value.map(String).includes(String(value));
    case "not_in": return Array.isArray(rule.value) && !rule.value.map(String).includes(String(value));
    case "gt": return Number(value) > Number(rule.value);
    case "gte": return Number(value) >= Number(rule.value);
    case "lt": return Number(value) < Number(rule.value);
    case "lte": return Number(value) <= Number(rule.value);
    case "exists": return value !== undefined && value !== "" && value !== null && value !== false;
    default: return true;
  }
}

/** Whether a field's required rule applies to the current answers (`true`, or a condition that currently holds). */
function requiredNow(rule: Rule | undefined, values: Record<string, unknown>): boolean {
  return rule !== undefined && rule !== false && visible(rule, values);
}

function LivePreview({ schema, locale, values, setValues, current }: { schema: FormSchema; locale: string; values: Record<string, unknown>; setValues: (values: Record<string, unknown>) => void; current?: string }) {
  const t = useT();
  const hidden = useMemo(() => schema.fields.filter(field => !visible(field.visible_rule, values)).length, [schema, values]);
  const set = (key: string, value: unknown) => setValues({ ...values, [key]: value });
  return <div className="fb-preview">
    {schema.sections.map(section => {
      const fields = schema.fields.filter(field => field.section_key === section.key && visible(field.visible_rule, values));
      return <div key={section.key} style={{ display: "grid", gap: 12 }}>
        <div className="fb-preview-section">{labelOf(section.label_i18n, locale, section.key)}</div>
        {fields.map(field => {
          // A conditional "required" rule only marks the field required while the preview answers satisfy it (same rule as the server).
          const label = labelOf(field.label_i18n, locale, field.key), required = requiredNow(field.required_rule, values);
          const value = values[field.key];
          return <div key={field.key} className={"fb-preview-field" + (field.key === current ? " is-current" : "")}>
            {field.type === "boolean" || field.type === "consent"
              ? <label className="fb-check" style={{ background: "transparent", border: 0, padding: 0 }}><input type="checkbox" checked={value === true} onChange={e => set(field.key, e.target.checked)} />{label}{required && <span className="fb-req"> *</span>}</label>
              : <label style={{ display: "grid", gap: 6, color: "var(--ui-text)", fontWeight: 500 }}><span>{label}{required && <span className="fb-req" style={{ color: "var(--ui-danger)" }}> *</span>}</span>
                {field.type === "single_select" ? <Select value={String(value ?? "")} onChange={e => set(field.key, e.target.value)}><option value="">{t("Kies…", "Choose…", "Wählen…", "Choisir…")}</option>{field.options?.map(option => <option key={option.key} value={option.key}>{labelOf(option.label_i18n, locale, option.key)}</option>)}</Select>
                  : field.type === "multi_select" ? <select multiple value={Array.isArray(value) ? value as string[] : []} onChange={e => set(field.key, [...e.target.selectedOptions].map(option => option.value))}>{field.options?.map(option => <option key={option.key} value={option.key}>{labelOf(option.label_i18n, locale, option.key)}</option>)}</select>
                  : field.type === "long_text" ? <textarea style={{ fontFamily: "inherit", fontSize: 14 }} value={String(value ?? "")} onChange={e => set(field.key, e.target.value)} />
                  : field.type === "readonly_text" ? <small>{labelOf(field.help_i18n, locale, "")}</small>
                  : ["file", "image", "address"].includes(field.type) ? <input disabled placeholder={t("Upload / adres in het echte formulier", "Upload / address in the live form", "Upload / Adresse im echten Formular", "Envoi / adresse dans le vrai formulaire")} />
                  : <input type={({ email: "email", phone: "tel", number: "number", integer: "number", money: "number", date: "date" } as Record<string, string>)[field.type] ?? "text"} value={String(value ?? "")} onChange={e => set(field.key, ["number", "integer", "money"].includes(field.type) ? e.target.value === "" ? "" : Number(e.target.value) : e.target.value)} />}
              </label>}
            {field.help_i18n && field.type !== "readonly_text" && <small>{labelOf(field.help_i18n, locale, "")}</small>}
          </div>;
        })}
        {!fields.length && <p className="fb-hidden-note">{t("Geen zichtbare velden in deze sectie.", "No visible fields in this section.", "Keine sichtbaren Felder in diesem Abschnitt.", "Aucun champ visible dans cette section.")}</p>}
      </div>;
    })}
    {hidden > 0 && <p className="fb-hidden-note"><EyeOff size={13} aria-hidden="true" /> {hidden} {t("velden verborgen door voorwaarden — vul het voorbeeld in om ze te zien.", "fields hidden by conditions — fill in the preview to reveal them.", "Felder durch Bedingungen ausgeblendet — füllen Sie die Vorschau aus, um sie zu sehen.", "champs masqués par des conditions — remplissez l’aperçu pour les voir.")}</p>}
  </div>;
}

type Preview = { visible_fields: string[]; missing_required: string[]; schema: FormSchema; errors: Record<string, string[]> };
const previewCountries = ["NL", "BE", "DE", "FR", "LU", "GB", "IE", "ES", "IT", "AT", "CH", "DK", "NO", "SE", "PL", "PT", "US"];
/** Fields that model the applicant as an individual or a company (e.g. the KYC `entity_type`). */
const entityFields = (schema?: FormSchema) => schema?.fields.filter(f => f.type === "single_select" && ["individual", "company"].every(key => f.options?.some(option => option.key === key))) ?? [];
/** Server-side preview of a saved version for one role (authoritative visibility and validation). Refreshes while you change the scenario or answers. */
export function FormPreview({ formId, versionId }: { formId: string; versionId: string }) {
  const t = useT(); const uiLocale = useLocale();
  const [role, setRole] = useState("buyer"); const [locale, setLocale] = useState("nl");
  const [values, setValues] = useState<Record<string, unknown>>({}); const [result, setResult] = useState<Preview>();
  const [error, setError] = useState<unknown>(); const [pending, setPending] = useState(false); const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);
  // The JSON editor is re-seeded only when the scenario controls or preview inputs change the answers, not while typing in it.
  const [jsonRevision, setJsonRevision] = useState(0);
  const body = JSON.stringify({ version_id: versionId, role_key: role, locale, values });
  useEffect(() => {
    const request = ++latest.current;
    const timer = window.setTimeout(() => {
      setPending(true); setError(undefined);
      mutation<Preview>("/forms/" + formId + "/preview", "POST", JSON.parse(body) as Record<string, unknown>)
        .then(({ data }) => { if (request === latest.current) setResult(data); })
        .catch(failure => { if (request === latest.current) setError(failure); })
        .finally(() => { if (request === latest.current) setPending(false); });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [formId, body, attempt]);
  const schema = result?.schema;
  const entity = entityFields(schema); const countries = schema?.fields.filter(f => f.type === "country") ?? [];
  const entityValue = entity.length ? String(values[entity[0].key] ?? "") : ""; const countryValue = countries.length ? String(values[countries[0].key] ?? "") : "";
  const assign = (keys: string[], value: string) => { setJsonRevision(revision => revision + 1); setValues(current => { const next = { ...current }; for (const key of keys) { if (value) next[key] = value; else delete next[key]; } return next; }); };
  const countryName = (code: string) => { try { return new Intl.DisplayNames([uiLocale], { type: "region" }).of(code) ?? code; } catch { return code; } };
  const roles: Record<string, [string, string, string, string]> = { buyer: ["Koper", "Buyer", "Käufer", "Acheteur"], seller: ["Verkoper", "Seller", "Verkäufer", "Vendeur"], harbour: ["Haven", "Harbour", "Hafen", "Port"], broker: ["Makelaar", "Broker", "Makler", "Courtier"] };
  return <section className="ui-card" style={{ padding: 20 }} aria-label={t("Voorbeeld per rol", "Role preview", "Rollenvorschau", "Aperçu par rôle")} aria-busy={pending}>
    <h3 className="ag-panel-title"><Eye size={16} aria-hidden="true" />{t("Opgeslagen versie bekijken als rol", "Preview saved version as a role", "Gespeicherte Version als Rolle ansehen", "Aperçu de la version enregistrée par rôle")}</h3>
    <p className="ag-muted">{t("Het voorbeeld geeft geen rechten en slaat geen antwoorden op. Het ververst automatisch zodra je de situatie of een antwoord wijzigt.", "Preview grants no permissions and does not save answers. It refreshes automatically when you change the scenario or an answer.", "Die Vorschau gewährt keine Rechte und speichert keine Antworten. Sie aktualisiert sich automatisch, wenn Sie das Szenario oder eine Antwort ändern.", "L’aperçu n’accorde aucun droit et n’enregistre aucune réponse. Il se met à jour automatiquement lorsque vous modifiez le scénario ou une réponse.")}</p>
    <div className="ag-toolbar" style={{ margin: "12px 0", flexWrap: "wrap" }}>
      <label className="ag-row" style={{ display: "flex", gap: 8 }}>{t("Rol", "Role", "Rolle", "Rôle")}<Select className="ag-select" value={role} onChange={e => setRole(e.target.value)}>{Object.keys(roles).map(r => <option key={r} value={r}>{name4(roles[r], t, r)}</option>)}</Select></label>
      <label className="ag-row" style={{ display: "flex", gap: 8 }}>{t("Taal", "Language", "Sprache", "Langue")}<Select className="ag-select" value={locale} onChange={e => setLocale(e.target.value)}>{locales.map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}</Select></label>
      <label className="ag-row" style={{ display: "flex", gap: 8 }}>{t("Particulier of bedrijf", "Individual or company", "Privatperson oder Unternehmen", "Particulier ou entreprise")}<Select className="ag-select" value={entityValue} disabled={!entity.length} onChange={e => assign(entity.map(f => f.key), e.target.value)}>
        <option value="">{t("Niet ingevuld", "Not answered", "Nicht beantwortet", "Non renseigné")}</option><option value="individual">{t("Particulier", "Individual", "Privatperson", "Particulier")}</option><option value="company">{t("Bedrijf", "Company", "Unternehmen", "Entreprise")}</option></Select></label>
      <label className="ag-row" style={{ display: "flex", gap: 8 }}>{t("Land", "Country", "Land", "Pays")}<Select className="ag-select" value={countryValue} disabled={!countries.length} onChange={e => assign(countries.map(f => f.key), e.target.value)}>
        <option value="">{t("Niet ingevuld", "Not answered", "Nicht beantwortet", "Non renseigné")}</option>{[...new Set([...previewCountries, ...(countryValue ? [countryValue] : [])])].map(code => <option key={code} value={code}>{countryName(code)} ({code})</option>)}</Select></label>
      <button type="button" className="ag-btn" disabled={pending} onClick={() => setAttempt(value => value + 1)}>{pending ? t("Bijwerken…", "Updating…", "Wird aktualisiert…", "Mise à jour…") : t("Voorbeeld vernieuwen", "Refresh preview", "Vorschau aktualisieren", "Actualiser l’aperçu")}</button>
    </div>
    {schema && (!entity.length || !countries.length) && <p className="ag-muted">{[
      !entity.length && t("Deze versie heeft geen keuzeveld voor particulier/bedrijf.", "This version has no individual/company choice field.", "Diese Version hat kein Auswahlfeld für Privatperson/Unternehmen.", "Cette version n’a pas de champ de choix particulier/entreprise."),
      !countries.length && t("Deze versie heeft geen landveld.", "This version has no country field.", "Diese Version hat kein Länderfeld.", "Cette version n’a pas de champ pays."),
    ].filter(Boolean).join(" ")}</p>}
    <details><summary className="ag-muted" style={{ cursor: "pointer" }}>{t("Testwaarden (JSON)", "Test values (JSON)", "Testwerte (JSON)", "Valeurs de test (JSON)")}</summary><div className="form-builder"><JsonSetting key={jsonRevision} name="JSON" value={values} onChange={setValues} /></div></details>
    {error !== undefined && <ApiState error={error} retry={() => setAttempt(value => value + 1)} />}{result && <div style={{ display: "grid", gap: 12, marginTop: 12 }}>{result.schema.fields.filter(f => result.visible_fields.includes(f.key)).map(f => <FormInput key={f.key} field={{ ...f, validation: undefined }} value={(values[f.key] ?? null) as Answer} locale={locale as Locale} fallback={result.schema.default_locale} required={result.missing_required.includes(f.key)} redacted={false}
      readOnly={["file", "image", "address"].includes(f.type) || !!f.access_rule?.write_roles && !f.access_rule.write_roles.includes(role)} onChange={value => { setJsonRevision(revision => revision + 1); setValues(current => ({ ...current, [f.key]: value })); }} onFile={() => {}} onAddressPending={() => {}} />)}{Object.entries(result.errors).map(([key, codes]) => <p key={key} className="fb-errors" style={{ listStyle: "none" }}>{key}: {codes.join(", ")}</p>)}</div>}
  </section>;
}
