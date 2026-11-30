"use client";

import {FilterPanel} from "./filter-panel";
import { ArrowDown, ArrowDownUp, ArrowUp, ChevronDown, ClipboardList, Pencil, Plus, Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { TaskPages } from "./task-pages";
import { api, ApiError, errorMessage } from "../api-client";
import { AdminEmpty, AdminModule } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { MfaRedirect } from "./mfa-redirect";
import type { Locale } from "../i18n";


type Task = {
  id: string;
  type: string;
  assignee_id: number | null;
  due_at_utc: string | null;
  priority: string;
  status: string;
  note: string | null;
  version: number;
};
type Location = { id: string; name: string };
type Person = { id: string; name: string; status: string };

const statuses = {
  todo: ["Te doen", "To do"],
  in_progress: ["In behandeling", "In progress"],
  blocked: ["Geblokkeerd", "Blocked"],
  done: ["Afgerond", "Completed"],
};
const priorities = { low: ["Laag", "Low"], normal: ["Normaal", "Normal"], high: ["Hoog", "High"], urgent: ["Urgent", "Urgent"] };
const types: Record<string, string[]> = {
  viewing_prep: ["Bezichtiging voorbereiden", "Prepare viewing"],
  inspection: ["Inspectie", "Inspection"],
  sea_trial_prep: ["Proefvaart voorbereiden", "Prepare sea trial"],
  handover: ["Overdracht", "Handover"],
  harbour_service: ["Havendienst", "Harbour service"],
};
const timeZone = "Europe/Amsterdam";
const taskPath = "/operational-tasks";
const columns = [
  ["type", "Taak", "Task"],
  ["assignee", "Toegewezen aan", "Assigned to"],
  ["due", "Deadline", "Due date"],
  ["priority", "Prioriteit", "Priority"],
  ["status", "Status", "Status"],
] as const;
type SortKey = typeof columns[number][0];

function options(labels: Record<string, string[]>, language: number) {
  return Object.entries(labels).map(([value, translations]) => <option value={value} key={value}>{translations[language]}</option>);
}

export function AdminTasks({ locale }: { locale: Locale }) {
  return <TaskPages parts={[]} locale={locale} />;
}

export function ApiAdminTasks({ locale }: { locale: Locale }) {
  const { account, platformAdmin } = useSession();
  const nl = locale === "nl";
  const language = nl ? 0 : 1;
  const [location, setLocation] = useState<string>();
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: "due", descending: false });
  const [editor, setEditor] = useState<Task | "new">();
  const [notice, setNotice] = useState("");
  const locations = useApi<Location[]>(platformAdmin ? "/locations" : null);
  const selectedLocation = location ?? locations.result?.data[0]?.id ?? "";
  const params = new URLSearchParams();
  if (selectedLocation) params.set("location_id", selectedLocation);
  if (status) params.set("status", status);
  const tasks = useApi<Task[]>(platformAdmin && !locations.result && !locations.error ? null : `${taskPath}?${params}`);
  const people = useApi<Person[]>(platformAdmin ? "/users?per_page=100" : null);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone });
  const assignee = (id: number | null) => {
    if (id == null) return nl ? "Niet toegewezen" : "Unassigned";
    if (String(id) === String(account.id)) return account.display_name;
    return people.result?.data.find(person => String(person.id) === String(id))?.name ?? "#" + id;
  };
  const typeLabel = (type: string) => types[type]?.[language] ?? type.replaceAll("_", " ");
  const priorityLabel = (task: Task) => priorities[task.priority as keyof typeof priorities]?.[language] ?? task.priority;
  const statusLabel = (task: Task) => statuses[task.status as keyof typeof statuses]?.[language] ?? task.status;
  const sortValues: Record<SortKey, (task: Task) => string | number> = {
    type: task => typeLabel(task.type),
    assignee: task => assignee(task.assignee_id),
    due: task => task.due_at_utc ? Date.parse(task.due_at_utc) : Number.POSITIVE_INFINITY,
    priority: task => Object.keys(priorities).indexOf(task.priority),
    status: task => statusLabel(task),
  };
  const rows = tasks.result?.data.filter(task =>
    `${typeLabel(task.type)} ${task.note ?? ""} ${assignee(task.assignee_id)}`.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale)),
  ).sort((left, right) => {
    if (sort.key === "due" && Boolean(left.due_at_utc) !== Boolean(right.due_at_utc)) return left.due_at_utc ? -1 : 1;
    const a = sortValues[sort.key](left);
    const b = sortValues[sort.key](right);
    const order = typeof a === "number" && typeof b === "number" ? Number(a > b) - Number(a < b) : String(a).localeCompare(String(b), locale);
    return sort.descending ? -order : order;
  });
  const canEdit = (task: Task) => platformAdmin || String(task.assignee_id) === String(account.id);
  function openTask(task: Task | "new") {
    setNotice("");
    setEditor(task);
  }

  return <AdminModule title={nl ? "Taken toewijzen" : "Task Oversight"}
    label={<><ClipboardList size={16} aria-hidden="true" />{nl ? "Taakbeheer" : "Assign Tasks"}</>}
    description={nl ? "Beheer taaktoewijzingen en volg de voortgang van je team." : "Review assignments and track progress across the team."}>
    <FilterPanel><div className="admin-filters admin-task-filters">
      <label className="admin-search"><Search size={17} aria-hidden="true" />
        <input type="search" aria-label={nl ? "Taken zoeken" : "Search tasks"} placeholder={nl ? "Taken zoeken…" : "Search tasks…"}
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {platformAdmin && <select aria-label={nl ? "Locatie" : "Location"} value={selectedLocation} disabled={!locations.result}
        onChange={event => { setLocation(event.target.value); setEditor(undefined); setNotice(""); }}>
        <option value="">{nl ? "Mijn taken" : "My tasks"}</option>
        {locations.result?.data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>}
      <select aria-label={nl ? "Filter op status" : "Filter by status"} value={status} onChange={event => setStatus(event.target.value)}>
        <option value="">{nl ? "Alle statussen" : "All statuses"}</option>{options(statuses, language)}
      </select>
    </div></FilterPanel>
    {locations.error ? <ApiState error={locations.error} retry={locations.reload} /> : null}
    <div className="admin-record-tools">
      <p>{rows ? (nl ? `${rows.length} ${rows.length === 1 ? "taak" : "taken"}` : `${rows.length} ${rows.length === 1 ? "task" : "tasks"}`) : ""}</p>
      {platformAdmin && <button type="button" className="admin-primary" disabled={!selectedLocation} onClick={() => openTask("new")}>
        <Plus size={16} aria-hidden="true" />{nl ? "Nieuwe taak" : "New task"}
      </button>}
    </div>
    {notice && <p className="admin-task-notice" role="status">{notice}</p>}
    {editor && <TaskEditor key={editor === "new" ? "new" : editor.id + ":" + editor.version} locale={locale}
      task={editor === "new" ? undefined : editor} location={selectedLocation} canAssign={platformAdmin} assignee={assignee}
      cancel={() => setEditor(undefined)} refresh={() => { setEditor(undefined); tasks.reload(); }} saved={() => {
        setEditor(undefined);
        setNotice(nl ? "Taak opgeslagen." : "Task saved.");
        tasks.reload();
      }} />}
    <section className="admin-panel admin-table-wrap admin-task-table" tabIndex={0} role="region" aria-label={nl ? "Takenlijst" : "Task list"}>
      <ApiState error={tasks.error} retry={tasks.reload}>
        {rows && <table className="admin-table">
          <thead><tr>{columns.map(([key, dutch, english]) => {
            const active = sort.key === key;
            const Icon = !active ? ArrowDownUp : sort.descending ? ArrowDown : ArrowUp;
            return <th scope="col" key={key} aria-sort={active ? sort.descending ? "descending" : "ascending" : undefined}>
              <button type="button" onClick={() => setSort({ key, descending: active && !sort.descending })}>
                {nl ? dutch : english}<Icon size={13} aria-hidden="true" />
              </button>
            </th>;
          })}<th scope="col">{nl ? "Acties" : "Actions"}</th></tr></thead>
          <tbody>{rows.map(task => <tr key={task.id}>
            <td>{canEdit(task) ? <button className="admin-row-link" type="button" onClick={() => openTask(task)}>{typeLabel(task.type)}</button>
              : <strong>{typeLabel(task.type)}</strong>}{task.note && <p>{task.note}</p>}</td>
            <td>{assignee(task.assignee_id)}</td>
            <td>{task.due_at_utc ? <time dateTime={task.due_at_utc}>{date.format(new Date(task.due_at_utc))}</time> : "—"}</td>
            <td><span className="admin-status admin-task-badge" data-priority={task.priority}>{priorityLabel(task)}</span></td>
            <td><span className="admin-status admin-task-badge" data-status={task.status}>{statusLabel(task)}</span></td>
            <td>{canEdit(task) && <button className="admin-plain-button admin-task-edit" type="button"
              aria-label={nl ? `Bewerk ${typeLabel(task.type)}` : `Edit ${typeLabel(task.type)}`} onClick={() => openTask(task)}>
              <Pencil size={14} aria-hidden="true" />{nl ? "Bewerken" : "Edit"}
            </button>}</td>
          </tr>)}
          {rows.length === 0 && <tr><td colSpan={6}><AdminEmpty>{nl ? "Geen taken gevonden." : "No tasks found."}</AdminEmpty></td></tr>}</tbody>
        </table>}
      </ApiState>
    </section>
  </AdminModule>;
}

