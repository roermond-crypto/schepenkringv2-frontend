"use client";

import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSectionRouter as useRouter } from "./parent-section";
import { useEffect, useState } from "react";
import { appointmentLabel, dayIn, isRecordId, scheduleZone, shiftDay, type CalendarEvents, type ScheduleLocale } from "../calendar";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { AppointmentDialog } from "./appointment-dialog";
import { NewAppointment } from "./new-appointment";
import { useSession } from "./session-workspace";
import { CaseAgenda, ViewingFlow } from "./viewing-flow";
import { ViewingRequests } from "./viewing-requests";
import { ReferenceMetrics } from "./reference-dashboard";
import { CountCards } from "./workspace-insights";
import { PageActions } from "./workspace-page-heading";
import "../calendar.css";

type Mode = "day" | "week" | "month" | "agenda";
const modes: [Mode, string, string][] = [["day", "Day", "Dag"], ["week", "Week", "Week"], ["month", "Month", "Maand"], ["agenda", "Agenda", "Agenda"]];
const services = ["viewing", "sea_trial", "inspection", "handover", "harbour_service", "call"];
const states = ["hold", "pending_approval", "confirmed", "completed", "no_show"];

export function AdminSchedule({ locale }: { locale: ScheduleLocale }) {
  const params = useSearchParams();
  const appointment = params.get("appointment");
  const caseId = params.get("case");
  const listing = params.get("listing");
  const request = params.get("request");
  const requestedDate = params.get("date") ?? "";
  const requestedView = params.get("view");
  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && Number.isFinite(Date.parse(requestedDate + "T12:00:00Z")) && new Date(requestedDate + "T12:00:00Z").toISOString().slice(0, 10) === requestedDate ? requestedDate : undefined;
  const initialMode = modes.find(([value]) => value === requestedView)?.[0];
  return <Schedule key={params.toString()} locale={locale} linked={isRecordId(appointment) ? appointment : undefined}
    caseId={isRecordId(caseId) ? caseId : undefined} listingId={isRecordId(listing) ? listing : undefined}
    requestId={isRecordId(request) ? request : undefined} initialDate={initialDate} initialMode={initialMode} />;
}

