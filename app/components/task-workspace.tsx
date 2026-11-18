"use client";

import { useRef, useState, type FormEvent } from "react";
import { Anchor, Bell, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, EyeOff, FileText, Gavel, LayoutDashboard, List, LockKeyhole, Menu, MessageSquare, Monitor, Moon, Plus, Search, Settings, Shield, Ship, Sun, Trash2, TrendingUp, TriangleAlert, UserRound, Users, X } from "lucide-react";
import "./task-workspace.css";

type Status = "Te doen" | "Bezig" | "Gedaan";
type Priority = "Laag" | "Middel" | "Hoog";
type Task = { id: string; title: string; description: string; boat: string; assignee: string; due: string; priority: Priority; status: Status; type: string; created: string };
const initial: Task[] = [
  { id: "demo-1", title: "Public appointment confirmed – Sea Glass", description: "This appointment is confirmed.\nBuyer: Taylor Demo\nEmail: taylor@example.test\nStart: 2026-11-20 09:15\nNext step: use chat to coordinate the visit.", boat: "Sea Glass", assignee: "Mara Demo", due: "2026-11-20", priority: "Middel", status: "Te doen", type: "Afspraak", created: "2026-11-15" },
  { id: "demo-2", title: "Appointment confirmed – Blue Finch", description: "Your appointment has been confirmed by the seller.\n\nDate: 2026-11-21 11:30\n\nCheck your chat for the latest updates and follow-up questions.", boat: "Blue Finch", assignee: "Elias Demo", due: "2026-11-21", priority: "Middel", status: "Gedaan", type: "Afspraak", created: "2026-11-14" },
  { id: "demo-3", title: "Public appointment request – North Current", description: "A public appointment was booked.\nBuyer: Robin Demo\nEmail: robin@example.test\nPhone: Not provided\nStart: 2026-11-16 11:30\nNotes: Please prepare the viewing checklist.", boat: "North Current", assignee: "Nora Demo", due: "2026-11-16", priority: "Middel", status: "Gedaan", type: "Afspraak", created: "2026-11-13" },
  { id: "demo-4", title: "Controleer het inspectierapport", description: "Bekijk de bevindingen en stem de vervolgstappen met de koper af.", boat: "Sea Glass", assignee: "Mara Demo", due: "2026-11-17", priority: "Hoog", status: "Bezig", type: "Inspectie", created: "2026-11-12" },
];
const viewButtons = [{ label: "Lijst", icon: List }, { label: "Bord", icon: ClipboardList }, { label: "Kalender", icon: CalendarDays }];
const statuses: Status[] = ["Te doen", "Bezig", "Gedaan"];

const dateLabel = (value: string) => new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value + "T12:00:00Z"));
const emptyTask = (): Task => ({ id: "", title: "", description: "", boat: "", assignee: "Mara Demo", due: "", priority: "Middel", status: "Te doen", type: "Algemeen", created: new Date().toISOString().slice(0, 10) });

