"use client";

import { useState } from "react";
import { mutation } from "../api-client";
import { ApiState } from "./api-state";
import "../forms.css";
import { FormInput, type Answer } from "./participant-kyc";
import type { Locale } from "../i18n";

type Labels = Record<string, string>;
type Rule = boolean | { field: string; op: string; value: unknown } | { all: Rule[] } | { any: Rule[] };
type Section = { key: string; label_i18n: Labels; repeatable?: boolean; sort_order?: number; help_i18n?: Labels };
type BuilderField = { key: string; section_key: string; type: string; label_i18n: Labels; help_i18n?: Labels; classification: string; sort_order?: number;
  required_rule?: Rule; visible_rule?: Rule; options?: { key: string; label_i18n: Labels }[]; validation?: Record<string, unknown>;
  access_rule?: { read_roles?: string[]; write_roles?: string[] }; research?: { mode: string; purposes: string[]; domains?: string[]; query_terms?: string } };
export type FormSchema = { default_locale: string; sections: Section[]; fields: BuilderField[] };
const types = ["short_text", "long_text", "email", "phone", "number", "integer", "money", "date", "boolean", "single_select", "multi_select", "country", "address", "file", "image", "consent", "readonly_text"];
const locales = ["nl", "en", "de"];
const researchTypes = ["short_text", "long_text", "country", "email", "phone", "integer", "number", "date", "single_select"];
function researchDenied(field: BuilderField, schema: FormSchema) {
  return field.classification === "sensitive" || !researchTypes.includes(field.type) || !!schema.sections.find(s => s.key === field.section_key)?.repeatable || /(^|_)(bsn|iban|dob|birth|birthdate|passport|id|biometric|health|politic|religion|crime)(_|$)/i.test(field.key);
}

function Translation({ name, value, onChange }: { name: string; value?: Labels; onChange: (value: Labels) => void }) {
  return <fieldset className="builder-translations"><legend>{name}</legend>{locales.map(locale => <label key={locale}>{name} ({locale.toUpperCase()})<input value={value?.[locale] ?? ""} maxLength={3000} onChange={e => {
    const next = { ...value }; if (e.target.value) next[locale] = e.target.value; else delete next[locale]; onChange(next);
  }} /></label>)}</fieldset>;
}

function JsonSetting<T>({ name, value, onChange }: { name: string; value: T; onChange: (value: T) => void }) {
  const [text, setText] = useState(JSON.stringify(value, null, 2));
  const [invalid, setInvalid] = useState(false);
  return <label>{name}<textarea value={text} aria-invalid={invalid} onChange={e => {
    setText(e.target.value);
    try { onChange(JSON.parse(e.target.value)); setInvalid(false); e.target.setCustomValidity(""); } catch { setInvalid(true); e.target.setCustomValidity("Enter valid JSON before saving."); }
  }} />{invalid && <span role="alert">Enter valid JSON before saving.</span>}
    </label>;
}

