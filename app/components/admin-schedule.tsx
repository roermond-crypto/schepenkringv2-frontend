"use client";

import {FilterPanel} from "./filter-panel";
import { CalendarLanguage, useCalendarCopy } from "./calendar-language";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSectionRouter as useRouter } from "./parent-section";
import { useEffect, useState } from "react";
import { appointmentLabel, dayIn, isRecordId, scheduleZone, shiftDay, type ScheduleLocale } from "../calendar";
import { AdminEmpty, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { CaseAgenda, ViewingFlow } from "./viewing-flow";
import { ViewingRequests } from "./viewing-requests";
import { CountCards } from "./workspace-insights";
import { PageActions } from "./workspace-page-heading";
import { api, ApiError, errorMessage } from "../api-client";
import { timeIn, localFormat, type CalendarAppointment } from "../calendar";
import { useCalendarEvents } from "./calendar-connection";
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
  return <CalendarLanguage locale={locale}><Schedule key={params.toString()} locale={locale} linked={isRecordId(appointment) ? appointment : undefined}
    caseId={isRecordId(caseId) ? caseId : undefined} listingId={isRecordId(listing) ? listing : undefined}
    requestId={isRecordId(request) ? request : undefined} initialDate={initialDate} initialMode={initialMode} /></CalendarLanguage>;
}

