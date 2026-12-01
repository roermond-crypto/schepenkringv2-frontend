"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { CalendarLanguage, useCalendarCopy } from "./calendar-language";
import { useState } from "react";
import { errorMessage, mutation } from "../api-client";
import { appointmentLabel, calendarHref, dayIn, localFormat, scheduleZone, shiftDay, type CalendarEvents, type ScheduleLocale } from "../calendar";
import { AdminEmpty } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { AddressMarinaPicker } from "./address-marina-picker";
import { MarinaReviews } from "./marina-reviews";
import { useSession } from "./session-workspace";
import { ReferenceMetrics } from "./reference-dashboard";
import "../calendar.css";

type Dimensions = { max_length_cm?: number | null; max_beam_cm?: number | null; max_draft_cm?: number | null };
type Resource = { id: string; name: string; kind: string; capacity: number; limits: Dimensions; active: boolean; version: number };
type Space = Dimensions & { id: string; code: string; kind: string; status: string; yacht_id: string | null; version: number };
type Task = { id: string; type: string; status: string; due_at_utc: string | null; form_submission_id: string | null; appointment_id: string | null };
const spaceStates = { available: ["Available", "Beschikbaar"], occupied: ["Occupied", "Bezet"], blocked: ["Blocked", "Geblokkeerd"], maintenance: ["Maintenance", "Onderhoud"] } as const;

export function HarbourWorkspace({ locale }: { locale: ScheduleLocale }) {
  return <CalendarLanguage locale={locale}><HarbourWorkspaceContent locale={locale} /></CalendarLanguage>;
}

function HarbourWorkspaceContent({ locale }: { locale: ScheduleLocale }) {
  const nl = locale === "nl";
  const { language, t } = useCalendarCopy(locale);
  const { account, platformAdmin } = useSession();
  const scoped = account.active_context.scope_type === "location" ? account.active_context.scope_id : null;
  const route=useResourcePage("harbors","yachts");
  const recordPage=/\/(resources|spaces)\//.test(usePathname());
  const chosen=route.id ?? "";
  const setChosen=(value:string)=>route.open(value);
  const locations = useApi<{ id: string; name: string }[]>(scoped ? null : "/locations?type=marina");
  const selected = scoped || chosen;
  const manage = platformAdmin || account.capabilities.includes("resources.manage");
  return <section className="workspace-panel">
    <h2>{t("Harbour planner", "Havenplanning")}</h2>
    {!scoped && !recordPage && <ApiState error={locations.error} retry={locations.reload}>{locations.result && (
      <AddressMarinaPicker kind="marina" title={t("Marina", "Jachthaven")} locale={locale}
        locations={locations.result.data} value={chosen} onConfirm={setChosen} allowSuggestions />
    )}</ApiState>}
    {selected ? <HarbourWindow key={selected} location={selected} locale={locale} manage={manage} />
      : <p>{t("Choose a marina to see its schedule.", "Kies een jachthaven om de planning te bekijken.")}</p>}
    {platformAdmin && <MarinaReviews locale={locale} />}
  </section>;
}

