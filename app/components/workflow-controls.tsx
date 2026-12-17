"use client";

import { Select } from "./ui-select";
import { useId, useState } from "react";
import type { Definition, Revision } from "../workflows";
import { ApiState, useApi } from "./api-state";
import { useLocale } from "./locale-context";
import { translate, type Translation } from "../i18n";
import { taskTypes } from "./task-pages";
import { LookupSelect } from "./lookup-select";

const leaf = { fact: "email_verified", op: "eq", value: true };
export function ConditionEditor({ value, update, depth = 0 }: { value: unknown; update: (value: unknown) => void; depth?: number }) {
  const factsId = useId();
  const locale = useLocale();
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const rule = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const group = Array.isArray(rule.all) ? "all" : Array.isArray(rule.any) ? "any" : "";
  const mode = typeof value === "boolean" ? String(value) : group || "rule";
  const fact = String(rule.fact ?? "email_verified"), op = String(rule.op ?? "eq");
  const boolean = op === "exists" || ["email_verified", "timer.elapsed"].includes(fact);
  const numeric = fact === "timer.elapsed_minutes";
  function convert(text: string) { return boolean ? text === "true" : numeric ? Number(text) : text; }
  return <fieldset className="flow-condition"><legend>{t("Voorwaarde", "Condition", "Bedingung", "Condition")}</legend><label>{t("Wanneer", "Match", "Wann", "Quand")}<Select value={mode} onChange={e => update(e.target.value === "true" ? true : e.target.value === "false" ? false : e.target.value === "rule" ? {...leaf} : {[e.target.value]: [{...leaf}]})}>
    <option value="true">{t("Altijd", "Always", "Immer", "Toujours")}</option><option value="false">{t("Nooit", "Never", "Nie", "Jamais")}</option><option value="rule">{t("Als een gegeven klopt", "Fact comparison", "Wenn ein Wert zutrifft", "Si une donnée correspond")}</option>{depth < 4 && <><option value="all">{t("Alle voorwaarden", "All conditions", "Alle Bedingungen", "Toutes les conditions")}</option><option value="any">{t("Een van de voorwaarden", "Any condition", "Eine der Bedingungen", "Une des conditions")}</option></>}</Select></label>
    {group ? <>{(rule[group] as unknown[]).map((child, i, children) => <div key={i}><ConditionEditor value={child} depth={depth + 1} update={next => update({[group]: children.map((c, j) => i === j ? next : c)})} /><button type="button" disabled={children.length <= 1} onClick={() => update({[group]: children.filter((_, j) => i !== j)})}>{t("Voorwaarde verwijderen", "Remove condition", "Bedingung entfernen", "Supprimer la condition")}</button></div>)}<button type="button" disabled={(rule[group] as unknown[]).length >= 20} onClick={() => update({[group]: [...rule[group] as unknown[], {...leaf}]})}>{t("Voorwaarde toevoegen", "Add condition", "Bedingung hinzufügen", "Ajouter une condition")}</button></> : mode === "rule" && <>
      <label>{t("Gegeven", "Fact", "Wert", "Donnée")}<input value={fact} list={factsId} onChange={e => update({fact: e.target.value, op: "eq", value: ["email_verified", "timer.elapsed"].includes(e.target.value) ? true : e.target.value === "timer.elapsed_minutes" ? 60 : "approved"})} /></label>
      <datalist id={factsId}>{["email_verified", "timer.elapsed", "timer.elapsed_minutes", "kyc.buyer.status", "kyc.seller.status"].map(f => <option key={f}>{f}</option>)}</datalist>
      <small>{t("Gebruik kyc.<rol>.status of form.<formulier>.status voor een specifieke rol of een specifiek formulier.", "Use kyc.role_key.status or form.form_key.status for a specific role or form.", "Verwenden Sie kyc.<rolle>.status oder form.<formular>.status für eine bestimmte Rolle oder ein Formular.", "Utilisez kyc.<rôle>.status ou form.<formulaire>.status pour un rôle ou un formulaire précis.")}</small>
      <label>{t("Vergelijking", "Operator", "Vergleich", "Opérateur")}<Select value={op} onChange={e => {const next = e.target.value; update({...rule, op: next, value: next === "exists" ? true : ["in", "not_in"].includes(next) ? [boolean ? true : numeric ? 60 : "approved"] : boolean ? true : numeric ? 60 : "approved"});}}>{["eq", "ne", "in", "not_in", ...(numeric ? ["gt", "gte", "lt", "lte"] : []), "exists"].map(o => <option key={o}>{o}</option>)}</Select></label>
      {boolean && !["in", "not_in"].includes(op) ? <label>{t("Waarde", "Value", "Wert", "Valeur")}<Select value={String(rule.value)} onChange={e => update({...rule, value: e.target.value === "true"})}><option>true</option><option>false</option></Select></label> : <label>{["in", "not_in"].includes(op) ? t("Waarden (komma-gescheiden)", "Values (comma separated)", "Werte (kommagetrennt)", "Valeurs (séparées par des virgules)") : t("Waarde", "Value", "Wert", "Valeur")}<input type={numeric && !["in", "not_in"].includes(op) ? "number" : "text"} value={Array.isArray(rule.value) ? rule.value.join(", ") : String(rule.value ?? "")} onChange={e => update({...rule, value: ["in", "not_in"].includes(op) ? e.target.value.split(",").map(v => convert(v.trim())) : convert(e.target.value)})} /></label>}
    </>}
  </fieldset>;
}