function Schedule({ locale, linked, caseId, listingId, requestId, initialDate, initialMode }: { locale: ScheduleLocale; linked?: string; caseId?: string; listingId?: string; requestId?: string; initialDate?: string; initialMode?: Mode }) {
  const nl = locale === "nl";
  const { language, t } = useCalendarCopy(locale);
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
  const appointmentHref=(id:string)=>`/${locale === "en" ? "en" : "nl"}/dashboard/planning/appointments/${encodeURIComponent(id)}`;
  const openAppointment=(id:string)=>router.push(appointmentHref(id));
  useEffect(()=>{if(linked)router.replace(appointmentHref(linked));},[linked,router,locale]);
  const [dragged, setDragged] = useState<string>();
  const [moveRequest, setMoveRequest] = useState<{ item: CalendarAppointment; starts_at: string; key: string }>();
  const [moveBusy, setMoveBusy] = useState(false);
  const [moveFailure, setMoveFailure] = useState<unknown>();
  const canSchedule = platformAdmin || account.capabilities.includes("appointments.schedule");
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
  const state = useCalendarEvents("/calendar/events?" + query);
  const proposeMove = (day: string) => {
    const item = state.result?.data.events.find(event => event.id === dragged);
    setDragged(undefined);
    if (!state.online || !canSchedule || !item || !["hold", "pending_approval", "confirmed"].includes(item.status)) return;
    const local = timeIn(item.starts_at_utc, scheduleZone);
    if (day === local.slice(0, 10)) return;
    // Send wall time and zone; the server rejects DST gaps and ambiguities.
    setMoveRequest({ item, starts_at: day + local.slice(10, 19), key: crypto.randomUUID() }); setMoveFailure(undefined);
  };
  const applyMove = async () => {
    if (!moveRequest || moveBusy || !state.online) return;
    setMoveBusy(true); setMoveFailure(undefined);
    try {
      await api(`/appointments/${encodeURIComponent(moveRequest.item.id)}/reschedule`, { method: "POST",
        body: { starts_at: moveRequest.starts_at, timezone: scheduleZone }, version: moveRequest.item.version, idempotencyKey: moveRequest.key });
      setMoveRequest(undefined); state.reload();
    } catch (error) { setMoveFailure(error); }
    finally { setMoveBusy(false); }
  };
  const events = (state.result?.data.events ?? []).filter((item) =>
    (!caseId || item.case_id === caseId) && (active.scope_type !== "case" || item.case_id === active.scope_id) &&
    (!service || service === item.appointment_type) && (!status || status === item.status) &&
    (!yacht || yacht === item.yacht_id) && (!staff || item.participants.some((participant) => String(participant.user_id) === staff)));
  const staffIds = Array.from(new Set((state.result?.data.events ?? []).flatMap((item) => item.participants
    .filter((participant) => ["staff", "broker", "manager"].includes(participant.role)).map((participant) => String(participant.user_id)))));
  const yachtIds = Array.from(new Set((state.result?.data.events ?? []).flatMap((item) => item.yacht_id ? [item.yacht_id] : [])));
  const onDay = (day: string) => events.filter((item) => dayIn(item.starts_at_utc) <= day &&
    dayIn(new Date(Date.parse(item.ends_at_utc) - 1)) >= day);
  const busyOnDay = (day: string) => (state.result?.data.busy ?? []).filter(item => dayIn(item.starts_at_utc) <= day && dayIn(new Date(Date.parse(item.ends_at_utc) - 1)) >= day);
  const days: string[] = [];
  for (let day = start; day < end; day = shiftDay(day, 1)) days.push(day);
  const formatted = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, { ...options, timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"));
  const label = mode === "month" ? formatted(date, { month: "long", year: "numeric" })
    : mode === "day" ? formatted(date, { dateStyle: "full" })
    : formatted(start, { day: "numeric", month: "short" }) + " – " + formatted(shiftDay(end, -1), { dateStyle: "medium" });
  const hour = new Intl.DateTimeFormat(language, { timeZone: scheduleZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const move = (delta: number) => {
    setDate((value) => mode === "month" ? nextMonth(value, delta) : shiftDay(value, delta * (mode === "week" ? 7 : mode === "agenda" ? 31 : 1)));
    setDayFilter("");
  };
  const jump = (value: string) => { setDate(value); setDayFilter(""); };

  return <div className="schedule">
    {!state.online && <p role="status">{t("Offline · read-only agenda. Only the previously loaded period is available.", "Offline · alleen-lezen agenda. Alleen de eerder geladen periode is beschikbaar.")}{state.cachedAt && ` · ${localFormat(language).format(new Date(state.cachedAt))}`}</p>}
    {moveRequest && <section className="schedule-agenda" role="region" aria-label={t("Confirm reschedule", "Verplaatsing bevestigen")}>
      <h3>{t("Reschedule appointment?", "Afspraak verplaatsen?")}</h3>
      <p>{localFormat(language).format(new Date(moveRequest.item.starts_at_utc))} → {moveRequest.starts_at.replace("T", " ")} · {scheduleZone}</p>
      <p>{t("The current booking stays in place until the new time is accepted.", "De huidige afspraak blijft staan totdat de nieuwe tijd is geaccepteerd.")}</p>
      <button type="button" disabled={moveBusy || !state.online} onClick={() => void applyMove()}>{t("Confirm reschedule", "Verplaatsing bevestigen")}</button>
      <button type="button" disabled={moveBusy} onClick={() => { setMoveRequest(undefined); setMoveFailure(undefined); }}>{t("Cancel", "Annuleren")}</button>
      {moveFailure != null && <p role="alert">{errorMessage(moveFailure)}</p>}
      {moveFailure instanceof ApiError && moveFailure.code === "VERSION_CONFLICT" && <button type="button" onClick={() => { setMoveRequest(undefined); state.reload(); }}>{t("Reload appointment", "Afspraak vernieuwen")}</button>}
      {moveFailure instanceof ApiError && Array.isArray((moveFailure.details as { alternatives?: unknown })?.alternatives) && <div className="workspace-actions">{((moveFailure.details as { alternatives: unknown[] }).alternatives).filter((value): value is string => typeof value === "string" && Number.isFinite(Date.parse(value))).map(value => <button key={value} type="button" disabled={moveBusy} onClick={() => { setMoveRequest({ ...moveRequest, starts_at: value, key: crypto.randomUUID() }); setMoveFailure(undefined); }}>{localFormat(language).format(new Date(value))}</button>)}</div>}
    </section>}
    <div className="workspace-actions screenshot-schedule-view" role="group" aria-label={t("Schedule view", "Planningweergave")}><button type="button" aria-pressed={mode !== "agenda"} onClick={()=>{setMode("week");setDayFilter("");}}>{t("Master calendar", "Hoofdkalender")}</button><button type="button" aria-pressed={mode === "agenda"} onClick={()=>{setMode("agenda");setDayFilter("");}}>{t("List view", "Lijstweergave")}</button></div>
    {state.result && <CountCards items={[
      {label: t("Appointments this period", "In deze periode"), value: events.length,icon:"calendar"},
      {label: t("Today in this period", "Vandaag in deze periode"), value: onDay(today).length,icon:"tasks"},
      {label: t("Confirmed", "Bevestigd"), value: events.filter(item => item.status === "confirmed").length,icon:"records"},
      {label: t("Completed", "Voltooid"), value: events.filter(item => item.status === "completed").length,icon:"complete"},
    ]} />}
    {listingId && <ViewingFlow key={listingId} locale={locale} listingId={listingId} />}
    {caseId && <CaseAgenda caseId={caseId} locale={locale} />}
    {requestId && <ViewingRequests locale={locale} requestId={requestId} />}
    {!listingId && !caseId && !requestId && account.capabilities.includes("appointments.schedule") &&
      <PageActions><button className="ns-primary" type="button" disabled={!state.online} onClick={() => router.push(`/${locale}/dashboard/planning/appointments/new`)}><Plus size={17}/>{t("New appointment", "Nieuwe afspraak")}</button></PageActions>}
    <section className="admin-panel">
      <div className="admin-calendar-tools">
        <div className="admin-segments" role="group" aria-label={t("Calendar view", "Kalenderweergave")}>
          {modes.map(([value, en, dutch]) => <button key={value} type="button" aria-pressed={mode === value} onClick={() => {
            setMode(value); setDayFilter("");
          }}>{t(en, dutch)}</button>)}
        </div>
        <div className="admin-month-control">
          <button className="admin-icon-button" type="button" aria-label={t("Previous period", "Vorige periode")} onClick={() => move(-1)}><ArrowLeft size={16} /></button>
          <strong aria-live="polite">{label}</strong>
          <button className="admin-icon-button" type="button" aria-label={t("Next period", "Volgende periode")} onClick={() => move(1)}><ArrowRight size={16} /></button>
          <button type="button" onClick={() => jump(today)}>{t("Today", "Vandaag")}</button>
        </div>
      </div>
      <FilterPanel><div className="workspace-actions schedule-filters">
        <label>{t("Date", "Datum")}<input type="date" value={date} onChange={(event) => { if (event.target.value) jump(event.target.value); }} /></label>
        {locations.result && <label>{t("Marina", "Jachthaven")}<select value={location} onChange={(event) => setLocation(event.target.value)}>
          <option value="">{t("All locations", "Alle locaties")}</option>
          {locations.result.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>}
        <label>{t("Service", "Dienst")}<select value={service} onChange={(event) => setService(event.target.value)}>
          <option value="">{t("All services", "Alle diensten")}</option>
          {services.map((value) => <option key={value} value={value}>{appointmentLabel(value, language)}</option>)}
        </select></label>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">{t("All statuses", "Alle statussen")}</option>
          {states.map((value) => <option key={value} value={value}>{appointmentLabel(value, language)}</option>)}
        </select></label>
        {(yachtIds.length > 0 || yacht) && <label>{t("Yacht", "Jacht")}<select value={yacht} onChange={(event) => setYacht(event.target.value)}>
          <option value="">{t("All yachts", "Alle jachten")}</option>
          {Array.from(new Set([...yachtIds, ...(yacht ? [yacht] : [])])).map((id) => <option key={id} value={id}>{id}</option>)}
        </select></label>}
        {(staffIds.length > 0 || staff) && <label>{t("Staff", "Medewerker")}<select value={staff} onChange={(event) => setStaff(event.target.value)}>
          <option value="">{t("All staff", "Alle medewerkers")}</option>
          {Array.from(new Set([...staffIds, ...(staff ? [staff] : [])])).map((id) => <option key={id} value={id}>#{id}</option>)}
        </select></label>}
      </div></FilterPanel>
      <p className="schedule-zone">{scheduleZone} · {appointmentLabel("confirmed", language)} / {appointmentLabel("pending_approval", language)} / {appointmentLabel("hold", language)}</p>
      <ApiState error={state.error} retry={state.reload}>
        {!state.online && !state.result && <p>{t("This period has no offline snapshot. Reconnect to load the agenda.", "Deze periode is niet offline beschikbaar. Maak verbinding om de agenda te laden.")}</p>}
        {state.result && <>
          {(mode === "month" || mode === "week") && <div className="admin-calendar-grid" aria-label={label}>
            {days.slice(0, 7).map((day) => <strong key={day}>{formatted(day, { weekday: "short" })}</strong>)}
            {days.map((day) => <button key={day} type="button" aria-current={day === today ? "date" : undefined}
              onDragOver={event => { if (dragged && state.online) event.preventDefault(); }}
              onDrop={event => { event.preventDefault(); proposeMove(day); }}
              aria-pressed={dayFilter === day} data-outside={mode === "month" && day.slice(0, 7) !== date.slice(0, 7)}
              aria-label={formatted(day, { dateStyle: "full" }) + " · " + onDay(day).length}
              onClick={() => setDayFilter(dayFilter === day ? "" : day)}>
              {Number(day.slice(-2))}{onDay(day).length > 0 && <span>{onDay(day).length}<small> {t("appts", "afspr.")}</small></span>}
            </button>)}
          </div>}
          <div className="schedule-days">
            {(dayFilter ? [dayFilter] : days).filter((day) => onDay(day).length > 0 || busyOnDay(day).length > 0).map((day) => <section key={day}>
              <h3>{formatted(day, { dateStyle: "full" })}</h3>
              <ul className="admin-demo-list">
                {busyOnDay(day).map((item, index) => <li key={`busy-${index}`}><span className="schedule-event">{appointmentLabel("busy", language)} · {hour.format(new Date(item.starts_at_utc))} – {hour.format(new Date(item.ends_at_utc))}</span></li>)}
                {onDay(day).map((item) => <li key={item.id} data-state={item.status}>
                  <button className="schedule-event reference-event-card" type="button" disabled={!state.online}
                    draggable={state.online && canSchedule && ["hold", "pending_approval", "confirmed"].includes(item.status)}
                    onDragStart={event => { setDragged(item.id); event.dataTransfer.setData("text/plain", item.id); event.dataTransfer.effectAllowed = "move"; }}
                    onDragEnd={() => setDragged(undefined)} onClick={() => openAppointment(item.id)}>
                    <strong>{appointmentLabel(item.appointment_type, language)}</strong>
                    <small className="reference-event-id">REF {item.id.slice(-8)}</small>
                    <time dateTime={item.starts_at_utc}>{hour.format(new Date(item.starts_at_utc))} – {hour.format(new Date(item.ends_at_utc))}</time>
                    <AdminStatus value={appointmentLabel(item.status, language)} />
                  </button>
                </li>)}
              </ul>
            </section>)}
            {!(dayFilter ? [dayFilter] : days).some((day) => onDay(day).length || busyOnDay(day).length) && <AdminEmpty>
              {t("No appointments in this period.", "Geen afspraken in deze periode.")}
            </AdminEmpty>}
          </div>
        </>}
      </ApiState>
    </section>
    {state.online && !requestId && !caseId && !listingId && <ViewingRequests key={active.scope_type + ":" + (scopedLocation || active.scope_id || "")}
      locale={locale} location={scopedLocation} organization={active.scope_type === "organization" ? active.scope_id : null} />}

  </div>;
}