function Schedule({ locale, linked, caseId, listingId, requestId, initialDate, initialMode }: { locale: ScheduleLocale; linked?: string; caseId?: string; listingId?: string; requestId?: string; initialDate?: string; initialMode?: Mode }) {
  const nl = locale === "nl";
  const { account, platformAdmin } = useSession();
  const active = account.active_context;
  const [mode, setMode] = useState<Mode>(initialMode ?? "week");
  const today = dayIn(new Date());
  const [date, setDate] = useState(initialDate ?? today);
  const [dayFilter, setDayFilter] = useState("");
  const [location, setLocation] = useState("");
  const [service, setService] = useState("");
  const [status, setStatus] = useState("");
  const [yacht, setYacht] = useState("");
  const [staff, setStaff] = useState("");
  const router = useRouter();
  const openAppointment = (id: string) => router.push(`/${locale}/dashboard/planning/appointments/${id}`);
  useEffect(() => {if (linked) router.replace(`/${locale}/dashboard/planning/appointments/${linked}`);}, [linked, locale, router]);
  const locations = useApi<{ id: string; name: string }[]>((platformAdmin || account.capabilities.includes("locations.view")) && active.scope_type !== "location" ? "/locations?type=marina" : null);
  const monthStart = date.slice(0, 7) + "-01";
  const weekday = (value: string) => (new Date(value + "T00:00:00Z").getUTCDay() + 6) % 7;
  const nextMonth = (value: string, delta: number) => {
    const [year, month] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1 + delta, 1)).toISOString().slice(0, 10);
  };
  const start = mode === "month" ? shiftDay(monthStart, -weekday(monthStart)) : mode === "week" ? shiftDay(date, -weekday(date)) : date;
  const end = mode === "month" ? shiftDay(nextMonth(date, 1), (7 - weekday(nextMonth(date, 1))) % 7)
    : shiftDay(start, mode === "week" ? 7 : mode === "day" ? 1 : 31);
  const query = new URLSearchParams({
    from: shiftDay(start, -1) + "T00:00:00Z",
    to: shiftDay(end, 1) + "T00:00:00Z",
  });
  const scopedLocation = active.scope_type === "location" ? active.scope_id : location;
  if (scopedLocation) query.set("location_id", scopedLocation);
  else if (active.scope_type === "organization" && active.scope_id) query.set("organization_id", active.scope_id);
  const state = useApi<CalendarEvents>("/calendar/events?" + query);
  const events = (state.result?.data.events ?? []).filter((item) =>
    (!caseId || item.case_id === caseId) && (active.scope_type !== "case" || item.case_id === active.scope_id) &&
    (!service || service === item.appointment_type) && (!status || status === item.status) &&
    (!yacht || yacht === item.yacht_id) && (!staff || item.participants.some((participant) => String(participant.user_id) === staff)));
  const staffIds = Array.from(new Set((state.result?.data.events ?? []).flatMap((item) => item.participants
    .filter((participant) => ["staff", "broker", "manager"].includes(participant.role)).map((participant) => String(participant.user_id)))));
  const yachtIds = Array.from(new Set((state.result?.data.events ?? []).flatMap((item) => item.yacht_id ? [item.yacht_id] : [])));
  const onDay = (day: string) => events.filter((item) => dayIn(item.starts_at_utc) <= day &&
    dayIn(new Date(Date.parse(item.ends_at_utc) - 1)) >= day);
  const days: string[] = [];
  for (let day = start; day < end; day = shiftDay(day, 1)) days.push(day);
  const formatted = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"));
  const label = mode === "month" ? formatted(date, { month: "long", year: "numeric" })
    : mode === "day" ? formatted(date, { dateStyle: "full" })
    : formatted(start, { day: "numeric", month: "short" }) + " – " + formatted(shiftDay(end, -1), { dateStyle: "medium" });
  const hour = new Intl.DateTimeFormat(locale, { timeZone: scheduleZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const move = (delta: number) => {
    setDate((value) => mode === "month" ? nextMonth(value, delta) : shiftDay(value, delta * (mode === "week" ? 7 : mode === "agenda" ? 31 : 1)));
    setDayFilter("");
  };
  const jump = (value: string) => { setDate(value); setDayFilter(""); };

  return <div className="schedule">
    <div className="workspace-actions screenshot-schedule-view" role="group" aria-label={nl ? "Planningweergave" : "Schedule view"}><button type="button" aria-pressed={mode !== "agenda"} onClick={()=>{setMode("week");setDayFilter("");}}>{nl ? "Hoofdkalender" : "Master calendar"}</button><button type="button" aria-pressed={mode === "agenda"} onClick={()=>{setMode("agenda");setDayFilter("");}}>{nl ? "Lijstweergave" : "List view"}</button></div>
    {state.result && <CountCards items={[
      {label: nl ? "In deze periode" : "Appointments this period", value: events.length,icon:"calendar"},
      {label: nl ? "Vandaag in deze periode" : "Today in this period", value: onDay(today).length,icon:"tasks"},
      {label: nl ? "Bevestigd" : "Confirmed", value: events.filter(item => item.status === "confirmed").length,icon:"records"},
      {label: nl ? "Voltooid" : "Completed", value: events.filter(item => item.status === "completed").length,icon:"complete"},
    ]} />}
    {listingId && <ViewingFlow key={listingId} locale={locale} listingId={listingId} />}
    {caseId && <CaseAgenda caseId={caseId} locale={locale} />}
    {requestId && <ViewingRequests locale={locale} requestId={requestId} />}
    {!listingId && !caseId && !requestId && account.capabilities.includes("appointments.schedule") &&
      <PageActions><button className="ns-primary" type="button" onClick={() => router.push(`/${locale}/dashboard/planning/appointments/new`)}><Plus size={17}/>{nl ? "Nieuwe afspraak" : "New appointment"}</button></PageActions>}
    <section className="admin-panel">
      <div className="admin-calendar-tools">
        <div className="admin-segments" role="group" aria-label={nl ? "Kalenderweergave" : "Calendar view"}>
          {modes.map(([value, en, dutch]) => <button key={value} type="button" aria-pressed={mode === value} onClick={() => {
            setMode(value); setDayFilter("");
          }}>{nl ? dutch : en}</button>)}
        </div>
        <div className="admin-month-control">
          <button className="admin-icon-button" type="button" aria-label={nl ? "Vorige periode" : "Previous period"} onClick={() => move(-1)}><ArrowLeft size={16} /></button>
          <strong aria-live="polite">{label}</strong>
          <button className="admin-icon-button" type="button" aria-label={nl ? "Volgende periode" : "Next period"} onClick={() => move(1)}><ArrowRight size={16} /></button>
          <button type="button" onClick={() => jump(today)}>{nl ? "Vandaag" : "Today"}</button>
        </div>
      </div>
      <div className="workspace-actions schedule-filters">
        <label>{nl ? "Datum" : "Date"}<input type="date" value={date} onChange={(event) => { if (event.target.value) jump(event.target.value); }} /></label>
        {locations.result && <label>{nl ? "Jachthaven" : "Marina"}<select value={location} onChange={(event) => setLocation(event.target.value)}>
          <option value="">{nl ? "Alle locaties" : "All locations"}</option>
          {locations.result.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>}
        <label>{nl ? "Dienst" : "Service"}<select value={service} onChange={(event) => setService(event.target.value)}>
          <option value="">{nl ? "Alle diensten" : "All services"}</option>
          {services.map((value) => <option key={value} value={value}>{appointmentLabel(value, locale)}</option>)}
        </select></label>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">{nl ? "Alle statussen" : "All statuses"}</option>
          {states.map((value) => <option key={value} value={value}>{appointmentLabel(value, locale)}</option>)}
        </select></label>
        {(yachtIds.length > 0 || yacht) && <label>{nl ? "Jacht" : "Yacht"}<select value={yacht} onChange={(event) => setYacht(event.target.value)}>
          <option value="">{nl ? "Alle jachten" : "All yachts"}</option>
          {Array.from(new Set([...yachtIds, ...(yacht ? [yacht] : [])])).map((id) => <option key={id} value={id}>{id}</option>)}
        </select></label>}
        {(staffIds.length > 0 || staff) && <label>{nl ? "Medewerker" : "Staff"}<select value={staff} onChange={(event) => setStaff(event.target.value)}>
          <option value="">{nl ? "Alle medewerkers" : "All staff"}</option>
          {Array.from(new Set([...staffIds, ...(staff ? [staff] : [])])).map((id) => <option key={id} value={id}>#{id}</option>)}
        </select></label>}
      </div>
      <p className="schedule-zone">{scheduleZone} · {appointmentLabel("confirmed", locale)} / {appointmentLabel("pending_approval", locale)} / {appointmentLabel("hold", locale)}</p>
      <ApiState error={state.error} retry={state.reload}>
        {state.result && <>
          {(mode === "month" || mode === "week") && <div className="admin-calendar-grid" aria-label={label}>
            {days.slice(0, 7).map((day) => <strong key={day}>{formatted(day, { weekday: "short" })}</strong>)}
            {days.map((day) => <button key={day} type="button" aria-current={day === today ? "date" : undefined}
              aria-pressed={dayFilter === day} data-outside={mode === "month" && day.slice(0, 7) !== date.slice(0, 7)}
              aria-label={formatted(day, { dateStyle: "full" }) + " · " + onDay(day).length}
              onClick={() => setDayFilter(dayFilter === day ? "" : day)}>
              {Number(day.slice(-2))}{onDay(day).length > 0 && <span>{onDay(day).length}<small> {nl ? "afspr." : "appts"}</small></span>}
            </button>)}
          </div>}
          <div className="schedule-days">
            {(dayFilter ? [dayFilter] : days).filter((day) => onDay(day).length > 0).map((day) => <section key={day}>
              <h3>{formatted(day, { dateStyle: "full" })}</h3>
              <ul className="admin-demo-list">
                {onDay(day).map((item) => <li key={item.id} data-state={item.status}>
                  <button className="schedule-event reference-event-card" type="button" onClick={() => openAppointment(item.id)}>
                    <strong>{appointmentLabel(item.appointment_type, locale)}</strong>
                    <small className="reference-event-id">REF {item.id.slice(-8)}</small>
                    <time dateTime={item.starts_at_utc}>{hour.format(new Date(item.starts_at_utc))} – {hour.format(new Date(item.ends_at_utc))}</time>
                    <AdminStatus value={appointmentLabel(item.status, locale)} />
                  </button>
                </li>)}
              </ul>
            </section>)}
            {!(dayFilter ? [dayFilter] : days).some((day) => onDay(day).length) && <AdminEmpty>
              {nl ? "Geen afspraken in deze periode." : "No appointments in this period."}
            </AdminEmpty>}
          </div>
        </>}
      </ApiState>
    </section>
    {!requestId && !caseId && !listingId && <ViewingRequests key={active.scope_type + ":" + (scopedLocation || active.scope_id || "")}
      locale={locale} location={scopedLocation} organization={active.scope_type === "organization" ? active.scope_id : null} />}

  </div>;
}