export function FormBuilder({ schema, onChange }: { schema: FormSchema; onChange: (schema: FormSchema) => void }) {
  const [tab, setTab] = useState("Fields");
  const update = (index: number, patch: Partial<BuilderField>) => onChange({ ...schema, fields: schema.fields.map((field, i) => i === index ? { ...field, ...patch, ...(patch.classification === "sensitive" ? { research: undefined } : {}) } : field) });
  const move = (group: "fields" | "sections", index: number, offset: number) => {
    const rows = [...schema[group]]; [rows[index], rows[index + offset]] = [rows[index + offset], rows[index]];
    onChange({ ...schema, [group]: rows.map((row, sort_order) => ({ ...row, sort_order })) });
  };
  return <div className="form-builder">
    <header className="builder-heading"><div><span className="builder-eyebrow">FORM DESIGN</span><h3>Build a better form</h3><p>Organize your sections, refine each field and make every question clear.</p></div><div className="builder-counts"><span>{schema.sections.length} {schema.sections.length === 1 ? "section" : "sections"}</span><span>{schema.fields.length} {schema.fields.length === 1 ? "field" : "fields"}</span></div></header>
    <div className="builder-toolbar"><div className="workspace-actions builder-views" aria-label="Builder views">{["Fields", "Groups", "Translations", "AI policy"].map(name => <button type="button" key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name === "Groups" ? "Sections" : name}</button>)}</div>
    <label className="builder-language">Default language<select value={schema.default_locale} onChange={e => onChange({ ...schema, default_locale: e.target.value })}>{locales.map(locale => <option key={locale}>{locale}</option>)}</select></label></div>
    <p className="builder-hint">Changes are saved as a new draft. Published versions stay unchanged.</p>
    {tab === "Groups" && <>{schema.sections.map((section, index) => <fieldset className="builder-card" key={index}><legend>Section {index + 1}</legend>
      <label>Group key<input required pattern="[a-z][a-z0-9_]*" value={section.key} onChange={e => onChange({ ...schema, sections: schema.sections.map((s, i) => i === index ? { ...s, key: e.target.value } : s), fields: schema.fields.map(f => f.section_key === section.key ? { ...f, section_key: e.target.value } : f) })} /></label>
      <Translation name="Group label" value={section.label_i18n} onChange={label_i18n => onChange({ ...schema, sections: schema.sections.map((s, i) => i === index ? { ...s, label_i18n } : s) })} />
      <label><input type="checkbox" checked={!!section.repeatable} onChange={e => onChange({ ...schema, sections: schema.sections.map((s, i) => i === index ? { ...s, repeatable: e.target.checked } : s) })} />Repeatable group</label>
      <div className="workspace-actions"><button type="button" disabled={!index} onClick={() => move("sections", index, -1)}>Move group up</button><button type="button" disabled={index === schema.sections.length - 1} onClick={() => move("sections", index, 1)}>Move group down</button><button type="button" disabled={schema.sections.length === 1 || schema.fields.some(f => f.section_key === section.key)} onClick={() => onChange({ ...schema, sections: schema.sections.filter((_, i) => i !== index) })}>Remove empty group</button></div>
    </fieldset>)}<button type="button" onClick={() => onChange({ ...schema, sections: [...schema.sections, { key: "group_" + crypto.randomUUID().slice(0, 8), label_i18n: { nl: "Nieuwe groep", en: "New group" }, sort_order: schema.sections.length }] })}>Add group</button></>}
    {tab !== "Groups" && schema.fields.map((field, index) => <fieldset className="builder-card" key={index}><legend>{field.label_i18n.en || field.key}</legend>
      {tab === "Fields" && <>
        <label>Field key<input required pattern="[a-z][a-z0-9_]*" value={field.key} onChange={e => update(index, { key: e.target.value })} /></label>
        <label>Group<select value={field.section_key} onChange={e => update(index, { section_key: e.target.value })}>{schema.sections.map(s => <option key={s.key} value={s.key}>{s.label_i18n.en || s.key}</option>)}</select></label>
        <label>Field type<select value={field.type} onChange={e => update(index, { type: e.target.value, options: ["single_select", "multi_select"].includes(e.target.value) ? field.options?.length ? field.options : [{ key: "option_one", label_i18n: { nl: "Optie", en: "Option" } }] : [] })}>{types.map(type => <option key={type}>{type}</option>)}</select></label>
        <label>Classification<select value={field.classification} onChange={e => { const next = { ...field, classification: e.target.value }; if (e.target.value === "sensitive") delete next.research; update(index, next); }}>{["public", "personal", "sensitive"].map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Label ({schema.default_locale})<input required value={field.label_i18n[schema.default_locale] ?? ""} onChange={e => update(index, { label_i18n: { ...field.label_i18n, [schema.default_locale]: e.target.value } })} /></label>
        <label><input type="checkbox" checked={field.required_rule !== false && field.required_rule !== undefined} onChange={e => update(index, { required_rule: e.target.checked ? field.visible_rule ?? true : false })} />Required when visible</label>
        <Condition field={field} fields={schema.fields} onChange={rule => update(index, { visible_rule: rule, ...(field.required_rule ? { required_rule: rule } : {}) })} />
        {["single_select", "multi_select"].includes(field.type) && <>{field.options?.map((option, i) => <fieldset key={i}><legend>Option {i + 1}</legend><label>Option key<input required pattern="[a-z][a-z0-9_]*" value={option.key} onChange={e => update(index, { options: field.options!.map((o, n) => n === i ? { ...o, key: e.target.value } : o) })} /></label><Translation name="Option label" value={option.label_i18n} onChange={label_i18n => update(index, { options: field.options!.map((o, n) => n === i ? { ...o, label_i18n } : o) })} /><button type="button" onClick={() => update(index, { options: field.options!.filter((_, n) => n !== i) })}>Remove option</button></fieldset>)}<button type="button" onClick={() => update(index, { options: [...field.options ?? [], { key: "option_" + crypto.randomUUID().slice(0, 8), label_i18n: {} }] })}>Add option</button></>}
        <details><summary>Validation and role visibility</summary><JsonSetting key={field.key + "validation"} name="Validation rules" value={field.validation ?? {}} onChange={validation => update(index, { validation })} /><JsonSetting name="Role access rules" value={field.access_rule ?? {}} onChange={access_rule => update(index, { access_rule })} /></details>
        <div className="workspace-actions"><button type="button" disabled={!index} onClick={() => move("fields", index, -1)}>Move field up</button><button type="button" disabled={index === schema.fields.length - 1} onClick={() => move("fields", index, 1)}>Move field down</button><button type="button" disabled={schema.fields.length === 1} onClick={() => onChange({ ...schema, fields: schema.fields.filter((_, i) => i !== index) })}>Remove field</button></div>
      </>}
      {tab === "Translations" && <><Translation name="Field label" value={field.label_i18n} onChange={label_i18n => update(index, { label_i18n })} /><Translation name="Field help" value={field.help_i18n} onChange={help_i18n => update(index, { help_i18n })} />{locales.filter(l => !field.label_i18n[l]).map(l => <p key={l}>Missing {l.toUpperCase()} translation; default language will be used.</p>)}</>}
      {tab === "AI policy" && <><p>Sensitive enrichment is denied. Public name queries and private identity matching stay separate. Suggestions always require human review.</p><label>Research mode<select disabled={researchDenied(field, schema)} value={field.research?.mode ?? "disabled"} onChange={e => {
        const next = { ...field }; if (e.target.value === "disabled") next.research = undefined; else next.research = { mode: e.target.value, purposes: ["kyc_due_diligence"], domains: [], query_terms: "" }; update(index, next);
      }}><option value="disabled">Disabled</option><option value="public_name">Public name</option><option value="private_match">Private matching only</option><option value="suggest">Cited suggestions</option></select></label>{field.research && <>
        <label>Allowed purpose<select value={field.research.purposes[0]} onChange={e => update(index, { research: { ...field.research!, purposes: [e.target.value] } })}><option value="kyc_due_diligence">KYC due diligence</option><option value="crm_enrichment">CRM enrichment</option></select></label>
        {field.research.mode === "suggest" && <><label>Approved source domains (comma separated)<input required value={field.research.domains?.join(", ") ?? ""} onChange={e => update(index, { research: { ...field.research!, domains: e.target.value.split(",").map(s => s.trim()).filter(Boolean) } })} /></label><label>Fixed public query terms<input required pattern="[a-zA-Z ]+" maxLength={80} value={field.research.query_terms ?? ""} onChange={e => update(index, { research: { ...field.research!, query_terms: e.target.value } })} /></label></>}
      </>}</>}
    </fieldset>)}
    {tab === "Fields" && <button type="button" onClick={() => onChange({ ...schema, fields: [...schema.fields, { key: "field_" + crypto.randomUUID().slice(0, 8), section_key: schema.sections[0].key, type: "short_text", classification: "personal", label_i18n: { nl: "Nieuw veld", en: "New field" }, sort_order: schema.fields.length }] })}>Add field</button>}
    <input type="hidden" name="schema" value={JSON.stringify(schema)} />
  </div>;
}