function HarbourWindow({ location, locale, manage }: { location: string; locale: ScheduleLocale; manage: boolean }) {
  const nl = locale === "nl";
  const { language, t } = useCalendarCopy(locale);

  const [date, setDate] = useState(() => dayIn(new Date()));
  const [days, setDays] = useState(7);
  const scope = new URLSearchParams({ location_id: location });
  const from = days === 1 ? date : shiftDay(date, -((new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7));
  const end = shiftDay(from, days);
  const params = new URLSearchParams(scope);
  params.set("from", shiftDay(from, -1) + "T00:00:00Z");
  params.set("to", shiftDay(end, 1) + "T00:00:00Z");
  const resourceRoute=useResourcePage("harbors/"+location+"/resources","yachts");
  const spaceRoute=useResourcePage("harbors/"+location+"/spaces","yachts");
  const harborRoute=useResourcePage("harbors","yachts");
  const resources = useApi<Resource[]>("/resources?" + scope);
  const spaces = useApi<Space[]>("/location-spaces?" + scope);
  const tasks = useApi<Task[]>("/operational-tasks?" + scope);
  const bookings = useApi<CalendarEvents>("/calendar/events?" + params);
  const dateFormat = localFormat(language);
  const entries = bookings.result?.data.events.filter((item) =>
    dayIn(item.starts_at_utc) < end && dayIn(new Date(Date.parse(item.ends_at_utc) - 1)) >= from);
  const quantity = new Intl.NumberFormat(language, { style: "unit", unit: "meter", maximumFractionDigits: 2 });
  const dimensions = (value: Dimensions | undefined) => {
    const values = [[t("Length", "Lengte"), value?.max_length_cm], [t("Beam", "Breedte"), value?.max_beam_cm],
      [t("Draft", "Diepgang"), value?.max_draft_cm]] as const;
    return values.flatMap(([label, cm]) => cm == null ? [] : [label + " " + quantity.format(cm / 100)]).join(" · ");
  };
  const selectedRoute=resourceRoute.id?resourceRoute:spaceRoute.id?spaceRoute:null;
  if(selectedRoute){
    const resource=resources.result?.data.find(item=>item.id===resourceRoute.id);
    const space=spaces.result?.data.find(item=>item.id===spaceRoute.id);
    const state=resourceRoute.id?resources:spaces;
    return <ResourcePage title={resource?.name ?? space?.code ?? t("Harbour record","Havenrecord")} back={harborRoute.href(location)} edit={manage&&!selectedRoute.editing?selectedRoute.href(selectedRoute.id,true):undefined}><ApiState error={state.error} retry={state.reload}>{state.result && (resource||space ? <section className="workspace-panel">{resource?<><p>{resource.kind} · {t("Capacity","Capaciteit")}: {resource.capacity}</p><p>{dimensions(resource.limits)}</p>{manage&&selectedRoute.editing&&<ResourceCapacity item={resource} locale={locale} reload={()=>{resources.reload();selectedRoute.saved(resource.id);}}/>}</>:space?<><p>{spaceStates[space.status as keyof typeof spaceStates]?.[nl?1:0]??space.status}</p><p>{dimensions(space)}</p>{space.yacht_id&&<p>{t("Assigned yacht","Toegewezen jacht")}: {space.yacht_id}</p>}{manage&&selectedRoute.editing&&<SpaceStatus item={space} locale={locale} reload={()=>{spaces.reload();selectedRoute.saved(space.id);}}/>}</>:null}</section>:<p role="alert">{t("Record not found in this marina.","Record niet gevonden in deze jachthaven.")}</p>)}</ApiState></ResourcePage>;
  }
  return <div className="schedule">
    <ReferenceMetrics items={[
      {label:t("Resources", "Middelen"),value:resources.result?.data.length ?? "—"},
      {label:t("Berths and spaces", "Ligplaatsen"),value:spaces.result?.data.length ?? "—"},
      {label:t("Available spaces", "Beschikbare ligplaatsen"),value:spaces.result?.data.filter(item=>item.status === "available").length ?? "—"},
    ]}/>
    <FilterPanel><div className="workspace-actions schedule-filters">
      <label>{t("Planning date", "Plandatum")}<input type="date" value={date} onChange={(event) => {
        if (event.target.value) setDate(event.target.value);
      }} /></label>
      {[1, 7].map((value) => <button key={value} type="button" aria-pressed={days === value}
        onClick={() => setDays(value)}>{value === 1 ? t("Day", "Dag") : t("Week", "Week")}</button>)}
      <span>{scheduleZone}</span>
    </div></FilterPanel>
    <section className="admin-panel">
      <h3>{t("Resources and assignments", "Middelen en reserveringen")}</h3>
      <ApiState error={resources.error} retry={resources.reload}>{resources.result && (
        resources.result.data.length ? <ul className="admin-demo-list">{resources.result.data.map((item) => {
          const reserved = entries?.filter((event) => event.resources.some((reservation) => reservation.resource_id === item.id));
          return <li key={item.id} className="schedule-resource">
            <div><strong>{item.name}</strong><p>{item.kind.replaceAll("_", " ")} · {t("Capacity", "Capaciteit")} {item.capacity} · {item.active ? t("Active", "Actief") : t("Inactive", "Inactief")}</p>
              {dimensions(item.limits) && <p>{dimensions(item.limits)}</p>}
              <Link className="ns-button" href={resourceRoute.href(item.id)}>{t("View resource","Middel bekijken")}</Link>
            </div>
            <ApiState error={bookings.error} retry={bookings.reload}>{reserved && (reserved.length ?
              <ul>{reserved.map((event) => <li key={event.id}><Link href={calendarHref(locale) + "?appointment=" + event.id}>
                {dateFormat.formatRange(new Date(event.starts_at_utc), new Date(event.ends_at_utc))} · {appointmentLabel(event.appointment_type, language)}
              </Link> · {appointmentLabel(event.status, language)}</li>)}</ul>
                : <span>{t("No appointments in this period", "Geen afspraken in deze periode")}</span>)}</ApiState>
          </li>;
        })}</ul> : <AdminEmpty>{t("No resources configured.", "Geen middelen ingesteld.")}</AdminEmpty>
      )}</ApiState>
    </section>
    <section className="admin-panel">
      <h3>{t("Berths and spaces", "Ligplaatsen en ruimtes")}</h3>
      <ApiState error={spaces.error} retry={spaces.reload}>{spaces.result && (
        spaces.result.data.length ? <ul className="admin-demo-list">{spaces.result.data.map((item) => <li className="schedule-resource" key={item.id}>
          <div><strong>{item.code}</strong><p>{dimensions(item) || t("No dimensions recorded", "Geen afmetingen vastgelegd")}</p>
            {item.yacht_id && <p>{t("Assigned yacht", "Toegewezen jacht")}: {item.yacht_id}</p>}</div>
          <span>{spaceStates[item.status as keyof typeof spaceStates]?.[nl ? 1 : 0] ?? item.status}</span><Link className="ns-button" href={spaceRoute.href(item.id)}>{t("View space","Ligplaats bekijken")}</Link>
        </li>)}</ul> : <AdminEmpty>{t("No spaces configured.", "Geen ligplaatsen ingesteld.")}</AdminEmpty>
      )}</ApiState>
    </section>
    <section className="admin-panel">
      <h3>{t("Preparation tasks", "Voorbereidingstaken")}</h3>
      <Link href={`/${locale}/dashboard/planning/tasks?location=${encodeURIComponent(location)}`}>{t("Open task workspace", "Open takenoverzicht")}</Link>
      <ApiState error={tasks.error} retry={tasks.reload}>{tasks.result && (() => {
        const visible = tasks.result.data.filter((task) => !task.due_at_utc ||
          (dayIn(task.due_at_utc) >= from && dayIn(task.due_at_utc) < end));
        return visible.length ? <ul className="admin-demo-list">{visible.map((task) => <li key={task.id}>
          <strong>{task.type.replaceAll("_", " ")}</strong><span>{appointmentLabel(task.status, language)}</span>
          <span>{task.due_at_utc ? dateFormat.format(new Date(task.due_at_utc)) : t("No due date", "Geen einddatum")}</span>
          {task.appointment_id && <Link href={calendarHref(locale) + "?appointment=" + task.appointment_id}>{t("Appointment", "Afspraak")}</Link>}
        </li>)}</ul> : <AdminEmpty>{t("No preparation tasks in this period.", "Geen voorbereidingstaken in deze periode.")}</AdminEmpty>;
      })()}</ApiState>
    </section>
  </div>;
}

function ResourceCapacity({ item, locale, reload }: { item: Resource; locale: ScheduleLocale; reload: () => void }) {
  const nl = locale === "nl";
  const { language, t } = useCalendarCopy(locale);
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const [dirty,setDirty]=useState(false);
  useUnsavedChanges(dirty);
  return <form className="workspace-actions schedule-filters" onChange={()=>setDirty(true)} onSubmit={async (event) => {
    event.preventDefault();
    setPending(true); setError(undefined);
    try { await mutation("/resources/" + item.id, "PATCH", { capacity: Number(new FormData(event.currentTarget).get("capacity")) }, item.version); setDirty(false);reload(); }
    catch (failure) { setError(failure); } finally { setPending(false); }
  }}>
    <label>{t("Edit capacity", "Capaciteit wijzigen")}<input name="capacity" type="number" min="1" max="100" required defaultValue={item.capacity} /></label>
    <button disabled={pending}>{t("Save", "Opslaan")}</button>
    {error != null && <p role="alert">{errorMessage(error)}</p>}
  </form>;
}

function SpaceStatus({ item, locale, reload }: { item: Space; locale: ScheduleLocale; reload: () => void }) {
  const nl = locale === "nl";
  const { language, t } = useCalendarCopy(locale);
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const [dirty,setDirty]=useState(false);
  useUnsavedChanges(dirty);
  return <form className="workspace-actions schedule-filters" onChange={()=>setDirty(true)} onSubmit={async (event) => {
    event.preventDefault();
    setPending(true); setError(undefined);
    try { await mutation("/location-spaces/" + item.id, "PATCH", { status: new FormData(event.currentTarget).get("status") }, item.version); setDirty(false);reload(); }
    catch (failure) { setError(failure); } finally { setPending(false); }
  }}>
    <label>Status<Select name="status" defaultValue={item.status}>{Object.entries(spaceStates).map(([key, labels]) =>
      <option value={key} key={key}>{labels[nl ? 1 : 0]}</option>)}</Select></label>
    <button disabled={pending}>{t("Save", "Opslaan")}</button>
    {error != null && <p role="alert">{errorMessage(error)}</p>}
  </form>;
}