export function TaskWorkspace() {
  const [tasks, setTasks] = useState(initial);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [type, setType] = useState("");
  const [hideDone, setHideDone] = useState(false);
  const [view, setView] = useState("Lijst");
  const [draft, setDraft] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [rules, setRules] = useState(false);
  const [ruleEnabled, setRuleEnabled] = useState(true);
  const [notice, setNotice] = useState("");
  const [month, setMonth] = useState("2026-11");
  const [day, setDay] = useState("");
  const [dragging, setDragging] = useState<string | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const modal = useRef<HTMLDivElement>(null);
  const today = new Date().toISOString().slice(0, 10);
  const activeTasks = tasks.filter(task => task.status !== "Gedaan");
  const stats = [{ icon: ClipboardList, label: "Actieve taken", value: activeTasks.length }, { icon: TriangleAlert, label: "Prioriteit hoog", value: activeTasks.filter(task => task.priority === "Hoog").length }, { icon: CheckCircle2, label: "Voltooide items", value: tasks.filter(task => task.status === "Gedaan").length }];
  const completedToday = tasks.filter(task => task.status === "Gedaan" && task.created === today).length;
  const efficiency = tasks.filter(task => task.created === today).length ? Math.round(completedToday / tasks.filter(task => task.created === today).length * 100) : 0;
  const filtered = tasks.filter(task => (!status || task.status === status) && (!priority || task.priority === priority) && (!type || task.type === type) && (!hideDone || task.status !== "Gedaan") && `${task.title} ${task.description} ${task.boat} ${task.assignee}`.toLowerCase().includes(query.trim().toLowerCase()));
  const monthStart = new Date(month + "-01T12:00:00Z");
  const monthDays = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0)).getUTCDate();
  const offset = (monthStart.getUTCDay() + 6) % 7;

  function showModal(open: () => void) {
    returnFocus.current = document.activeElement as HTMLElement;
    open();
    window.setTimeout(() => modal.current?.querySelector<HTMLElement>("input,button,select")?.focus(), 0);
  }
  function closeModal() {
    setDraft(null); setDeleting(null); setRules(false);
    window.setTimeout(() => returnFocus.current?.focus(), 0);
  }
  function updateStatus(id: string, next: Status) {
    setTasks(current => current.map(task => task.id === id ? { ...task, status: next } : task));
    setNotice(`Taak bijgewerkt: ${next}.`);
  }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!draft?.title.trim() || !draft.due) return;
    const task = { ...draft, title: draft.title.trim(), id: draft.id || crypto.randomUUID() };
    setTasks(current => draft.id ? current.map(item => item.id === draft.id ? task : item) : [task, ...current]);
    setNotice(draft.id ? "Voorbeeldtaak bijgewerkt." : "Voorbeeldtaak aangemaakt.");
    setQuery(""); setStatus(""); setPriority(""); setType(""); setHideDone(false);
    closeModal();
  }
  function card(task: Task) {
    const overdue = task.due < today && task.status !== "Gedaan";
    return <article key={task.id} className="task-card" draggable={view === "Bord"} onDragStart={() => setDragging(task.id)} onDragEnd={() => setDragging(null)}>
      <span className={`task-icon ${task.priority === "Hoog" ? "task-high" : ""}`}>{task.priority === "Hoog" ? <TriangleAlert size={18} /> : <Shield size={17} />}</span>
      <div className="task-copy">
        <div className="task-card-title"><button type="button" onClick={() => showModal(() => setDraft({ ...task }))}>{task.title}</button><span className={`task-badge priority-${task.priority.toLowerCase()}`}>{task.priority}</span><span className={`task-badge state-${task.status.toLowerCase().replace(" ", "-")}`}>{task.status}</span></div>
        <p className="task-description">{task.description}</p>
        <p className="task-boat"><FileText size={14} />{task.boat || "Geen boot gekoppeld"}</p>
        <div className="task-card-meta"><span>Aangemaakt door: {task.assignee}</span><span className={overdue ? "task-overdue" : ""}><CalendarDays size={14} />Vervalt: {dateLabel(task.due)}{overdue ? " (TE LAAT)" : ""}</span></div>
      </div>
      <div className="task-card-actions">
        {view === "Bord" && <label className="task-board-status">Status van {task.title}<select value={task.status} onChange={event => updateStatus(task.id, event.target.value as Status)}>{statuses.map(value => <option key={value}>{value}</option>)}</select></label>}
        <button type="button" className={task.status === "Gedaan" ? "task-reopen" : "task-complete"} onClick={() => updateStatus(task.id, task.status === "Gedaan" ? "Te doen" : "Gedaan")}><CheckCircle2 size={15} />{task.status === "Gedaan" ? "Opnieuw openen" : "Markeer als gedaan"}</button>
        <button type="button" className="task-delete" aria-label={`Verwijder ${task.title}`} onClick={() => showModal(() => setDeleting(task))}><Trash2 size={15} /></button>
      </div>
    </article>;
  }

  return <div className="task-workspace">
    <div className="task-main">
      <section className="task-toolbar">
        <div><h1>Taakoverzicht</h1><p>Vlootbeheer en aansturing</p></div>
        <div className="task-controls"><label className="task-search"><Search size={15} /><input aria-label="Zoek taken" placeholder="ZOEK TAKEN..." value={query} onChange={event => setQuery(event.target.value)} /></label><div className="task-view-controls" role="group" aria-label="Taakweergave">{viewButtons.map(({label, icon: Icon}) => <button key={String(label)} type="button" aria-pressed={view === label} onClick={() => { setView(String(label)); setDay(""); }}><Icon size={16} />{String(label)}</button>)}</div><button type="button" className="task-primary" onClick={() => showModal(() => setDraft(emptyTask()))}><Plus size={17} />NIEUWE TAAK</button><button type="button" className="task-rules-button" onClick={() => showModal(() => setRules(true))}><CalendarDays size={16} />AUTOMATION RULES</button></div>
      </section>
      <div className="task-stats">{[...stats, {icon: TrendingUp, label: "Efficiëntie van vandaag", value: efficiency + "%"}].map(({icon: Icon, label, value}, index) => <article key={String(label)}><span className={`task-stat-icon stat-${index}`}><Icon size={19} /></span><div><p>{String(label)}</p><strong>{String(value)}</strong></div></article>)}</div>
      <div className="task-filterbar">
        <label>Status:<select aria-label="Filter status" value={status} onChange={event => setStatus(event.target.value)}><option value="">Alle statussen</option>{statuses.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Prioriteit:<select aria-label="Filter prioriteit" value={priority} onChange={event => setPriority(event.target.value)}><option value="">Alle prioriteiten</option>{["Laag", "Middel", "Hoog"].map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Type:<select aria-label="Filter type" value={type} onChange={event => setType(event.target.value)}><option value="">Alle types</option>{["Algemeen", "Afspraak", "Inspectie"].map(value => <option key={value}>{value}</option>)}</select></label>
        <button type="button" className={hideDone ? "task-filter-active" : ""} aria-pressed={hideDone} onClick={() => setHideDone(!hideDone)}><EyeOff size={16} />{hideDone ? "Voltooide tonen" : "Voltooide verbergen"}</button>
      </div>
      <p className="task-feedback" role="status">{notice}</p>
      {view === "Lijst" && <div className="task-list">{filtered.map(card)}</div>}
      {view === "Bord" && <div className="task-board">{statuses.map(column => <section key={column} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (dragging) updateStatus(dragging, column); setDragging(null); }}><h2>{column}<span>{filtered.filter(task => task.status === column).length}</span></h2>{filtered.filter(task => task.status === column).map(card)}<label className="task-board-status">Taak verplaatsen<select aria-label={`Verplaats taak naar ${column}`} value="" onChange={event => { if (event.target.value) updateStatus(event.target.value, column); }}><option value="">Kies een taak...</option>{filtered.filter(task => task.status !== column).map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label></section>)}</div>}
      {view === "Kalender" && <section className="task-calendar">
        <div className="task-calendar-heading"><h2>{new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" }).format(monthStart)}</h2><div>{[-1, 1].map(direction => <button type="button" key={direction} aria-label={direction === -1 ? "Vorige maand" : "Volgende maand"} onClick={() => { const next = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + direction, 1)); setMonth(next.toISOString().slice(0, 7)); setDay(""); }}>{direction === -1 ? <ChevronLeft size={19} /> : <ChevronRight size={19} />}</button>)}</div></div>
        <div className="task-calendar-grid">{["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"].map(value => <strong key={value}>{value}</strong>)}{Array.from({ length: offset + monthDays }, (_, index) => { const date = month + "-" + String(index - offset + 1).padStart(2, "0"); const count = filtered.filter(task => task.due === date).length; return index < offset ? <span key={index} /> : <button type="button" key={index} aria-label={`${date}, ${count} taken`} aria-pressed={day === date} onClick={() => setDay(day === date ? "" : date)}>{index - offset + 1}{count > 0 && <span>{count} taken</span>}</button>; })}</div>
        <div className="task-list">{filtered.filter(task => day ? task.due === day : task.due.startsWith(month)).map(card)}</div>
      </section>}
      {filtered.length === 0 && <div className="task-empty"><ClipboardList size={28} /><h2>Geen taken gevonden</h2><p>Pas je zoekopdracht of filters aan.</p><button type="button" onClick={() => { setQuery(""); setStatus(""); setPriority(""); setType(""); setHideDone(false); }}>Filters wissen</button></div>}
    </div>
    {(draft || deleting || rules) && <div className="task-modal-backdrop" onClick={event => { if (event.target === event.currentTarget) closeModal(); }}>
      <div className="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-dialog-title" ref={modal} onKeyDown={event => {
        if (event.key === "Escape") closeModal();
        if (event.key !== "Tab") return;
        const focusable = Array.from(modal.current?.querySelectorAll<HTMLElement>("button,input,select,textarea") ?? []);
        const first = focusable[0], last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}>
        <div className="task-modal-heading"><h2 id="task-dialog-title">{draft ? draft.id ? "Taak bewerken" : "Nieuwe taak" : deleting ? "Taak verwijderen?" : "Automation rules"}</h2><button type="button" aria-label="Sluiten" onClick={closeModal}><X size={20} /></button></div>
        {draft && <form onSubmit={save} className="task-form">
          <label>Titel<input required value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
          <label>Beschrijving<textarea rows={4} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} /></label>
          <div className="task-form-grid">
            <label>Boot<input value={draft.boat} onChange={event => setDraft({ ...draft, boat: event.target.value })} /></label>
            <label>Toewijzen aan<select value={draft.assignee} onChange={event => setDraft({ ...draft, assignee: event.target.value })}>{["Mara Demo", "Elias Demo", "Nora Demo"].map(value => <option key={value}>{value}</option>)}</select></label>
            <label>Vervaldatum<input type="date" required value={draft.due} onChange={event => setDraft({ ...draft, due: event.target.value })} /></label>
            <label>Prioriteit<select value={draft.priority} onChange={event => setDraft({ ...draft, priority: event.target.value as Priority })}>{["Laag", "Middel", "Hoog"].map(value => <option key={value}>{value}</option>)}</select></label>
            <label>Status<select value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as Status })}>{statuses.map(value => <option key={value}>{value}</option>)}</select></label>
            <label>Type<select value={draft.type} onChange={event => setDraft({ ...draft, type: event.target.value })}>{["Algemeen", "Afspraak", "Inspectie"].map(value => <option key={value}>{value}</option>)}</select></label>
          </div>
          <p>Fictieve gegevens. Wijzigingen vervallen bij herladen.</p><button type="submit" className="task-primary">Taak opslaan</button>
        </form>}
        {deleting && <div className="task-confirm"><p>Verwijder “{deleting.title}” uit dit voorbeeld?</p><div><button type="button" onClick={closeModal}>Annuleren</button><button type="button" className="task-danger" onClick={() => { setTasks(current => current.filter(task => task.id !== deleting.id)); setNotice("Voorbeeldtaak verwijderd."); closeModal(); }}>Verwijderen</button></div></div>}
        {rules && <div className="task-rules"><label><input type="checkbox" checked={ruleEnabled} onChange={event => setRuleEnabled(event.target.checked)} />Maak een taak bij een bevestigde afspraak</label><p>Voorbeeldregel: maak een taak “Afspraak voorbereiden” voor Mara Demo met prioriteit Middel.</p><button type="button" className="task-primary" disabled={!ruleEnabled} onClick={() => {
          setTasks(current => [{ ...emptyTask(), id: crypto.randomUUID(), title: "Afspraak voorbereiden – demo", description: "Deze voorbeeldtaak is gemaakt door de testregel.", type: "Afspraak", due: today, boat: "Sea Glass" }, ...current]); setNotice("Testregel uitgevoerd: voorbeeldtaak aangemaakt."); closeModal();
        }}>Regel testen</button><p>De regel werkt uitsluitend in dit voorbeeld.</p></div>}
      </div>
    </div>}
  </div>;
}

