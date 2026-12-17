"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSectionRouter as useRouter } from "./parent-section";
import { useRef, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, ClipboardList, Clock, Lock, Pencil, Plus, Sailboat, Search } from "lucide-react";
import { api, ApiError, errorMessage } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { useUnsavedChanges } from "./unsaved-changes";
import { refreshDashboard } from "./dashboard-refresh";
import { PageActions } from "./workspace-page-heading";
import { Avatar, EmptyState, KpiTile, Skeleton, StatusBadge, statusTone } from "./ui";
import { usePeople, useYachtCards, yachtTitle } from "./sales-context";
import { term } from "../i18n-terms";
import { translate, type Locale } from "../i18n";
import "../planning.css";

type Task = { id: string; location_id: string; type: string; status: string; priority: string; assignee_id: number | null; due_at_utc: string | null; note: string | null; version: number; yacht_id?: string | null; appointment_id?: string | null; case_id?: string | null };
type Person = { id: string | number; display_name?: string; name?: string };
const zone = "Europe/Amsterdam";
const statuses = ["todo", "in_progress", "blocked", "done"];
const priorities = ["low", "normal", "high", "urgent"];
export const taskTypes: Record<string, { nl: string; en: string; de: string; fr: string }> = {
  viewing_prep: { nl: "Bezichtiging voorbereiden", en: "Prepare viewing", de: "Besichtigung vorbereiten", fr: "Préparer la visite" },
  inspection: { nl: "Inspectie", en: "Inspection", de: "Inspektion", fr: "Inspection" },
  sea_trial_prep: { nl: "Proefvaart voorbereiden", en: "Prepare sea trial", de: "Probefahrt vorbereiten", fr: "Préparer l’essai en mer" },
  handover: { nl: "Overdracht", en: "Handover", de: "Übergabe", fr: "Remise" },
  harbour_service: { nl: "Havendienst", en: "Harbour service", de: "Hafendienst", fr: "Service portuaire" },
  follow_up: { nl: "Opvolgen", en: "Follow up", de: "Nachfassen", fr: "Relance" },
};
const typeLabel = (type: string, locale: Locale) => taskTypes[type] ? translate(locale, taskTypes[type]) : type.replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
const useT = (locale: Locale) => (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
const overdue = (task: Task) => task.status !== "done" && !!task.due_at_utc && Date.parse(task.due_at_utc) < Date.now();

export function FieldErrors({ failure }: { failure: unknown }) {
  if (!failure) return null;
  const fields = failure instanceof ApiError && failure.details && typeof failure.details === "object" ? failure.details : null;
  const message = failure instanceof ApiError ? errorMessage(failure) : failure instanceof Error ? failure.message : typeof failure === "string" ? failure : errorMessage(failure);
  return <div role="alert" className="ns-error"><p>{message}</p>{fields && Object.entries(fields).map(([key, errors]) => <p key={key} data-field-error={key}><strong>{key}</strong>: {Array.isArray(errors) ? errors.map(String).join(" ") : String(errors)}</p>)}</div>;
}

/** Shown instead of a bare error when the role has no task permissions. */
export function TasksNoAccess({ locale }: { locale: Locale }) {
  const t = useT(locale);
  return <EmptyState icon={<Lock size={22} />} title={t("Geen toegang tot taken", "No access to tasks", "Kein Zugriff auf Aufgaben", "Pas d’accès aux tâches")}
    action={<Link className="ns-button" href={`/${locale}/dashboard/planning`}>{t("Naar de agenda", "Go to the calendar", "Zum Kalender", "Aller à l’agenda")}</Link>}>
    {t("Taken worden beheerd door havenmedewerkers. Vraag je beheerder om takenrechten als je taken wilt zien of afronden.", "Tasks are managed by harbour staff. Ask your administrator for task permissions to view or complete tasks.", "Aufgaben werden vom Hafenpersonal verwaltet. Bitten Sie Ihren Administrator um Aufgabenrechte.", "Les tâches sont gérées par le personnel du port. Demandez les droits à votre administrateur.")}
  </EmptyState>;
}

function dueLabel(task: Task, locale: Locale) {
  if (!task.due_at_utc) return translate(locale, { nl: "Geen deadline", en: "No deadline", de: "Keine Frist", fr: "Sans échéance" });
  return new Date(task.due_at_utc).toLocaleString(locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: zone });
}

