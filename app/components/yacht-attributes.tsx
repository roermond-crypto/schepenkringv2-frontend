"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { mutation } from "../api-client";
import { labelFor, type Labels } from "../marketplace";
import { ApiState, useApi } from "./api-state";
import { FormInput, newRowKey, type Answer, type Field } from "./participant-kyc";
import { useUnsavedChanges } from "./unsaved-changes";
import { useSession } from "./session-workspace";
import { pretty, useYachtAction, YachtActionState, type Locale } from "./yacht-actions";
import { translate } from "../i18n";

type Attribute = { field_key: string; repeat_instance_key: string | null; value: Answer; unknown: boolean; redacted: boolean; source_type: string; label_i18n?: Labels; unit: string | null };
type Section = {key: string; label_i18n: Labels; repeatable: boolean; sort_order: number};
type Rule = boolean | {all: Rule[]} | {any: Rule[]} | {field: string; op: string; value: unknown};
type DossierField = Field & { sort_order: number; visible_rule?: Rule; required_rule?: Rule };
type DossierSchema = {schema_version_id: string | null; yacht_version: number; schema: {default_locale: string; sections: Section[]; fields: DossierField[]} | null;
  values: Attribute[]; legacy_values: Attribute[]};
type Change = {field_key: string; repeat_instance_key: string | null; value: Answer; unknown?: boolean; source_type: string };
type MigrationPreview = {yacht_version: number; items: {field_key: string; status: string}[]};
const cell = (field: string, row: string | null) => field + "|" + (row ?? "");

function displayValue(value: Answer): string {
  return value == null ? "—" : typeof value === "string" ? value : JSON.stringify(value);
}

function matches(rule: Rule, answer: (key: string) => Answer | undefined): boolean {
  if (typeof rule === "boolean") return rule;
  if ("all" in rule) return rule.all.every(child => matches(child, answer));
  if ("any" in rule) return rule.any.some(child => matches(child, answer));
  const left = answer(rule.field);
  const right = rule.value;
  const op = rule.op;
  const exists = left != null && left !== "" && (!Array.isArray(left) || !!left.length);
  if (rule.op === "exists") return exists === right;
  if (!exists) return false;
  const equal = (other: unknown) => left === other || (Array.isArray(left) && Array.isArray(other) &&
    left.length === other.length && left.every((value,index) => value === other[index]));
  if (rule.op === "eq" || rule.op === "ne") return equal(right) === (rule.op === "eq");
  if (rule.op === "in" || rule.op === "not_in") return Array.isArray(right) && right.some(equal) === (rule.op === "in");
  function compare<T extends string | number>(a: T, b: T) {
    if (op === "gt") return a > b;
    if (op === "gte") return a >= b;
    if (op === "lt") return a < b;
    return op === "lte" && a <= b;
  }
  return typeof left === "number" && typeof right === "number" ? compare(left,right) :
    typeof left === "string" && typeof right === "string" ? compare(left,right) : false;
}

export function DossierAttributes({path, locale, editable, onChanged}: {path: string; locale: Locale; editable: boolean; onChanged: () => void}) {
  const state = useApi<DossierSchema>(path + "/attributes");
  const data = state.result?.data;
  return <ApiState error={state.error} retry={state.reload}>{data && <AttributeEditor key={data.schema_version_id + ":" + data.yacht_version}
    data={data} locale={locale} editable={editable} path={path + "/attributes"} reload={state.reload} onChanged={onChanged} />}</ApiState>;
}

