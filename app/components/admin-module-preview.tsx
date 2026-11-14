"use client";

import { Activity, ArrowDownUp, ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, FileText, Inbox, LayoutGrid, MessageSquare, Plus, Search, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { demoActivity, demoAppointments, demoConversations, demoPanels, demoTables, type DemoRow } from "../admin-demo-records";
import { type AdminView, type AdminViewKey } from "../admin-preview-data";
import { liveSite, routes } from "../content";

function EmptyContent({ title = "No matching sample records", description = "Try a different search or filter." }: { title?: string; description?: string }) {
  return <div className="admin-empty"><Inbox size={25} aria-hidden="true" /><h3>{title}</h3><p>{description}</p></div>;
}

function PreviewAction({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="admin-action">
      <button type="button" className="admin-primary" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><Plus size={16} aria-hidden="true" />{label}</button>
      <p id={id} className="admin-action-note" role="status" hidden={!open}>Use the live dashboard to make changes.</p>
    </div>
  );
}

function Filters({ view, query, onQuery, selected, onSelect, counts }: {
  view: AdminView; query?: string; onQuery?: (value: string) => void; selected?: string;
  onSelect: (value: string) => void; counts?: Record<string, number>;
}) {
  if (!view.search && !view.options) return null;
  return (
    <div className="admin-filters">
      {view.search && <label className="admin-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label={view.search} placeholder={view.search + "…"} value={query ?? ""} onChange={event => onQuery?.(event.target.value)} /></label>}
      {view.options && (view.filterStyle ? (
        <div className={view.filterStyle === "summary" ? "admin-filter-summary" : "admin-segments"} role="group" aria-label="Preview categories">
          {view.options.map(option => <button key={option} type="button" aria-pressed={selected === option} onClick={() => onSelect(option)}>
            {view.filterStyle === "summary" && <strong>{counts?.[option] ?? 0}</strong>}{option}
          </button>)}
        </div>
      ) : <select aria-label="Filter preview by category" value={selected} onChange={event => onSelect(event.target.value)}>{view.options.map(option => <option key={option}>{option}</option>)}</select>)}
    </div>
  );
}

function TablePreview({ viewKey, view }: { viewKey: AdminViewKey; view: AdminView }) {
  const columns = view.columns ?? [];
  const dataColumns = columns.filter(column => column !== "Actions");
  const hasActions = dataColumns.length < columns.length;
  const [rows, setRows] = useState(() => demoTables[viewKey] ?? []);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(view.options?.[0]);
  const [sort, setSort] = useState<{ column: number; direction: 1 | -1 }>();
  const [draft, setDraft] = useState<DemoRow | null>(null);
  const [notice, setNotice] = useState("");
  const counts = Object.fromEntries((view.options ?? []).map(option => [option, rows.filter(row => row.categories.includes(option)).length]));
  const visibleRows = rows.filter(row =>
    (!category || category.startsWith("All ") || row.categories.includes(category)) &&
    row.cells.some(cell => cell.toLowerCase().includes(query.trim().toLowerCase())),
  );
  if (sort) visibleRows.sort((left, right) => (left.cells[sort.column] ?? "").localeCompare(right.cells[sort.column] ?? "", undefined, { numeric: true }) * sort.direction);

  return (
    <>
      <Filters view={view} query={query} onQuery={value => { setQuery(value); setNotice(""); }} selected={category} onSelect={value => { setCategory(value); setNotice(""); }} counts={counts} />
      <div className="admin-record-tools">
        <p role="status">{notice || `${visibleRows.length} sample ${visibleRows.length === 1 ? "record" : "records"}`}</p>
        {view.action && <button type="button" className="admin-primary" onClick={() => setDraft({ id: "", cells: dataColumns.map(() => ""), categories: [] })}><Plus size={16} aria-hidden="true" />{view.action}</button>}
      </div>
      {draft && (
        <form className="admin-panel admin-record-editor" onSubmit={event => {
          event.preventDefault();
          const categoryOptions = view.options?.filter(option => !option.startsWith("All ")) ?? [];
          const categories = categoryOptions.filter(option => draft.cells.some(value => value.toLowerCase() === option.toLowerCase()));
          const updated = { ...draft, id: draft.id || crypto.randomUUID(), categories: categories.length ? categories : draft.categories.length ? draft.categories : category ? [category] : [] };
          setRows(current => draft.id ? current.map(row => row.id === draft.id ? updated : row) : [...current, updated]);
          setQuery("");
          if (category && !category.startsWith("All ") && !updated.categories.includes(category)) setCategory(updated.categories[0]);
          setNotice(draft.id ? "Sample record updated." : "Sample record added.");
          setDraft(null);
        }}>
          <h2>{draft.id ? "Edit sample record" : "Add sample record"}</h2>
          <div className="admin-editor-fields">
            {dataColumns.map((column, index) => (
              <label key={column}>{column}<input value={draft.cells[index] ?? ""} required={index === 0} onChange={event => setDraft({
                ...draft, cells: draft.cells.map((cell, position) => position === index ? event.target.value : cell),
              })} /></label>
            ))}
          </div>
          <div className="button-group"><button type="submit" className="admin-primary">Save sample</button><button type="button" className="admin-plain-button" onClick={() => setDraft(null)}>Cancel</button></div>
        </form>
      )}
      <div className="admin-panel admin-table-wrap" tabIndex={0} role="region" aria-label={view.label + " table"}>
        <table className="admin-table">
          <thead><tr>{dataColumns.map((column, index) => (
            <th key={column} scope="col" aria-sort={sort?.column === index ? sort.direction === 1 ? "ascending" : "descending" : undefined}>
              <button type="button" onClick={() => setSort({ column: index, direction: sort?.column === index && sort.direction === 1 ? -1 : 1 })}>{column}<ArrowDownUp size={12} aria-hidden="true" /></button>
            </th>
          ))}{hasActions && <th scope="col">{columns.at(-1)}</th>}</tr></thead>
          <tbody>
            {visibleRows.map(row => <tr key={row.id}>
              {dataColumns.map((column, index) => (
                <td key={column}>{index === 0 ? <button className="admin-row-link" type="button" onClick={() => setDraft(row)}>{row.cells[index] || "—"}</button>
                  : /status|level/i.test(column) ? <span className="admin-status">{row.cells[index] || "—"}</span> : row.cells[index] || "—"}</td>
              ))}
              {hasActions && <td><button className="admin-plain-button" type="button" aria-label={`Edit ${row.cells[0]}`} onClick={() => setDraft(row)}>Edit</button></td>}
            </tr>)}
            {visibleRows.length === 0 && <tr><td colSpan={columns.length}><EmptyContent /></td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthFormat = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });

function SchedulePreview() {
  const [list, setList] = useState(false);
  const [month, setMonth] = useState<Date | null>(null);
  const [demoMonth, setDemoMonth] = useState<number>();
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [addedEvents, setAddedEvents] = useState<(typeof demoAppointments[number] & { month: number })[]>([]);
  useEffect(() => {
    const now = new Date();
    const firstDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    setMonth(firstDay);
    setDemoMonth(firstDay.getTime());
  }, []);
  if (!month) return <div className="admin-panel"><EmptyContent title="Calendar" description="The calendar opens with the current month." /></div>;
  const year = month.getUTCFullYear();
  const monthIndex = month.getUTCMonth();
  const offset = (month.getUTCDay() + 6) % 7;
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const appointments = [...(month.getTime() === demoMonth ? demoAppointments : []), ...addedEvents.filter(event => event.month === month.getTime())];
  const displayed = selectedDay && !list ? appointments.filter(event => event.day === selectedDay) : appointments;
  function changeMonth(offset: number) {
    setMonth(new Date(Date.UTC(year, monthIndex + offset, 1)));
    setSelectedDay(null);
    setAdding(false);
  }
  return (
    <>
    <div className="admin-snapshots admin-calendar-summary" aria-label="Appointment summary">
      {[["Appointments this month", appointments.length], ["Viewings", appointments.filter(event => event.title.includes("viewing")).length], ["Test sails", appointments.filter(event => event.title.includes("sail")).length]].map(([label, count]) => <div key={label}><span>{label}</span><strong>{count}</strong></div>)}
    </div>
    <div className="admin-panel admin-calendar">
      <div className="admin-calendar-tools">
        <div className="admin-segments" role="group" aria-label="Schedule view">
          <button type="button" aria-pressed={!list} onClick={() => setList(false)}>Master calendar</button>
          <button type="button" aria-pressed={list} onClick={() => setList(true)}>List view</button>
        </div>
        <div className="admin-month-control">
          <button className="admin-icon-button" type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ArrowLeft size={17} /></button>
          <strong aria-live="polite">{monthFormat.format(month)}</strong>
          <button className="admin-icon-button" type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ArrowRight size={17} /></button>
        </div>
        <button type="button" className="admin-primary" onClick={() => setAdding(!adding)} aria-expanded={adding}><Plus size={16} aria-hidden="true" />New appointment</button>
      </div>
      {adding && <form className="admin-record-editor admin-appointment-form" onSubmit={event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const appointment = { title: String(values.get("title")).trim(), day: Number(values.get("day")), time: String(values.get("time")), place: String(values.get("place")).trim(), month: month.getTime() };
        if (!appointment.title) return;
        setAddedEvents(current => [...current, appointment]);
        setSelectedDay(null);
        setAdding(false);
      }}>
        <div className="admin-editor-fields">
          <label>Appointment<input name="title" required /></label>
          <label>Day<input name="day" type="number" min={1} max={lastDay} required /></label>
          <label>Time<input name="time" type="time" required /></label>
          <label>Location<input name="place" required /></label>
        </div>
        <button className="admin-primary" type="submit">Save sample appointment</button>
      </form>}
      {!list && (
        <div className="admin-calendar-grid" aria-label={monthFormat.format(month)}>
          {weekDays.map(day => <strong key={day}>{day}</strong>)}
          {Array.from({ length: offset + lastDay }, (_, index) => {
            const day = index - offset + 1;
            const event = appointments.find(appointment => appointment.day === day);
            return event
              ? <button key={index} type="button" aria-label={`${day}: ${event.title}`} aria-pressed={selectedDay === day} onClick={() => setSelectedDay(selectedDay === day ? null : day)}>{day}<span>{event.title}</span></button>
              : <span key={index}>{day > 0 ? day : ""}</span>;
          })}
        </div>
      )}
      {displayed.length ? <ul className="admin-demo-list admin-appointments">
        {displayed.map((event, index) => <li key={index}><strong>{event.title}</strong><span>{event.day} {monthFormat.format(month)} · {event.time} · {event.place}</span></li>)}
      </ul> : <EmptyContent title="No sample appointments" description="Try the month you started on." />}
    </div>
    </>
  );
}

function ChatPreview({ options }: { options: readonly string[] }) {
  const [status, setStatus] = useState("Open");
  const [channel, setChannel] = useState("All");
  const [query, setQuery] = useState("");
  const [conversations, setConversations] = useState(demoConversations);
  const [selected, setSelected] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [composing, setComposing] = useState(false);
  const visible = conversations.filter(item =>
    (status === "All" || item.resolved === (status === "Resolved")) &&
    (channel === "All" || item.channel === channel || (channel === "Unread" && item.unread) || (channel === "Resolved" && item.resolved) || (channel === "Assigned to me" && item.assigned)) &&
    `${item.name} ${item.subject}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const conversation = conversations.find(item => item.id === selected);
  return (
    <div className="admin-chat">
      <section className="admin-chat-inbox" aria-labelledby="chat-title">
        <div className="admin-chat-heading"><div><h1 id="chat-title">Messages</h1><p>Conversations and notifications</p></div><button type="button" className="admin-primary" aria-expanded={composing} onClick={() => setComposing(!composing)}><Plus size={16} aria-hidden="true" />New conversation</button></div>
        {composing && <form className="admin-record-editor" onSubmit={event => {
          event.preventDefault();
          const subject = String(new FormData(event.currentTarget).get("subject")).trim();
          if (!subject) return;
          const id = crypto.randomUUID();
          setConversations(current => [{ id, subject, name: "Demo contact", channel: "Chat", resolved: false, unread: false, assigned: true, messages: [] }, ...current]);
          setSelected(id);
          setReply("");
          setQuery("");
          setStatus("Open");
          setChannel("All");
          setComposing(false);
        }}><div className="admin-editor-fields"><label>Sample subject<input name="subject" required /></label></div><button type="submit" className="admin-primary">Create sample conversation</button></form>}
        <label className="admin-search"><Search size={17} aria-hidden="true" /><input aria-label="Search conversations" type="search" placeholder="Search conversations…" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <div className="admin-segments" role="group" aria-label="Conversation status">
          {["Open", "Resolved", "All"].map(option => <button key={option} type="button" aria-pressed={status === option} onClick={() => setStatus(option)}>{option}</button>)}
        </div>
        <div className="admin-chat-filters" role="group" aria-label="Conversation type">
          {options.map(option => <button key={option} type="button" aria-pressed={channel === option} onClick={() => { setChannel(option); if (option === "Resolved") setStatus("Resolved"); }}>{option}</button>)}
        </div>
        <ul className="admin-conversation-list" aria-label="Sample conversations">
          {visible.map(item => <li key={item.id}><button type="button" aria-pressed={selected === item.id} onClick={() => {
            setSelected(item.id);
            setReply("");
            setConversations(current => current.map(entry => entry.id === item.id ? { ...entry, unread: false } : entry));
          }}><strong>{item.subject}</strong><span>{item.name} · {item.channel}{item.unread ? " · Unread" : ""}</span></button></li>)}
        </ul>
        {visible.length === 0 && <p className="admin-chat-note">No conversations match these filters.</p>}
      </section>
      {conversation ? <section className="admin-thread" aria-label="Selected conversation">
        <div><h2>{conversation.subject}</h2><p>{conversation.name} · {conversation.channel}</p></div>
        <ul className="admin-thread-messages" aria-live="polite">
          {conversation.messages.map((message, index) => <li key={index}>{message}</li>)}
        </ul>
        <form className="admin-reply" onSubmit={event => {
          event.preventDefault();
          if (!reply.trim()) return;
          setConversations(current => current.map(item => item.id === selected ? { ...item, messages: [...item.messages, reply.trim()] } : item));
          setReply("");
        }}>
          <input aria-label="Sample reply" placeholder="Write a sample reply…" value={reply} onChange={event => setReply(event.target.value)} />
          <button type="submit" className="admin-primary" disabled={!reply.trim()}>Add reply</button>
        </form>
      </section> : <section className="admin-chat-detail">
        <span><MessageSquare size={28} aria-hidden="true" /></span>
        <h2>Select a conversation</h2><p>Conversation messages, contract status, and details appear here.</p>
      </section>}
    </div>
  );
}

function ProfilePreview() {
  const [name, setName] = useState("Mara Demo");
  const [email, setEmail] = useState("mara@example.test");
  const [address, setAddress] = useState("Breakwater Point, Demo District");
  const [savedName, setSavedName] = useState(name);
  const [saved, setSaved] = useState(false);
  return (
    <div className="admin-profile">
      <section className="admin-panel"><UserRound size={29} aria-hidden="true" /><h2>{savedName}</h2><p>Sample administrator</p></section>
      <form className="admin-panel admin-profile-fields" onSubmit={event => { event.preventDefault(); setSavedName(name.trim() || "Mara Demo"); setSaved(true); }}>
        <h2>Personal information</h2>
        <label>Full name<input value={name} required onChange={event => { setName(event.target.value); setSaved(false); }} /></label>
        <label>Email address<input type="email" value={email} required onChange={event => { setEmail(event.target.value); setSaved(false); }} /></label>
        <label>Address<input value={address} onChange={event => { setAddress(event.target.value); setSaved(false); }} /></label>
        <button className="admin-primary" type="submit">Save sample profile</button>
        {saved && <p role="status">Sample profile updated.</p>}
        <a className="admin-inline-link" href={`${liveSite}/en/dashboard/account`}>Open live account settings <ArrowUpRight size={16} aria-hidden="true" /></a>
      </form>
    </div>
  );
}

const marketingPages = [
  { label: "Homepage", href: routes.home, en: "Buy and sell with confidence", nl: "Koop en verkoop met vertrouwen" },
  { label: "Buying", href: routes.buy, en: "Find your next yacht", nl: "Vind je volgende jacht" },
  { label: "Selling", href: routes.sell, en: "Get your yacht ready to sell", nl: "Maak je jacht klaar voor verkoop" },
];

function MarketingPreview() {
  const [selected, setSelected] = useState(0);
  const [locale, setLocale] = useState<"nl" | "en">("nl");
  const [headlines, setHeadlines] = useState<Record<string, string>>({});
  const page = marketingPages[selected];
  const previewUrl = locale === "en" ? liveSite + page.href.replace(/^\/nl/, "/en") : page.href;
  return (
    <div className="admin-panel admin-marketing">
      <div className="admin-filters">
        <label>Page <select aria-label="Page" value={selected} onChange={(event) => setSelected(Number(event.target.value))}>{marketingPages.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}</select></label>
        <label>Content locale <select aria-label="Content locale" value={locale} onChange={(event) => setLocale(event.target.value === "en" ? "en" : "nl")}><option value="nl">Dutch</option><option value="en">English</option></select></label>
        <Link className="admin-primary" href={previewUrl}>Preview page <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      <div className="admin-marketing-sample">
        <label>Sample headline<input value={headlines[page.label + locale] ?? page[locale]} onChange={event => setHeadlines({ ...headlines, [page.label + locale]: event.target.value })} /></label>
        <div className="admin-marketing-headline"><span>{page.label} preview</span><h2>{headlines[page.label + locale] ?? page[locale]}</h2></div>
      </div>
    </div>
  );
}

function TimelinePreview({ view }: { view: AdminView }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(view.options?.[0]);
  const events = demoActivity.filter(event =>
    (!category || category === "All activity" || event.category === category) &&
    `${event.title} ${event.description}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return <>
    <Filters view={view} query={query} onQuery={setQuery} selected={category} onSelect={setCategory} />
    <section className="admin-panel">
      <h2><Activity size={18} aria-hidden="true" />Activity timeline</h2>
      {events.length ? <ul className="admin-demo-list">{events.map(event => <li key={event.id}><strong>{event.title}</strong><span>{event.description} · {event.category}</span></li>)}</ul> : <EmptyContent />}
    </section>
  </>;
}

function CardsPreview({ view }: { view: AdminView }) {
  const [locale, setLocale] = useState(view.options?.[0]);
  const [expanded, setExpanded] = useState<string>();
  return <>
    <Filters view={view} selected={locale} onSelect={setLocale} />
    <div className="admin-module-grid">
      {(view.items ?? []).map(item => {
        const sample = demoPanels[item] ?? [[locale ?? "English", "Sample document · Version 1.2"]];
        return (
        <section key={item} className="admin-panel">
          <h2>{view.kind === "settings" ? <Settings size={18} aria-hidden="true" /> : <FileText size={18} aria-hidden="true" />}{item}</h2>
          {locale ? <p>{locale} · {locale === "German" ? "Draft" : "Ready for review"}</p> : null}
          {sample.length > 1 && <button className="admin-plain-button admin-card-toggle" type="button" aria-expanded={expanded === item} onClick={() => setExpanded(expanded === item ? undefined : item)}>
            {expanded === item ? "Hide sample details" : "View sample details"}
          </button>}
          <ul className="admin-demo-list">
            {(expanded === item ? sample : sample.slice(0, 1)).map(([label, value]) => <li key={label}><strong>{label}</strong><span>{value}</span></li>)}
          </ul>
        </section>
        );
      })}
    </div>
  </>;
}

function ModuleContent({ viewKey, view }: { viewKey: AdminViewKey; view: AdminView }) {
  switch (view.kind) {
    case "table": return <TablePreview viewKey={viewKey} view={view} />;
    case "calendar": return <SchedulePreview />;
    case "profile": return <ProfilePreview />;
    case "marketing": return <MarketingPreview />;
    case "timeline": return <TimelinePreview view={view} />;
    case "settings":
    case "cards": return <CardsPreview view={view} />;
    default: return null;
  }
}

export function AdminModulePreview({ viewKey, view }: { viewKey: AdminViewKey; view: AdminView }) {
  if (view.kind === "chat") return <ChatPreview options={view.options ?? []} />;
  const Icon = view.kind === "calendar" ? CalendarDays : LayoutGrid;
  return (
    <div className={`admin-page admin-module admin-module-${view.kind}`}>
      <section className="admin-module-heading" aria-labelledby="module-title">
        <div><p><Icon size={15} aria-hidden="true" />{view.label}</p><h1 id="module-title">{view.title}</h1><span>{view.description}</span></div>
        {view.action && view.kind !== "table" && view.kind !== "calendar" && <PreviewAction label={view.action} />}
      </section>
      <ModuleContent viewKey={viewKey} view={view} />
    </div>
  );
}