function Condition({ field, fields, onChange }: { field: BuilderField; fields: BuilderField[]; onChange: (rule: Rule) => void }) {
  const rule = field.visible_rule ?? true;
  const simple = typeof rule === "object" && "field" in rule ? rule : undefined;
  const reference = fields.find(f => f.key === simple?.field);
  return <fieldset className="builder-condition"><legend>Visibility condition</legend><label>Show field<select value={simple ? simple.field : typeof rule === "boolean" ? String(rule) : "advanced"} onChange={e => onChange(e.target.value === "true" ? true : e.target.value === "false" ? false : { field: e.target.value, op: "eq", value: fields.find(f => f.key === e.target.value)?.options?.[0]?.key ?? "" })}><option value="true">Always</option><option value="false">Hidden</option>{!simple && typeof rule === "object" && <option value="advanced">Advanced condition</option>}{fields.filter(f => f.key !== field.key).map(f => <option key={f.key} value={f.key}>When {f.key}</option>)}</select></label>
    {simple && <><label>Operator<select value={simple.op} onChange={e => onChange({ ...simple, op: e.target.value, value: e.target.value === "exists" ? true : "" })}>{["eq", "ne", "in", "not_in", "gt", "gte", "lt", "lte", "exists"].map(op => <option key={op}>{op}</option>)}</select></label><label>Condition value<input value={typeof simple.value === "object" ? JSON.stringify(simple.value) : String(simple.value)} onChange={e => {
      let value: unknown = e.target.value;
      if (["in", "not_in"].includes(simple.op)) { try { value = JSON.parse(e.target.value); } catch { return; } }
      else if (simple.op === "exists" || ["boolean", "consent"].includes(reference?.type ?? "")) value = e.target.value === "true";
      else if (["number", "integer"].includes(reference?.type ?? "")) value = Number(e.target.value);
      onChange({ ...simple, value });
    }} /></label><p>Use stable option keys. Membership operators use a JSON array.</p></>}
    <details><summary>Advanced all / any rule</summary><JsonSetting key={JSON.stringify(rule)} name="Visibility rule JSON" value={rule} onChange={onChange} /></details>
  </fieldset>;
}