function TaskEditor({ task, locale, location, canAssign, assignee, cancel, refresh, saved }: {
  task?: Task;
  locale: Locale;
  location: string;
  canAssign: boolean;
  assignee: (id: number | null) => string;
  cancel: () => void;
  refresh: () => void;
  saved: () => void;
}) {
  const nl = locale === "nl";
  const language = nl ? 0 : 1;
  const [staffQuery, setStaffQuery] = useState("");
  const [staffSearch, setStaffSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [staffRequested, setStaffRequested] = useState(false);
  const [person, setPerson] = useState<Person | null>();
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const submission = useRef<{ payload: string; key: string }>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const pickerButton = useRef<HTMLButtonElement>(null);
  const pickerSearch = useRef<HTMLInputElement>(null);
  const pickerId = useId();
  const currentAssignee = task?.assignee_id ?? null;
  const staff = useApi<Person[]>(canAssign && staffRequested ? "/users?" + new URLSearchParams({
    per_page: "25", ...(staffSearch ? { search: staffSearch } : {}),
  }) : null);
  const staffOptions = staff.result?.data.filter(person => person.status === "active") ?? [];
  const waitingForStaff = staffQuery.trim() !== staffSearch || (!staff.result && !staff.error);
  const assigneeError = error instanceof ApiError && error.status === 422 &&
    (error.details as { assignee_id?: string[] } | undefined)?.assignee_id?.includes("NOT_LOCATION_STAFF");
  const localDue = task?.due_at_utc ? new Intl.DateTimeFormat("sv-SE", {
    dateStyle: "short", timeStyle: "short", timeZone, hourCycle: "h23",
  }).format(new Date(task.due_at_utc)).replace(" ", "T") : "";

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    if (!pickerOpen) return;
    pickerSearch.current?.focus();
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) setPickerOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [pickerOpen]);
  useEffect(() => {
    if (!pickerOpen) return;
    const timer = setTimeout(() => setStaffSearch(staffQuery.trim()), 250);
    return () => clearTimeout(timer);
  }, [pickerOpen, staffQuery]);

  function selectPerson(value: Person | null) {
    setPerson(value);
    setError(undefined);
    setPickerOpen(false);
    pickerButton.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const due = String(form.get("due_at") ?? "");
    const assigneeId = person === undefined ? currentAssignee : person === null ? null : Number(person.id);
    const fields = {
      note: String(form.get("note")).trim() || null,
      ...(canAssign ? {
        ...(!task || assigneeId !== task.assignee_id ? { assignee_id: assigneeId } : {}),
        priority: form.get("priority"),
        ...(due && due !== localDue ? { due_at: due, timezone: timeZone } : {}),
      } : {}),
    };
    const body = task ? { ...fields, status: form.get("status") } : { ...fields, location_id: location, type: form.get("type") };
    const payload = JSON.stringify(body);
    if (submission.current?.payload !== payload) submission.current = { payload, key: crypto.randomUUID() };
    setError(undefined);
    setPending(true);
    try {
      await api<Task>(task ? `${taskPath}/${encodeURIComponent(task.id)}` : taskPath, {
        method: task ? "PATCH" : "POST", body, version: task?.version, idempotencyKey: submission.current.key,
      });
      saved();
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  return <><form className="admin-panel admin-record-editor admin-task-editor" onSubmit={submit}>
    <h2 ref={heading} tabIndex={-1}><ClipboardList size={20} aria-hidden="true" />{nl ? (task ? "Taak bewerken" : "Nieuwe taak") : (task ? "Edit task" : "New task")}</h2>
    <fieldset className="admin-editor-fields" disabled={pending}>
      {!task && <label>{nl ? "Taaktype" : "Task type"}<select name="type" required>{options(types, language)}</select></label>}
      {canAssign && <>
        <div ref={picker} className="admin-task-assignee"
          onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setPickerOpen(false); }}
          onKeyDown={event => {
            if (event.key === "Escape" && pickerOpen) {
              event.stopPropagation();
              setPickerOpen(false);
              pickerButton.current?.focus();
            }
          }}>
          <label htmlFor={pickerId + "-button"}>{nl ? "Toegewezen aan" : "Assigned to"}</label>
          <button className="admin-task-select" type="button" id={pickerId + "-button"} ref={pickerButton}
            aria-expanded={pickerOpen} aria-controls={pickerId + "-options"} onClick={() => {
              if (!pickerOpen) { setStaffRequested(true); setStaffQuery(""); setStaffSearch(""); }
              setPickerOpen(!pickerOpen);
            }}>
            {person === undefined ? assignee(currentAssignee) : person?.name ?? assignee(null)}
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          {pickerOpen && <div className="admin-task-options" id={pickerId + "-options"}>
            <label className="admin-search"><Search size={16} aria-hidden="true" />
              <input ref={pickerSearch} type="search" maxLength={100} value={staffQuery}
                aria-label={nl ? "Teamleden zoeken" : "Find staff"} placeholder={nl ? "Zoek op naam of e-mail" : "Search by name or email"}
                onChange={event => setStaffQuery(event.target.value)} onKeyDown={event => {
                  if (event.key === "Enter") { event.preventDefault(); setStaffSearch(staffQuery.trim()); }
                }} />
            </label>
            <button type="button" onClick={() => selectPerson(null)}>{assignee(null)}</button>
            {waitingForStaff ? <p role="status">{nl ? "Teamleden laden…" : "Loading staff…"}</p>
              : staff.error ? <button type="button" onClick={staff.reload}>{nl ? "Opnieuw proberen" : "Try again"}</button>
                : staffOptions.length ? <ul>{staffOptions.map(option => <li key={option.id}>
                  <button type="button" onClick={() => selectPerson(option)}>{option.name}</button>
                </li>)}</ul> : <p>{nl ? "Geen actieve gebruikers gevonden." : "No active users found."}</p>}
          </div>}
        </div>
        <label>{nl ? "Deadline (Amsterdam)" : "Due date (Amsterdam)"}<input type="datetime-local" name="due_at" defaultValue={localDue} required={Boolean(localDue)} /></label>
        <label>{nl ? "Prioriteit" : "Priority"}<select name="priority" defaultValue={task?.priority ?? "normal"}>{options(priorities, language)}</select></label>
      </>}
      {task && <label>Status<select name="status" defaultValue={task.status}>{options(statuses, language)}</select></label>}
    </fieldset>
    <label className="admin-task-note">{nl ? "Notitie" : "Note"}<textarea name="note" rows={3} maxLength={2000} defaultValue={task?.note ?? ""} disabled={pending} /></label>
    {staff.error ? <p role="status">{nl ? "De gebruikerslijst is niet beschikbaar." : "The user directory is unavailable."}</p> : null}
    {error instanceof ApiError && error.code === "MFA_REQUIRED" ? <p role="alert">{nl ? "Bevestig je authenticator en probeer opnieuw." : "Verify your authenticator and retry."}</p>
      : assigneeError ? <p role="alert">{nl ? "Deze gebruiker kan geen taken krijgen op deze locatie. Kies een ander teamlid." : "This user cannot receive tasks at this location. Choose another team member."}</p>
        : error ? <p role="alert">{errorMessage(error)}</p> : null}
    <div className="admin-filters">
      <button type="submit" className="admin-primary" disabled={pending}>{nl ? "Opslaan" : "Save task"}</button>
      <button type="button" className="admin-plain-button" disabled={pending} onClick={cancel}>{nl ? "Annuleren" : "Cancel"}</button>
      {error instanceof ApiError && error.status === 409 && <button type="button" className="admin-plain-button" onClick={refresh}>
        {nl ? "Taken opnieuw laden" : "Reload tasks"}
      </button>}
    </div>
  </form>{(error instanceof ApiError && error.code === "MFA_REQUIRED" || staff.error instanceof ApiError && staff.error.code === "MFA_REQUIRED") && <MfaRedirect />}</>;
}