function AttributeEditor({data: initialData, locale, editable, path, reload, onChanged}: {
  data: DossierSchema; locale: Locale; editable: boolean; path: string; reload: () => void; onChanged: () => void;
}) {
  const nl = locale === "nl";
  const {activeRole, platformAdmin} = useSession();
  const role = platformAdmin ? "super_admin" : activeRole?.key ?? "";
  const action = useYachtAction();
  const [data,setData] = useState(initialData);
  const [autoSave,setAutoSave] = useState(true);
  const [changes, setChanges] = useState<Record<string, Change>>({});
  const [added, setAdded] = useState<Record<string, string[]>>({});
  const [migration, setMigration] = useState(false);
  const [approved, setApproved] = useState<string[]>([]);
  const [rowError, setRowError] = useState("");
  useUnsavedChanges(Object.keys(changes).length > 0, locale === "nl");
  const preview = useApi<MigrationPreview>(migration ? path + "/migration" : null);
  const current = useMemo(() => new Map(data.values.map(value => [cell(value.field_key,value.repeat_instance_key), value])), [data.values]);
  const schema = data.schema;
  const loadingMigration = !!preview.result;
  const refresh = () => { reload(); onChanged(); };
  const schemaFields = new Map(schema?.fields.map(field => [field.key,field]));
  const repeatable = new Set(schema?.sections.filter(section => section.repeatable).map(section => section.key));
  function answer(row: string | null, seen: Set<string>): (key: string) => Answer | undefined {
    return key => {
      const field = schemaFields.get(key);
      if (!field || seen.has(key)) return undefined;
      const context = repeatable.has(field.section_key) ? row : null;
      if (!visible(field, context, new Set([...seen,key]))) return undefined;
      const value = changes[cell(key,context)] ?? current.get(cell(key,context));
      return value?.unknown || (value && "redacted" in value && value.redacted) ? undefined : value?.value;
    };
  }
  const visible = (field: DossierField, row: string | null, seen = new Set([field.key])): boolean =>
    matches(field.visible_rule ?? true, answer(row,seen));
  const pending = Object.values(changes).filter(change => {
    const field = schemaFields.get(change.field_key);
    return field && visible(field,change.repeat_instance_key);
  });
  function edit(field: DossierField, row: string | null, value: Answer, unknown = false) {
    setChanges(previous => ({...previous, [cell(field.key,row)]: {field_key:field.key, repeat_instance_key:row, value, unknown,
      source_type: role === "broker" ? "broker_reported" : "owner_reported"}}));
  }
  /** Equipment rows (YS-316 "equipment_*") with values but no chosen item; held back until the item is set. */
  function rowsWithoutItem(): {rows: Set<string>; groups: string[]} {
    const rows = new Set<string>(), groups = new Set<string>();
    for (const section of schema?.sections ?? []) {
      if (!section.repeatable || !section.key.startsWith("equipment_")) continue;
      const item = schema?.fields.find(field => field.section_key === section.key && field.key.endsWith("_item"));
      if (!item) continue;
      for (const change of pending) {
        const row = change.repeat_instance_key;
        if (!row || schemaFields.get(change.field_key)?.section_key !== section.key) continue;
        const chosen = (changes[cell(item.key,row)] ?? current.get(cell(item.key,row)))?.value;
        if (chosen == null || chosen === "") { rows.add(row); groups.add(labelFor(section.label_i18n,locale,section.key)); }
      }
    }
    return {rows, groups: [...groups]};
  }
  async function save(manual = false) {
    const incomplete = rowsWithoutItem();
    const ready = pending.filter(change => !change.repeat_instance_key || !incomplete.rows.has(change.repeat_instance_key));
    setRowError(manual && incomplete.groups.length ? translate(locale, {nl: "Kies eerst een onderdeel in: ", en: "Choose an item first in: ", de: "Wählen Sie zuerst ein Teil in: "}) + incomplete.groups.join(", ") : "");
    if (!ready.length || !data.schema_version_id) return;
    await action.run(async () => {
      const {data: updated} = await mutation<DossierSchema>(path, "PATCH", {
        schema_version_id:data.schema_version_id, expected_version:data.yacht_version, values:ready,
      });
      setData(updated);
      setChanges(previous => Object.fromEntries(Object.entries(previous).filter(([,value]) => !ready.includes(value))));
      onChanged();
    });
  }
  const saveLatest = useEffectEvent(save);
  useEffect(() => {
    if (!editable || !autoSave || !Object.keys(changes).length || action.error || action.busy) return;
    const timer = window.setTimeout(() => void saveLatest(), 1200);
    return () => window.clearTimeout(timer);
  }, [editable,autoSave,changes,action.error,action.busy]);
  return <div>
    <h3>{nl ? "Jachtspecificaties" : "Yacht specifications"}</h3>
    {!schema ? <p>{nl ? "Er is nog geen dossierschema gepubliceerd." : "No dossier schema has been published."}</p> :
      <form onSubmit={event => {event.preventDefault();void save(true);}}><fieldset className="ns-spec-form" disabled={action.busy}>
        <legend>{nl ? "Specificaties per groep" : "Specifications by group"}</legend>
        {editable && <label className="ns-autosave"><input type="checkbox" checked={autoSave}
          onChange={event => setAutoSave(event.target.checked)} />{nl ? "Automatisch opslaan" : "Save automatically"}</label>}
        {schema.sections.slice().sort((a,b) => a.sort_order-b.sort_order).map(section => {
          const fields = schema.fields.filter(field => field.section_key === section.key && field.visible_rule !== false).sort((a,b) => a.sort_order-b.sort_order);
          if (!fields.length) return null;
          const title = labelFor(section.label_i18n,locale,section.key);
          const rows: (string | null)[] = section.repeatable
            ? [...new Set([...data.values.filter(value => fields.some(field => field.key === value.field_key)).map(value => value.repeat_instance_key).filter((row): row is string => !!row), ...(added[section.key] ?? [])])]
            : [null];
          return <fieldset className="ns-spec-section" key={section.key}><legend>{title}</legend>
            {!rows.length && <p>{nl ? "Geen regels toegevoegd." : "No rows added."}</p>}
            {rows.map((row,index) => <div className="ns-spec-row" key={row ?? ""}>
              {row && <h4>{title} · {index+1}</h4>}
              {fields.map(field => {
                if (!visible(field,row)) return null;
                const key = cell(field.key,row);
                const stored = current.get(key);
                const change = changes[key];
                const value = change ? change.value : stored?.value ?? null;
                const unknown = change ? change.unknown : stored?.unknown;
                const writable = editable && !stored?.redacted && !["image","file","readonly_text"].includes(field.type) &&
                  (!field.access_rule?.write_roles || field.access_rule.write_roles.includes(role));
                const title = labelFor(field.label_i18n,locale,field.key);
                // In an equipment row the item itself is required, while the group stays optional (YS-316 "<group>_item").
                const required = matches(field.required_rule ?? false, answer(row,new Set([field.key]))) || (!!row && section.key.startsWith("equipment_") && field.key.endsWith("_item"));
                return <div className="ns-spec-field" key={key}>
                  {writable ? <FormInput field={field} value={value} locale={locale} fallback={schema.default_locale} required={required} redacted={false}
                    readOnly={!!unknown} onChange={next => edit(field,row,next)} onFile={() => {}} onAddressPending={() => {}} /> :
                    <p>{title}: {stored?.redacted ? (nl ? "Afgeschermd" : "Protected") : unknown ? (nl ? "Onbekend" : "Unknown") : displayValue(value)}</p>}
                  {writable && field.required_rule === false && <label className="ns-spec-unknown"><input type="checkbox" aria-label={(nl ? "Onbekend" : "Unknown") + " · " + title} checked={!!unknown}
                    onChange={event => edit(field,row,event.target.checked ? null : stored?.value ?? null,event.target.checked)} />
                    {nl ? "Onbekend" : "Unknown"}</label>}
                  {stored && !stored.redacted && <small>{nl ? "Bron" : "Source"}: {pretty(stored.source_type)}{stored.unit ? " · " + stored.unit : ""}</small>}
                </div>;
              })}
              {editable && row && fields.every(field => !current.has(cell(field.key,row))) && <button type="button" onClick={() => {
                setAdded(previous => ({...previous, [section.key]:(previous[section.key] ?? []).filter(key => key !== row)}));
                setChanges(previous => Object.fromEntries(Object.entries(previous).filter(([,change]) => change.repeat_instance_key !== row)));
              }}>{nl ? "Lege regel verwijderen" : "Remove unsaved row"}</button>}
            </div>)}
            {section.repeatable && editable && <button type="button" onClick={() => {
              const key = newRowKey();
              setAdded(previous => ({...previous,[section.key]:[...(previous[section.key] ?? []),key]}));
            }}>{nl ? "Regel toevoegen" : "Add row"} · {title}</button>}
          </fieldset>;
        })}
        {rowError && <p role="alert">{rowError}</p>}
        {editable && <button disabled={!pending.length}>{nl ? "Specificaties opslaan" : "Save specifications"}</button>}
      </fieldset></form>}
    {data.legacy_values.length > 0 && <>
      <h4>{nl ? "Waarden uit eerdere schema’s" : "Values from earlier schemas"}</h4>
      <ul>{data.legacy_values.map(value => <li key={cell(value.field_key,value.repeat_instance_key)}>
        {labelFor(value.label_i18n,locale,value.field_key)}: {value.redacted ? (nl ? "Afgeschermd" : "Protected") : displayValue(value.value)}
      </li>)}</ul>
      {editable && data.schema_version_id && <button type="button" aria-expanded={migration} onClick={() => setMigration(!migration)}>{nl ? "Migratie bekijken" : "Preview migration"}</button>}
      {migration && <ApiState error={preview.error} retry={preview.reload}>{loadingMigration && <form onSubmit={event => {
        event.preventDefault();
        void action.run(async () => {
          await mutation(path + "/migrate", "POST", {schema_version_id:data.schema_version_id, expected_version:data.yacht_version, field_keys:approved});
          refresh();
        });
      }}><fieldset className="workspace-form" disabled={action.busy}>
        <legend>{nl ? "Bevestig compatibele velden" : "Approve compatible fields"}</legend>
        {Array.from(new Set(preview.result!.data.items.map(item => item.field_key))).filter(key =>
          preview.result!.data.items.filter(item => item.field_key === key).every(item => item.status === "compatible")).map(key =>
          <label key={key} className="workspace-checkbox"><input type="checkbox" checked={approved.includes(key)}
            onChange={event => setApproved(previous => event.target.checked ? [...previous,key] : previous.filter(item => item !== key))} />{key}</label>)}
        <button disabled={!approved.length || !!Object.keys(changes).length}>{nl ? "Geselecteerde waarden migreren" : "Migrate selected values"}</button>
      </fieldset></form>}</ApiState>}
    </>}
    <YachtActionState action={action} locale={locale} reload={refresh} />
  </div>;
}