type Preview = { visible_fields: string[]; missing_required: string[]; schema: FormSchema; errors: Record<string, string[]> };
export function FormPreview({ formId, versionId }: { formId: string; versionId: string }) {
  const [role, setRole] = useState("buyer"); const [locale, setLocale] = useState("nl");
  const [values, setValues] = useState<Record<string, unknown>>({}); const [result, setResult] = useState<Preview>();
  const [error, setError] = useState<unknown>(); const [pending, setPending] = useState(false);
  async function preview() { setPending(true); setError(undefined); setResult(undefined); try { setResult((await mutation<Preview>("/forms/" + formId + "/preview", "POST", { version_id: versionId, role_key: role, locale, values })).data); } catch (e) { setError(e); } finally { setPending(false); } }
  return <section aria-label="Role preview"><h3>Preview saved version</h3><p>Preview grants no permissions and does not save answers. Save a draft to preview your changes.</p>
    <label>Preview role<select value={role} onChange={e => { setRole(e.target.value); setResult(undefined); }}>{["buyer", "seller", "harbour", "broker"].map(r => <option key={r}>{r}</option>)}</select></label>
    <label>Preview language<select value={locale} onChange={e => { setLocale(e.target.value); setResult(undefined); }}>{locales.map(l => <option key={l}>{l}</option>)}</select></label>
    <JsonSetting name="Preview values (country, entity_type and other field keys)" value={values} onChange={setValues} />
    <button type="button" disabled={pending} onClick={() => void preview()}>Render preview</button>
    {error !== undefined && <ApiState error={error} />}{result && <div>{result.schema.fields.filter(f => result.visible_fields.includes(f.key)).map(f => <FormInput key={f.key} field={{ ...f, validation: undefined }} value={(values[f.key] ?? null) as Answer} locale={locale as Locale} fallback={result.schema.default_locale} required={result.missing_required.includes(f.key)} redacted={false}
      readOnly={["file", "image", "address"].includes(f.type) || !!f.access_rule?.write_roles && !f.access_rule.write_roles.includes(role)} onChange={value => setValues(current => ({ ...current, [f.key]: value }))} onFile={() => {}} onAddressPending={() => {}} />)}{Object.entries(result.errors).map(([key, codes]) => <p key={key}>{key}: {codes.join(", ")}</p>)}</div>}
  </section>;
}
