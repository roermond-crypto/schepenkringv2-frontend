"use client";

import { Select } from "./ui-select";
import { useId, useState } from "react";
import type { Definition, Revision } from "../workflows";
import { ApiState, useApi } from "./api-state";

const leaf = { fact: "email_verified", op: "eq", value: true };
export function ConditionEditor({ value, update, depth = 0 }: { value: unknown; update: (value: unknown) => void; depth?: number }) {
  const factsId = useId();
  const rule = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const group = Array.isArray(rule.all) ? "all" : Array.isArray(rule.any) ? "any" : "";
  const mode = typeof value === "boolean" ? String(value) : group || "rule";
  const fact = String(rule.fact ?? "email_verified"), op = String(rule.op ?? "eq");
  const boolean = op === "exists" || ["email_verified", "timer.elapsed"].includes(fact);
  const numeric = fact === "timer.elapsed_minutes";
  function convert(text: string) { return boolean ? text === "true" : numeric ? Number(text) : text; }
  return <fieldset className="flow-condition"><legend>Condition</legend><label>Match<Select value={mode} onChange={e => update(e.target.value === "true" ? true : e.target.value === "false" ? false : e.target.value === "rule" ? {...leaf} : {[e.target.value]: [{...leaf}]})}>
    <option value="true">Always</option><option value="false">Never</option><option value="rule">Fact comparison</option>{depth < 4 && <><option value="all">All conditions</option><option value="any">Any condition</option></>}</Select></label>
    {group ? <>{(rule[group] as unknown[]).map((child, i, children) => <div key={i}><ConditionEditor value={child} depth={depth + 1} update={next => update({[group]: children.map((c, j) => i === j ? next : c)})} /><button type="button" disabled={children.length <= 1} onClick={() => update({[group]: children.filter((_, j) => i !== j)})}>Remove condition</button></div>)}<button type="button" disabled={(rule[group] as unknown[]).length >= 20} onClick={() => update({[group]: [...rule[group] as unknown[], {...leaf}]})}>Add condition</button></> : mode === "rule" && <>
      <label>Fact<input value={fact} list={factsId} onChange={e => update({fact: e.target.value, op: "eq", value: ["email_verified", "timer.elapsed"].includes(e.target.value) ? true : e.target.value === "timer.elapsed_minutes" ? 60 : "approved"})} /></label>
      <datalist id={factsId}>{["email_verified", "timer.elapsed", "timer.elapsed_minutes", "kyc.buyer.status", "kyc.seller.status"].map(f => <option key={f}>{f}</option>)}</datalist>
      <small>Use kyc.role_key.status or form.form_key.status for a specific role or form.</small>
      <label>Operator<Select value={op} onChange={e => {const next = e.target.value; update({...rule, op: next, value: next === "exists" ? true : ["in", "not_in"].includes(next) ? [boolean ? true : numeric ? 60 : "approved"] : boolean ? true : numeric ? 60 : "approved"});}}>{["eq", "ne", "in", "not_in", ...(numeric ? ["gt", "gte", "lt", "lte"] : []), "exists"].map(o => <option key={o}>{o}</option>)}</Select></label>
      {boolean && !["in", "not_in"].includes(op) ? <label>Value<Select value={String(rule.value)} onChange={e => update({...rule, value: e.target.value === "true"})}><option>true</option><option>false</option></Select></label> : <label>{["in", "not_in"].includes(op) ? "Values (comma separated)" : "Value"}<input type={numeric && !["in", "not_in"].includes(op) ? "number" : "text"} value={Array.isArray(rule.value) ? rule.value.join(", ") : String(rule.value ?? "")} onChange={e => update({...rule, value: ["in", "not_in"].includes(op) ? e.target.value.split(",").map(v => convert(v.trim())) : convert(e.target.value)})} /></label>}
    </>}
  </fieldset>;
}