export function TaskPages({ parts, locale }: { parts: string[]; locale: Locale }) {
  const t = useT(locale);
  const { account } = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const [location, setLocation] = useState(account.active_context.scope_type === "location" ? account.active_context.scope_id ?? "" : params.get("location") ?? "");
  const [tab, setTab] = useState<"open" | "mine" | "overdue" | "done">(() => { const value = params.get("status"); return value === "mine" || value === "overdue" || value === "done" ? value : "open"; });
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("");
  const [busy, setBusy] = useState("");
  const [failure, setFailure] = useState<unknown>();
  const allowed = account.capabilities.includes("operational_tasks.view");
  const canManage = account.capabilities.includes("operational_tasks.manage");
  const locations = useApi<{ id: string; name: string }[]>(allowed ? "/locations" : null); // the server lists only the locations of the user's own memberships
  // Without the location directory (e.g. brokers) the choice is the location the user works in right now.
  const workLocations = locations.result?.data ?? (account.active_location?.id ? [{ id: account.active_location.id, name: account.active_location.name ?? "" }] : undefined);
  const query = new URLSearchParams(); if (location) query.set("location_id", location);
  // A task page loads its own record (GET /operational-tasks/{id}), so bookmarks work whatever list or location is selected.
  const recordId = parts[0] && parts[0] !== "new" ? parts[0] : null;
  const state = useApi<Task[]>(allowed && !parts[0] ? "/operational-tasks?" + query : null);
  const single = useApi<Task>(allowed && recordId ? "/operational-tasks/" + encodeURIComponent(recordId) : null);
  const tasks = recordId ? single.result ? [single.result.data] : [] : state.result?.data ?? [];
  const person = usePeople(tasks.map(task => task.assignee_id));
  const card = useYachtCards(tasks.filter(task => task.yacht_id).map(task => ({ yacht_id: task.yacht_id })));
  const base = `/${locale}/dashboard/planning/tasks`;
  const scope = location ? "?location=" + encodeURIComponent(location) : "";
  if (!allowed) return <TasksNoAccess locale={locale} />;
  if (parts[0] === "new") return canManage ? <TaskForm locale={locale} location={location} locations={workLocations} /> : <TasksNoAccess locale={locale} />;
  const mayUpdate = (task: Task) => canManage || String(task.assignee_id) === String(account.id);
  async function setStatus(task: Task, status: string) {
    if (busy) return; setBusy(task.id); setFailure(undefined);
    try { await api("/operational-tasks/" + task.id, { method: "PATCH", body: { status }, version: task.version, idempotencyKey: crypto.randomUUID() }); refreshDashboard(); if (recordId) single.reload(); else state.reload(); }
    catch (error) { setFailure(error); } finally { setBusy(""); }
  }

  if (recordId) {
    const task = single.result?.data;
    if (single.error instanceof ApiError && [403, 404].includes(single.error.status)) return <EmptyState icon={<ClipboardList size={22} />} title={t("Taak niet gevonden", "Task not found", "Aufgabe nicht gefunden", "Tâche introuvable")} action={<Link className="ns-button" href={base}>{t("Naar taken", "Go to tasks", "Zu den Aufgaben", "Aller aux tâches")}</Link>}>{t("Deze taak bestaat niet of je hebt er geen toegang toe.", "This task does not exist or you do not have access to it.", "Diese Aufgabe existiert nicht oder Sie haben keinen Zugriff darauf.", "Cette tâche n’existe pas ou vous n’y avez pas accès.")}</EmptyState>;
    if (!task) return <ApiState error={single.error} retry={single.reload}><Skeleton rows={4} /></ApiState>;
    if (parts[1] === "edit") return <TaskForm locale={locale} item={task} location={task.location_id} locations={workLocations} />;
    const who = person(task.assignee_id);
    return <div className="tasks-board">
      <PageActions><Link className="ns-button" href={base + scope}><ArrowLeft size={17} />{t("Alle taken", "All tasks", "Alle Aufgaben", "Toutes les tâches")}</Link>{mayUpdate(task) && <Link className="ns-button ns-primary" href={base + "/" + task.id + "/edit" + scope}><Pencil size={17} />{t("Bewerken", "Edit", "Bearbeiten", "Modifier")}</Link>}</PageActions>
      {params.get("saved") === "1" && <p className="task-notice" role="status"><CheckCircle2 size={16} aria-hidden="true" />{t("Taak opgeslagen.", "Task saved.", "Aufgabe gespeichert.", "Tâche enregistrée.")}</p>}
      <section className="ui-card"><header className="ui-card-head"><span className={`ui-kpi-icon ui-chip-${overdue(task) ? "rose" : task.status === "done" ? "emerald" : "violet"}`} aria-hidden="true"><ClipboardList size={17} /></span><div className="ui-card-titles"><h2>{typeLabel(task.type, locale)}</h2><p>{task.yacht_id ? yachtTitle(card({ yacht_id: task.yacht_id }), "") : t("Algemene taak", "General task", "Allgemeine Aufgabe", "Tâche générale")}</p></div><div className="ui-card-action"><StatusBadge tone={statusTone(task.status)}>{term(locale, "taskStatus", task.status)}</StatusBadge></div></header>
        <div className="ui-card-body task-editor">
          <dl className="sales-hero-facts">
            <div><dt>{t("Deadline", "Due", "Frist", "Échéance")}</dt><dd className="task-due" data-overdue={overdue(task) || undefined}>{dueLabel(task, locale)}</dd></div>
            <div><dt>{t("Prioriteit", "Priority", "Priorität", "Priorité")}</dt><dd>{term(locale, "priority", task.priority)}</dd></div>
            <div><dt>{t("Verantwoordelijke", "Responsible", "Verantwortlich", "Responsable")}</dt><dd className="task-who"><Avatar name={who ?? "?"} size={22} />{who ?? (task.assignee_id ? "#" + task.assignee_id : t("Niet toegewezen", "Unassigned", "Nicht zugewiesen", "Non attribué"))}</dd></div>
          </dl>
          {task.note && <p className="task-note">{task.note}</p>}
          {mayUpdate(task) && <div className="task-actions">{statuses.filter(value => value !== task.status).map(value => <button key={value} type="button" className={value === "done" ? "ns-primary" : undefined} disabled={!!busy} onClick={() => void setStatus(task, value)}>{value === "done" ? <><Check size={15} aria-hidden="true" />{t("Afronden", "Complete", "Erledigen", "Terminer")}</> : term(locale, "taskStatus", value)}</button>)}</div>}
          <FieldErrors failure={failure} />
        </div></section>
    </div>;
  }

  const needle = search.trim().toLowerCase();
  const counts = { open: tasks.filter(task => task.status !== "done").length, mine: tasks.filter(task => task.status !== "done" && String(task.assignee_id) === String(account.id)).length, overdue: tasks.filter(overdue).length, done: tasks.filter(task => task.status === "done").length };
  const rows = tasks.filter(task => (tab === "open" ? task.status !== "done" : tab === "mine" ? task.status !== "done" && String(task.assignee_id) === String(account.id) : tab === "overdue" ? overdue(task) : task.status === "done")
    && (!priority || task.priority === priority) && (!needle || [typeLabel(task.type, locale), task.note, task.id, task.yacht_id ? yachtTitle(card({ yacht_id: task.yacht_id })) : ""].join(" ").toLowerCase().includes(needle)))
    .sort((a, b) => Number(overdue(b)) - Number(overdue(a)) || priorities.indexOf(b.priority) - priorities.indexOf(a.priority) || (a.due_at_utc ?? "z").localeCompare(b.due_at_utc ?? "z"));
  return <div className="tasks-board">
    {canManage && <PageActions><Link className="ns-button ns-primary" href={base + "/new" + scope}><Plus size={17} />{t("Nieuwe taak", "New task", "Neue Aufgabe", "Nouvelle tâche")}</Link></PageActions>}
    <div className="pl-kpis">
      <KpiTile icon={<ClipboardList size={17} />} tone="sky" label={t("Open taken", "Open tasks", "Offene Aufgaben", "Tâches ouvertes")} value={state.result ? counts.open : "—"} />
      <KpiTile icon={<AlertTriangle size={17} />} tone="rose" label={t("Te laat", "Overdue", "Überfällig", "En retard")} value={state.result ? counts.overdue : "—"} hint={t("Deadline verstreken", "Past their deadline", "Frist überschritten", "Échéance dépassée")} />
      <KpiTile icon={<Clock size={17} />} tone="amber" label={t("Hoge prioriteit", "High priority", "Hohe Priorität", "Priorité haute")} value={state.result ? tasks.filter(task => task.status !== "done" && ["high", "urgent"].includes(task.priority)).length : "—"} />
      <KpiTile icon={<CheckCircle2 size={17} />} tone="emerald" label={t("Afgerond", "Completed", "Erledigt", "Terminées")} value={state.result ? counts.done : "—"} />
    </div>
    <section className="pl-surface">
      <div className="tasks-toolbar">
        <div className="tasks-tabs" role="group" aria-label={t("Takenfilter", "Task filter", "Aufgabenfilter", "Filtre des tâches")}>
          {([["open", t("Open", "Open", "Offen", "Ouvertes")], ["mine", t("Mijn taken", "My tasks", "Meine Aufgaben", "Mes tâches")], ["overdue", t("Te laat", "Overdue", "Überfällig", "En retard")], ["done", t("Afgerond", "Completed", "Erledigt", "Terminées")]] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}<b>{counts[key]}</b></button>)}
        </div>
        <label className="tasks-search"><Search size={16} aria-hidden="true" /><span className="sr-only">{t("Zoek taken", "Search tasks", "Aufgaben suchen", "Rechercher des tâches")}</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t("Zoek op taak, jacht of notitie…", "Search task, yacht or note…", "Aufgabe, Yacht oder Notiz suchen…", "Rechercher une tâche, un yacht ou une note…")} /></label>
        <Select aria-label={t("Prioriteit", "Priority", "Priorität", "Priorité")} value={priority} onChange={event => setPriority(event.target.value)}><option value="">{t("Alle prioriteiten", "All priorities", "Alle Prioritäten", "Toutes les priorités")}</option>{priorities.map(value => <option key={value} value={value}>{term(locale, "priority", value)}</option>)}</Select>
        {locations.result && <Select aria-label={t("Locatie", "Location", "Standort", "Emplacement")} value={location} onChange={event => setLocation(event.target.value)}><option value="">{t("Alle locaties", "All locations", "Alle Standorte", "Tous les emplacements")}</option>{locations.result.data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select>}
      </div>
      {failure != null && <FieldErrors failure={failure} />}
      <ApiState error={state.error} retry={state.reload}>{!state.result ? <Skeleton rows={4} height={20} /> : !rows.length ? <EmptyState icon={<CheckCircle2 size={22} />} title={tab === "overdue" ? t("Niets te laat", "Nothing overdue", "Nichts überfällig", "Rien en retard") : t("Geen taken", "No tasks", "Keine Aufgaben", "Aucune tâche")}>{t("Taken voor bezichtigingen, inspecties en overdrachten verschijnen hier.", "Tasks for viewings, inspections and handovers appear here.", "Aufgaben für Besichtigungen, Inspektionen und Übergaben erscheinen hier.", "Les tâches de visites, d’inspections et de remises apparaissent ici.")}</EmptyState>
        : <ul className="tasks-list">{rows.map(task => { const who = person(task.assignee_id), late = overdue(task); return <li key={task.id} className="task-row" data-overdue={late || undefined} data-done={task.status === "done" || undefined} data-focus={params.get("task") === task.id || undefined} ref={params.get("task") === task.id ? (el => { el?.scrollIntoView({ block: "center" }); }) : undefined}>
          <button type="button" className="task-check" aria-pressed={task.status === "done"} disabled={!mayUpdate(task) || busy === task.id} aria-label={task.status === "done" ? t("Heropenen", "Reopen", "Wieder öffnen", "Rouvrir") : t("Afronden", "Complete", "Erledigen", "Terminer")} onClick={() => void setStatus(task, task.status === "done" ? "todo" : "done")}><Check size={14} /></button>
          <span className="task-main"><Link className="task-title" href={base + "/" + task.id + scope}>{typeLabel(task.type, locale)}</Link><small>{task.yacht_id && <><Sailboat size={12} aria-hidden="true" /> {yachtTitle(card({ yacht_id: task.yacht_id }), "")}{task.note ? " · " : ""}</>}{task.note}</small></span>
          <span className="task-due" data-overdue={late || undefined}>{late ? <AlertTriangle size={14} aria-hidden="true" /> : <Clock size={14} aria-hidden="true" />}{dueLabel(task, locale)}</span>
          <StatusBadge tone={task.priority === "urgent" ? "danger" : task.priority === "high" ? "warning" : "neutral"} dot={false}>{term(locale, "priority", task.priority)}</StatusBadge>
          <span className="task-who"><Avatar name={who ?? "?"} size={24} />{who ?? (task.assignee_id ? "#" + task.assignee_id : t("Niet toegewezen", "Unassigned", "Nicht zugewiesen", "Non attribué"))}</span>
          <span className="task-actions"><StatusBadge tone={statusTone(task.status)}>{term(locale, "taskStatus", task.status)}</StatusBadge>{mayUpdate(task) && <button type="button" className="pl-icon" aria-label={t("Bewerken", "Edit", "Bearbeiten", "Modifier")} onClick={() => router.push(base + "/" + task.id + "/edit" + scope)}><Pencil size={14} /></button>}</span>
        </li>; })}</ul>}
      </ApiState>
    </section>
  </div>;
}