type Action = {key: string; type: string; mode: string; sort_order?: number; config?: Record<string, unknown>};
type Named = { id: string | number; name: string };
type Person = Named & { email?: string };
const actionTypes: Record<string, Translation> = {
  notify: { nl: "Melding in het portaal", en: "In-portal notification", de: "Benachrichtigung im Portal", fr: "Notification dans le portail" },
  send_email: { nl: "E-mail versturen", en: "Send e-mail", de: "E-Mail senden", fr: "Envoyer un e-mail" },
  require_form: { nl: "Formulier vereisen", en: "Require form", de: "Formular verlangen", fr: "Exiger un formulaire" },
  assign: { nl: "Beoordelaar toewijzen", en: "Assign reviewer", de: "Prüfer zuweisen", fr: "Assigner un examinateur" },
  task: { nl: "Taak voor het team aanmaken", en: "Create team task", de: "Teamaufgabe erstellen", fr: "Créer une tâche d’équipe" },
  readiness: { nl: "Gereedheid vastleggen", en: "Record readiness", de: "Bereitschaft festhalten", fr: "Enregistrer la disponibilité" },
};
const priorityNames: Record<string, Translation> = {
  low: { nl: "Laag", en: "Low", de: "Niedrig", fr: "Basse" }, normal: { nl: "Normaal", en: "Normal", de: "Normal", fr: "Normale" },
  high: { nl: "Hoog", en: "High", de: "Hoch", fr: "Haute" }, urgent: { nl: "Urgent", en: "Urgent", de: "Dringend", fr: "Urgente" },
};
export function ActionEditor({ value, update, scopeQuery }: {value: unknown[]; update: (actions: unknown[]) => void; scopeQuery: string}) {
  const locale = useLocale();
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const actions = value as Action[];
  const published = { ...Object.fromEntries(new URLSearchParams(scopeQuery)), status: "active" };
  const edit = (i: number, patch: Partial<Action>) => update(actions.map((a, j) => i === j ? {...a, ...patch} : a));
  return <fieldset><legend>{t("Gekoppelde acties", "Linked actions", "Verknüpfte Aktionen", "Actions liées")}</legend>{actions.map((a, i) => {
    const config = a.config ?? {};
    const set = (key: string, raw: string, numeric = false, optional = false) => { const next = {...config}; if (!raw && optional) delete next[key]; else next[key] = numeric ? Number(raw) : raw; edit(i, {config: next}); };
    const field = (key: string, label: string, numeric = false, optional = false) => <label key={key}>{label}<input type={numeric ? "number" : "text"} min={numeric ? 1 : undefined} required={!optional} value={String(config[key] ?? "")} onChange={e => set(key, e.target.value, numeric, optional)} /></label>;
    const person = (key: string, label: string, optional: boolean) => <LookupSelect<Person> key={key} label={label} path="/users" value={String(config[key] ?? "")} required={!optional}
      onChange={next => set(key, next, true, optional)} toOption={u => ({ value: String(u.id), label: u.email ? `${u.name} · ${u.email}` : u.name })}
      placeholder={optional ? t("Niemand (team van de locatie)", "Nobody (location team)", "Niemand (Team des Standorts)", "Personne (équipe du site)") : t("Kies een medewerker", "Choose a colleague", "Mitarbeiter wählen", "Choisir un collaborateur")} />;
    return <fieldset key={i}><legend>{t("Actie", "Action", "Aktion", "Action")} {i + 1}</legend>
      <label>{t("Soort actie", "Action type", "Aktionstyp", "Type d’action")}<Select value={a.type} onChange={e => edit(i, {type: e.target.value, config: {}})}>{Object.keys(actionTypes).map(type => <option key={type} value={type}>{translate(locale, actionTypes[type])}</option>)}{["contract", "payment"].map(type => <option key={type} disabled>{type} · {t("nog niet beschikbaar", "not available yet", "noch nicht verfügbar", "pas encore disponible")}</option>)}</Select></label>
      <label>{t("Wanneer", "When", "Wann", "Quand")}<Select value={a.mode} onChange={e => edit(i, {mode: e.target.value})}><option value="on_enter">{t("Bij het starten van de stap", "On entering step", "Beim Betreten des Schritts", "À l’entrée de l’étape")}</option><option value="on_complete">{t("Bij het afronden van de stap", "On completing step", "Beim Abschluss des Schritts", "À la fin de l’étape")}</option></Select></label>
      <label>{t("Volgorde", "Execution order", "Reihenfolge", "Ordre")}<input type="number" min={0} max={10000} value={a.sort_order ?? i} onChange={e => edit(i, {sort_order: Number(e.target.value)})} /></label>
      <label>{t("Technische sleutel", "Action key", "Technischer Schlüssel", "Clé technique")}<input value={a.key} onChange={e => edit(i, {key: e.target.value})} /></label>
      {a.type === "assign" && person("user_id", t("Beoordelaar", "Reviewer", "Prüfer", "Examinateur"), false)}
      {a.type === "task" && <>
        <LookupSelect<Named> label={t("Locatie", "Location", "Standort", "Site")} path="/locations" value={String(config.location_id ?? "")} required onChange={next => set("location_id", next)}
          toOption={l => ({ value: String(l.id), label: l.name })} placeholder={t("Kies een locatie", "Choose a location", "Standort wählen", "Choisir un site")} />
        {person("assignee_id", t("Toewijzen aan (optioneel)", "Assign to (optional)", "Zuweisen an (optional)", "Assigner à (facultatif)"), true)}
        <label>{t("Soort taak", "Task type", "Aufgabentyp", "Type de tâche")}<Select value={String(config.type ?? "")} required onChange={e => set("type", e.target.value)}><option value="">{t("Kies", "Choose", "Wählen", "Choisir")}</option>{Object.keys(taskTypes).map(type => <option key={type} value={type}>{translate(locale, taskTypes[type])}</option>)}</Select></label>
        <label>{t("Prioriteit", "Priority", "Priorität", "Priorité")}<Select value={String(config.priority ?? "normal")} onChange={e => edit(i, {config: {...config, priority: e.target.value}})}>{Object.keys(priorityNames).map(p => <option key={p} value={p}>{translate(locale, priorityNames[p])}</option>)}</Select></label>
        {field("due_in_minutes", t("Deadline na (minuten, optioneel)", "Due in minutes (optional)", "Fällig nach Minuten (optional)", "Échéance en minutes (facultatif)"), true, true)}
        {field("note", t("Notitie bij de taak (optioneel)", "Task note (optional)", "Notiz zur Aufgabe (optional)", "Note de tâche (facultatif)"), false, true)}</>}
      {a.type === "notify" && field("notification_key", t("Geregistreerde meldingssleutel", "Registered notification key", "Registrierter Benachrichtigungsschlüssel", "Clé de notification enregistrée"))}
      {["send_email", "require_form"].includes(a.type) && <LookupSelect<Definition> key={a.type} label={a.type === "send_email" ? t("E-mailsjabloon (gepubliceerd)", "E-mail template (published)", "E-Mail-Vorlage (veröffentlicht)", "Modèle d’e-mail (publié)") : t("Formulier (gepubliceerd)", "Form (published)", "Formular (veröffentlicht)", "Formulaire (publié)")}
        path={a.type === "send_email" ? "/email-templates" : "/forms"} params={published} searchParam="q" value={String(config[a.type === "send_email" ? "email_template_version_id" : "form_version_id"] ?? "")}
        onChange={next => edit(i, {config: {...config, [a.type === "send_email" ? "email_template_version_id" : "form_version_id"]: next}})}
        toOption={d => d.active_version_id ? { value: d.active_version_id, label: `${d.name} · ${d.key}` } : null} placeholder={t("Kies een gepubliceerde versie", "Select revision", "Veröffentlichte Version wählen", "Choisir une version publiée")} />}
      {["assign", "task"].includes(a.type) && <small>{t("De server controleert medewerker, locatie en rechten voordat de workflow gepubliceerd kan worden.", "The backend checks the configured user, location, permissions and adapter before publication.", "Der Server prüft Mitarbeiter, Standort und Rechte vor der Veröffentlichung.", "Le serveur vérifie collaborateur, site et droits avant publication.")}</small>}
      <button type="button" onClick={() => update(actions.filter((_, j) => i !== j))}>{t("Actie verwijderen", "Remove action", "Aktion entfernen", "Supprimer l’action")}</button></fieldset>;
  })}<button type="button" disabled={actions.length >= 20} onClick={() => update([...actions, {key: "action_" + crypto.randomUUID().slice(0, 8), type: "send_email", config: {}, mode: "on_enter", sort_order: actions.length}])}>{t("Gekoppelde actie toevoegen", "Add linked action", "Verknüpfte Aktion hinzufügen", "Ajouter une action liée")}</button></fieldset>;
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