type Action = {key: string; type: string; mode: string; sort_order?: number; config?: Record<string, unknown>};
export function ActionEditor({ value, update, forms, emails }: {value: unknown[]; update: (actions: unknown[]) => void; forms: Definition[]; emails: Definition[]}) {
  const actions = value as Action[];
  const edit = (i: number, patch: Partial<Action>) => update(actions.map((a, j) => i === j ? {...a, ...patch} : a));
  return <fieldset><legend>Linked actions</legend>{actions.map((a, i) => {
    const config = a.config ?? {};
    const field = (key: string, label: string, numeric = false, optional = false) => <label key={key}>{label}<input type={numeric ? "number" : "text"} min={numeric ? 1 : undefined} required={!optional} value={String(config[key] ?? "")} onChange={e => { const next = {...config}; if (!e.target.value && optional) delete next[key]; else next[key] = numeric ? Number(e.target.value) : e.target.value; edit(i, {config: next}); }} /></label>;
    return <fieldset key={i}><legend>Action {i + 1}</legend><label>Action key<input value={a.key} onChange={e => edit(i, {key: e.target.value})} /></label><label>Action type<Select value={a.type} onChange={e => edit(i, {type: e.target.value, config: {}})}>{["notify", "send_email", "require_form", "assign", "task", "readiness"].map(t => <option key={t}>{t}</option>)}{["contract", "payment"].map(t => <option key={t} disabled>{t} · not available yet</option>)}</Select></label><label>When<Select value={a.mode} onChange={e => edit(i, {mode: e.target.value})}><option value="on_enter">On entering step</option><option value="on_complete">On completing step</option></Select></label><label>Execution order<input type="number" min={0} max={10000} value={a.sort_order ?? i} onChange={e => edit(i, {sort_order: Number(e.target.value)})} /></label>
      {a.type === "assign" && field("user_id", "Reviewer user ID", true)}
      {a.type === "task" && <>{field("location_id", "Location ID")}{field("assignee_id", "Assignee user ID (optional)", true, true)}{field("type", "Task type")}<label>Priority<Select value={String(config.priority ?? "normal")} onChange={e => edit(i, {config: {...config, priority: e.target.value}})}>{["low", "normal", "high", "urgent"].map(p => <option key={p}>{p}</option>)}</Select></label>{field("due_in_minutes", "Due in minutes (optional)", true, true)}{field("note", "Task note (optional)", false, true)}</>}
      {a.type === "notify" && field("notification_key", "Registered notification key")}
      {["send_email", "require_form"].includes(a.type) && <label>Published revision<Select value={String(config[a.type === "send_email" ? "email_template_version_id" : "form_version_id"] ?? "")} onChange={e => edit(i, {config: {...config, [a.type === "send_email" ? "email_template_version_id" : "form_version_id"]: e.target.value}})}><option value="">Select revision</option>{(a.type === "send_email" ? emails : forms).filter(d => d.active_version_id).map(d => <option key={d.id} value={d.active_version_id!}>{d.name} · {d.active_version_id}</option>)}</Select></label>}
      {["assign", "task"].includes(a.type) && <small>The backend checks the configured user, location, permissions and adapter before publication.</small>}
      <button type="button" onClick={() => update(actions.filter((_, j) => i !== j))}>Remove action</button></fieldset>;
  })}<button type="button" disabled={actions.length >= 20} onClick={() => update([...actions, {key: "action_" + crypto.randomUUID().slice(0, 8), type: "notify", config: {}, mode: "on_enter", sort_order: actions.length}])}>Add linked action</button></fieldset>;
}

function flatten(value: unknown, prefix = ""): Record<string, unknown> {
  if (value === null || typeof value !== "object") return {[prefix]: value};
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(item) && ["steps", "actions", "edges"].includes(key)) {
      Object.assign(result, flatten(Object.fromEntries(item.map(entry => [entry.key ?? `${entry.from} → ${entry.to} (${entry.priority})`, entry])), path));
    } else if (item && typeof item === "object" && Object.keys(item).length) Object.assign(result, flatten(item, path));
    else result[path] = item;
  }
  return result;
}
export function RevisionComparison({ revisions, path, email }: {revisions: Revision[]; path: string; email: boolean}) {
  const [from, setFrom] = useState(revisions[1]?.id ?? revisions[0]?.id ?? "");
  const [to, setTo] = useState(revisions[0]?.id ?? "");
  const [page, setPage] = useState(1);
  const different = !!from && !!to && from !== to;
  const comparison = useApi<{changes: {path: string; before: unknown; after: unknown; kind: string}[]; pagination: {last_page: number}}>(!email && different ? `${path}/compare?from_version_id=${encodeURIComponent(from)}&to_version_id=${encodeURIComponent(to)}&page=${page}&per_page=25` : null);
  const first = useApi<Revision>(email && different ? `${path}/versions/${encodeURIComponent(from)}` : null);
  const second = useApi<Revision>(email && different ? `${path}/versions/${encodeURIComponent(to)}` : null);
  const before = first.result?.data, after = second.result?.data;
  const a = flatten(before?.schema), b = flatten(after?.schema);
  const paths = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(p => JSON.stringify(a[p]) !== JSON.stringify(b[p]));
  const changes = email ? paths.map(path => ({path, before: a[path], after: b[path]})) : comparison.result?.data.changes ?? [];
  const loaded = email ? !!before?.schema && !!after?.schema : !!comparison.result;
  return <section aria-label="Revision comparison"><div className="flow-fields">{([ ["Compare from", from, setFrom], ["Compare to", to, setTo] ] as const).map(([label, value, change]) => <label key={label}>{label}<Select value={value} onChange={e => {change(e.target.value); setPage(1);}}>{revisions.map(r => <option key={r.id} value={r.id}>v{r.version_no} · {r.status}</option>)}</Select></label>)}</div>{!different ? <p>Select two different revisions to compare.</p> : <ApiState error={comparison.error ?? first.error ?? second.error} retry={() => {comparison.reload(); first.reload(); second.reload();}}>{loaded && <>{changes.length === 0 ? <p>No schema changes between these revisions.</p> : <div className="workspace-table"><table><thead><tr><th>Changed field</th><th>Before</th><th>After</th></tr></thead><tbody>{changes.map(change => <tr key={change.path}><th>{change.path}</th><td>{JSON.stringify(change.before) ?? "—"}</td><td>{JSON.stringify(change.after) ?? "—"}</td></tr>)}</tbody></table></div>}{!email && comparison.result && <div className="workspace-actions"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous changes</button><span>Page {page} / {comparison.result.data.pagination.last_page}</span><button disabled={page >= comparison.result.data.pagination.last_page} onClick={() => setPage(page + 1)}>Next changes</button></div>}</>}</ApiState>}</section>;
}