function TaskForm({ item, locale, location, locations }: { item?: Task; locale: Locale; location: string; locations?: { id: string; name: string }[] }) {
  const t = useT(locale);
  const { account } = useSession();
  const router = useRouter();
  const [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [failure, setFailure] = useState<unknown>();
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  useUnsavedChanges(dirty, locale === "nl");
  const manager = account.capabilities.includes("operational_tasks.manage");
  const people = useApi<Person[]>(manager && account.capabilities.includes("users.view") ? "/users?per_page=100" : null);
  if (!manager && (!item || String(item.assignee_id) !== String(account.id))) return <TasksNoAccess locale={locale} />;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const form = new FormData(event.currentTarget); const text = (key: string) => String(form.get(key) ?? "");
    const body = { note: text("note") || null, ...(!item ? { location_id: text("location_id"), type: text("type") } : {}), ...(item ? { status: text("status") } : {}), ...(manager ? { priority: text("priority"), assignee_id: text("assignee_id") ? Number(text("assignee_id")) : null, ...(text("due_at") ? { due_at: text("due_at"), timezone: zone } : {}) } : {}) };
    const signature = JSON.stringify([body, item?.version]); if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    setBusy(true); setFailure(undefined);
    try { const { data } = await api<Task>("/operational-tasks" + (item ? "/" + item.id : ""), { method: item ? "PATCH" : "POST", body, version: item?.version, idempotencyKey: attempt.current.key }); setDirty(false); refreshDashboard(); router.push(`/${locale}/dashboard/planning/tasks/${data.id}?location=${encodeURIComponent(data.location_id)}&saved=1`); }
    catch (error) { setFailure(error); if (error instanceof ApiError && error.status < 500) attempt.current = null; setBusy(false); }
  }
  const localDue = item?.due_at_utc ? new Intl.DateTimeFormat("sv-SE", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(item.due_at_utc)).replace(" ", "T") : "";
  return <form className="ui-card task-editor" onSubmit={submit} onChange={() => setDirty(true)}>
    <PageActions><Link className="ns-button" href={`/${locale}/dashboard/planning/tasks`}><ArrowLeft size={17} />{t("Terug naar taken", "Back to tasks", "Zurück zu den Aufgaben", "Retour aux tâches")}</Link></PageActions>
    <header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><ClipboardList size={17} /></span><div className="ui-card-titles"><h2>{item ? typeLabel(item.type, locale) : t("Nieuwe taak", "New task", "Neue Aufgabe", "Nouvelle tâche")}</h2><p>{t("Wat moet er gebeuren, wie is verantwoordelijk en wanneer.", "What needs to happen, who is responsible and when.", "Was zu tun ist, wer verantwortlich ist und bis wann.", "Ce qui doit être fait, par qui et quand.")}</p></div></header>
    <fieldset disabled={busy} className="ui-card-body task-grid" style={{ border: 0, margin: 0 }}>
      {!item && <><label>{t("Locatie", "Location", "Standort", "Emplacement")}{locations ? <Select name="location_id" defaultValue={location} required><option value="">—</option>{locations.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</Select> : <input name="location_id" defaultValue={location} required />}</label>
        <label>{t("Soort taak", "Task type", "Aufgabentyp", "Type de tâche")}<Select name="type" required defaultValue="viewing_prep">{Object.keys(taskTypes).map(value => <option key={value} value={value}>{typeLabel(value, locale)}</option>)}</Select></label></>}
      {item && <label>Status<Select name="status" defaultValue={item.status}>{statuses.map(value => <option key={value} value={value}>{term(locale, "taskStatus", value)}</option>)}</Select></label>}
      {manager && <><label>{t("Prioriteit", "Priority", "Priorität", "Priorité")}<Select name="priority" defaultValue={item?.priority ?? "normal"}>{priorities.map(value => <option key={value} value={value}>{term(locale, "priority", value)}</option>)}</Select></label>
        <label>{t("Verantwoordelijke", "Responsible", "Verantwortlich", "Responsable")}{<Select name="assignee_id" defaultValue={item ? item.assignee_id ?? "" : people.result ? "" : account.id}><option value="">{t("Niet toegewezen", "Unassigned", "Nicht zugewiesen", "Non attribué")}</option>{(people.result?.data ?? [{ id: account.id, display_name: account.display_name }] as Person[]).map(option => <option key={option.id} value={option.id}>{option.display_name ?? option.name ?? "#" + option.id}{String(option.id) === String(account.id) ? " (" + t("ik", "me", "ich", "moi") + ")" : ""}</option>)}</Select>}</label>
        <label>{t("Deadline (Amsterdam)", "Due (Amsterdam)", "Frist (Amsterdam)", "Échéance (Amsterdam)")}<input name="due_at" type="datetime-local" defaultValue={localDue} /></label></>}
      <label style={{ gridColumn: "1 / -1" }}>{t("Notitie", "Note", "Notiz", "Note")}<textarea name="note" rows={3} maxLength={2000} defaultValue={item?.note ?? ""} /></label>
    </fieldset>
    <div className="ui-card-body" style={{ paddingTop: 0 }}><FieldErrors failure={failure} /><div className="task-actions"><Link className="ns-button" href={`/${locale}/dashboard/planning/tasks`}>{t("Annuleren", "Cancel", "Abbrechen", "Annuler")}</Link><button type="submit" className="ns-primary" disabled={busy}>{busy ? t("Opslaan…", "Saving…", "Speichern…", "Enregistrement…") : t("Opslaan", "Save", "Speichern", "Enregistrer")}</button></div></div>
  </form>;
}
