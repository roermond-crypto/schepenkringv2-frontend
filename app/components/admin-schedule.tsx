"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import { CalendarLanguage, calendarProblem, useCalendarCopy } from "./calendar-language";
import { CalendarCheck2, CalendarClock, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, ExternalLink, Plus, Sailboat, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSectionRouter as useRouter } from "./parent-section";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { appointmentLabel, dayIn, isRecordId, scheduleZone, shiftDay, timeIn, localFormat, type CalendarAppointment, type ScheduleLocale } from "../calendar";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { CaseAgenda, ViewingFlow } from "./viewing-flow";
import { ViewingRequests } from "./viewing-requests";
import { PageActions } from "./workspace-page-heading";
import { api, ApiError, errorMessage } from "../api-client";
import { useCalendarEvents } from "./calendar-connection";
import { AppointmentDetails } from "./appointment-dialog";
import { Avatar, EmptyState, KpiTile, Skeleton, StatusBadge, statusTone } from "./ui";
import { usePeople, useYachtCards, yachtTitle } from "./sales-context";
import { translate } from "../i18n";
import "../calendar.css";
import "../planning.css";

type Mode = "day" | "week" | "month" | "agenda";
const modes: Mode[] = ["day", "week", "month", "agenda"];
const services = ["viewing", "sea_trial", "inspection", "handover", "harbour_service", "call"];
const states = ["hold", "pending_approval", "confirmed", "completed", "no_show"];
const HOUR = 64;
const typeTone: Record<string, string> = { viewing: "teal", sea_trial: "violet", inspection: "amber", handover: "emerald", harbour_service: "sky", call: "rose" };

export function AdminSchedule({ locale }: { locale: ScheduleLocale }) {
  const params = useSearchParams();
  const appointment = params.get("appointment");
  const caseId = params.get("case");
  const listing = params.get("listing");
  const request = params.get("request");
  const requestedDate = params.get("date") ?? "";
  const requestedView = params.get("view");
  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && Number.isFinite(Date.parse(requestedDate + "T12:00:00Z")) && new Date(requestedDate + "T12:00:00Z").toISOString().slice(0, 10) === requestedDate ? requestedDate : undefined;
  const initialMode = modes.find(value => value === requestedView);
  return <CalendarLanguage locale={locale}><Schedule key={params.toString()} locale={locale} linked={isRecordId(appointment) ? appointment : undefined}
    caseId={isRecordId(caseId) ? caseId : undefined} listingId={isRecordId(listing) ? listing : undefined}
    requestId={isRecordId(request) ? request : undefined} initialDate={initialDate} initialMode={initialMode} /></CalendarLanguage>;
}

const minutesOf = (utc: string) => { const local = timeIn(utc, scheduleZone); return Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16)); };
const hhmm = (minutes: number) => String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");

function Schedule({ locale, linked, caseId, listingId, requestId, initialDate, initialMode }: { locale: ScheduleLocale; linked?: string; caseId?: string; listingId?: string; requestId?: string; initialDate?: string; initialMode?: Mode }) {
  const { language, t } = useCalendarCopy(locale);
  const tr = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const { account, platformAdmin } = useSession();
  const active = account.active_context;
  const [mode, setMode] = useState<Mode>(initialMode ?? "week");
  const today = dayIn(new Date());
  const [date, setDate] = useState(initialDate ?? today);
  const [location, setLocation] = useState("");
  const [service, setService] = useState("");
  const [status, setStatus] = useState("");
  const [yacht, setYacht] = useState("");
  const [staff, setStaff] = useState("");
  const [selected, setSelected] = useState<string | undefined>(linked);
  // A link to one appointment (?appointment=…) opens the calendar on that appointment's day, not on today.
  const linkedItem = useApi<CalendarAppointment>(linked && !initialDate ? "/appointments/" + encodeURIComponent(linked) : null);
  const linkedStart = linkedItem.result?.data.starts_at_utc;
  useEffect(() => { if (linkedStart) setDate(dayIn(linkedStart)); }, [linkedStart]);
  const router = useRouter();
  const [dragged, setDragged] = useState<string>();
  // Touch/pen drag (native HTML drag events never fire for touch): press and hold, then drag to a day or time slot.
  const [touchGhost, setTouchGhost] = useState<{ id: string; x: number; y: number }>();
  const touchDrag = useRef<{ active: boolean; timer: number } | null>(null);
  const suppressClick = useRef(false);
  const surface = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = surface.current;
    if (!node) return;
    // Registered up front (non-passive) so an active touch drag can stop the page from scrolling under the finger.
    const block = (event: TouchEvent) => { if (touchDrag.current?.active) event.preventDefault(); };
    node.addEventListener("touchmove", block, { passive: false });
    return () => node.removeEventListener("touchmove", block);
  }, []);
  const [moveRequest, setMoveRequest] = useState<{ item: CalendarAppointment; starts_at: string; key: string }>();
  const [moveBusy, setMoveBusy] = useState(false);
  const [moveFailure, setMoveFailure] = useState<unknown>();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, []);
  // Phones start on the readable agenda list unless a view was requested.
  useEffect(() => { if (!initialMode && window.matchMedia("(max-width: 720px)").matches) setMode("agenda"); }, [initialMode]);
  const canSchedule = platformAdmin || account.capabilities.includes("appointments.schedule");
  const locations = useApi<{ id: string; name: string }[]>((platformAdmin || account.capabilities.includes("locations.view")) && active.scope_type !== "location" ? "/locations?type=marina" : null);
  const monthStart = date.slice(0, 7) + "-01";
  const weekday = (value: string) => (new Date(value + "T00:00:00Z").getUTCDay() + 6) % 7;
  const nextMonth = (value: string, delta: number) => { const [year, month] = value.split("-").map(Number); return new Date(Date.UTC(year, month - 1 + delta, 1)).toISOString().slice(0, 10); };
  const start = mode === "month" ? shiftDay(monthStart, -weekday(monthStart)) : mode === "week" ? shiftDay(date, -weekday(date)) : date;
  const end = mode === "month" ? shiftDay(nextMonth(date, 1), (7 - weekday(nextMonth(date, 1))) % 7) : shiftDay(start, mode === "week" ? 7 : mode === "day" ? 1 : 31);
  const query = new URLSearchParams({ from: shiftDay(start, -1) + "T00:00:00Z", to: shiftDay(end, 1) + "T00:00:00Z" });
  const scopedLocation = active.scope_type === "location" ? active.scope_id : location;
  if (scopedLocation) query.set("location_id", scopedLocation);
  else if (active.scope_type === "organization" && active.scope_id) query.set("organization_id", active.scope_id);
  const state = useCalendarEvents("/calendar/events?" + query);
  const all = state.result?.data.events ?? [];
  const events = all.filter(item => (!caseId || item.case_id === caseId) && (active.scope_type !== "case" || item.case_id === active.scope_id) &&
    (!service || service === item.appointment_type) && (!status || status === item.status) && (!yacht || yacht === item.yacht_id) &&
    (!staff || item.participants.some(participant => String(participant.user_id) === staff)));
  const staffOf = (item: CalendarAppointment) => item.participants.find(participant => ["broker", "staff", "manager"].includes(participant.role))?.user_id ?? item.organizer_id;
  const staffIds = Array.from(new Set(all.flatMap(item => item.participants.filter(participant => ["staff", "broker", "manager"].includes(participant.role)).map(participant => String(participant.user_id)))));
  const yachtIds = Array.from(new Set(all.flatMap(item => item.yacht_id ? [item.yacht_id] : [])));
  const card = useYachtCards(yachtIds.map(id => ({ yacht_id: id })));
  const person = usePeople([...staffIds, ...all.map(item => item.organizer_id)]);
  const yachtName = (id: string | null) => id ? yachtTitle(card({ yacht_id: id }), "") : "";
  const onDay = (day: string) => events.filter(item => dayIn(item.starts_at_utc) <= day && dayIn(new Date(Date.parse(item.ends_at_utc) - 1)) >= day).sort((a, b) => a.starts_at_utc.localeCompare(b.starts_at_utc));
  const busyOnDay = (day: string) => (state.result?.data.busy ?? []).filter(item => dayIn(item.starts_at_utc) <= day && dayIn(new Date(Date.parse(item.ends_at_utc) - 1)) >= day);
  const days: string[] = [];
  for (let day = start; day < end; day = shiftDay(day, 1)) days.push(day);
  const formatted = (value: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(language, { ...options, timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"));
  const label = mode === "month" ? formatted(date, { month: "long", year: "numeric" }) : mode === "day" ? formatted(date, { dateStyle: "full" }) : formatted(start, { day: "numeric", month: "short" }) + " – " + formatted(shiftDay(end, -1), { dateStyle: "medium" });
  const hour = new Intl.DateTimeFormat(language, { timeZone: scheduleZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const move = (delta: number) => setDate(value => mode === "month" ? nextMonth(value, delta) : shiftDay(value, delta * (mode === "week" ? 7 : mode === "agenda" ? 31 : 1)));
  const draggable = (item: CalendarAppointment) => state.online && canSchedule && ["hold", "pending_approval", "confirmed"].includes(item.status);

  // Visible hour range: office hours, widened to fit appointments in view.
  const gridDays = mode === "week" ? days : mode === "day" ? [date] : [];
  const inGrid = events.filter(item => gridDays.includes(dayIn(item.starts_at_utc)));
  const firstHour = Math.min(8, ...inGrid.map(item => Math.floor(minutesOf(item.starts_at_utc) / 60)));
  const lastHour = Math.max(19, ...inGrid.map(item => Math.ceil(Math.min(24 * 60, minutesOf(item.starts_at_utc) + (Date.parse(item.ends_at_utc) - Date.parse(item.starts_at_utc)) / 60000) / 60)));
  const hours = Array.from({ length: lastHour - firstHour }, (_, index) => firstHour + index);
  const nowMinutes = minutesOf(new Date(now).toISOString());

  const proposeMove = (day: string, minutes?: number, id = dragged) => {
    const item = all.find(event => event.id === id);
    setDragged(undefined);
    if (!item || !draggable(item)) return;
    const local = timeIn(item.starts_at_utc, scheduleZone);
    const time = minutes === undefined ? local.slice(11, 19) : hhmm(minutes) + ":00";
    if (day === local.slice(0, 10) && time === local.slice(11, 19)) return;
    // Wall time + zone; the server rejects DST gaps, conflicts and closed hours.
    setMoveRequest({ item, starts_at: day + "T" + time, key: crypto.randomUUID() }); setMoveFailure(undefined);
  };
  const dropTime = (target: HTMLElement, clientY: number) => {
    const rect = target.getBoundingClientRect();
    const minutes = firstHour * 60 + ((clientY - rect.top) / HOUR) * 60;
    return Math.max(0, Math.min(23 * 60 + 30, Math.round(minutes / 30) * 30));
  };
  const startTouchDrag = (item: CalendarAppointment, event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" || !draggable(item) || touchDrag.current) return;
    const pointer = event.pointerId, startX = event.clientX, startY = event.clientY;
    const drag = { active: false, timer: 0 };
    const cleanup = () => {
      window.clearTimeout(drag.timer);
      window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", cleanup);
      touchDrag.current = null; setTouchGhost(undefined);
    };
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointer) return;
      // Moving before the hold completes is a scroll, not a drag.
      if (!drag.active) { if (Math.hypot(move.clientX - startX, move.clientY - startY) > 8) cleanup(); return; }
      setTouchGhost({ id: item.id, x: move.clientX, y: move.clientY });
    };
    const onUp = (up: PointerEvent) => {
      if (up.pointerId !== pointer) return;
      const wasActive = drag.active;
      cleanup();
      if (!wasActive) return;
      suppressClick.current = true;
      const target = document.elementFromPoint(up.clientX, up.clientY)?.closest<HTMLElement>("[data-drop-day]");
      if (target?.dataset.dropDay) proposeMove(target.dataset.dropDay, target.dataset.dropGrid ? dropTime(target, up.clientY) : undefined, item.id);
      else setDragged(undefined);
    };
    drag.timer = window.setTimeout(() => {
      drag.active = true; setDragged(item.id); setTouchGhost({ id: item.id, x: startX, y: startY });
      navigator.vibrate?.(15);
    }, 350);
    touchDrag.current = drag;
    window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp); window.addEventListener("pointercancel", cleanup);
  };
  const applyMove = async () => {
    if (!moveRequest || moveBusy || !state.online) return;
    setMoveBusy(true); setMoveFailure(undefined);
    try {
      await api(`/appointments/${encodeURIComponent(moveRequest.item.id)}/reschedule`, { method: "POST", body: { starts_at: moveRequest.starts_at, timezone: scheduleZone }, version: moveRequest.item.version, idempotencyKey: moveRequest.key });
      setMoveRequest(undefined); state.reload();
    } catch (error) { setMoveFailure(error); }
    finally { setMoveBusy(false); }
  };
  const confirmed = events.filter(item => item.status === "confirmed").length;
  const pending = events.filter(item => ["hold", "pending_approval"].includes(item.status)).length;

  function EventBlock({ item, compact = false, short = false, style }: { item: CalendarAppointment; compact?: boolean; short?: boolean; style?: CSSProperties }) {
    const who = person(staffOf(item));
    return <button type="button" className="pl-event" data-tone={typeTone[item.appointment_type] ?? "teal"} data-state={item.status} style={draggable(item) ? { ...style, WebkitTouchCallout: "none", userSelect: "none" } : style} aria-pressed={selected === item.id}
      draggable={draggable(item)} onDragStart={event => { setDragged(item.id); event.dataTransfer.setData("text/plain", item.id); event.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setDragged(undefined)}
      onPointerDown={event => startTouchDrag(item, event)} onContextMenu={event => { if (touchDrag.current) event.preventDefault(); }}
      data-touch-dragging={touchGhost?.id === item.id || undefined}
      onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } setSelected(item.id); }}>
      <span className="pl-event-time">{hour.format(new Date(item.starts_at_utc))}{!compact && " – " + hour.format(new Date(item.ends_at_utc))}</span>
      <strong>{appointmentLabel(item.appointment_type, language)}</strong>
      {!compact && item.yacht_id && <span className="pl-event-yacht"><Sailboat size={12} aria-hidden="true" />{yachtName(item.yacht_id) || tr("Jacht", "Yacht", "Yacht", "Yacht")}</span>}
      {!compact && !short && <span className="pl-event-foot"><Avatar name={who ?? "?"} size={18} />{item.status !== "confirmed" && <span className="pl-event-state">{appointmentLabel(item.status, language)}</span>}</span>}
    </button>;
  }

  const selectedItem = selected ? all.find(item => item.id === selected) : undefined;

  return <div className="planning">
    {!state.online && <p className="pl-alert" role="status">{t("Offline · read-only agenda. Only the previously loaded period is available.", "Offline · alleen-lezen agenda. Alleen de eerder geladen periode is beschikbaar.")}{state.cachedAt && ` · ${localFormat(language).format(new Date(state.cachedAt))}`}</p>}
    <div className="pl-kpis">
      <KpiTile icon={<CalendarDays size={17} />} tone="sky" label={t("Appointments this period", "In deze periode")} value={state.result ? events.length : "—"} hint={label} />
      <KpiTile icon={<Clock size={17} />} tone="violet" label={tr("Vandaag", "Today", "Heute", "Aujourd’hui")} value={state.result ? onDay(today).length : "—"} hint={formatted(today, { weekday: "long", day: "numeric", month: "long" })} />
      <KpiTile icon={<CalendarCheck2 size={17} />} tone="emerald" label={t("Confirmed", "Bevestigd")} value={state.result ? confirmed : "—"} hint={tr("Bevestigd door de backend", "Confirmed by the backend", "Vom System bestätigt", "Confirmés par le système")} />
      <KpiTile icon={<CalendarClock size={17} />} tone="amber" label={tr("Wacht op actie", "Awaiting action", "Wartet auf Aktion", "En attente")} value={state.result ? pending : "—"} hint={tr("Gereserveerd of wacht op goedkeuring", "Held or awaiting approval", "Reserviert oder Freigabe ausstehend", "Réservés ou en attente d’approbation")} />
    </div>
    {listingId && <ViewingFlow key={listingId} locale={locale} listingId={listingId} />}
    {caseId && <section className="ui-card pl-context"><div className="ui-card-body"><CaseAgenda caseId={caseId} locale={locale} /><Link className="pl-link" href={`/${locale}/dashboard/sales/dossiers/${caseId}`}>{tr("Dossier openen", "Open dossier", "Dossier öffnen", "Ouvrir le dossier")}<ExternalLink size={13} aria-hidden="true" /></Link></div></section>}
    {requestId && <ViewingRequests locale={locale} requestId={requestId} onChanged={state.reload} />}
    {!listingId && !caseId && !requestId && canSchedule && <PageActions><button className="ns-primary" type="button" disabled={!state.online} onClick={() => router.push(`/${locale}/dashboard/planning/appointments/new`)}><Plus size={17} />{t("New appointment", "Nieuwe afspraak")}</button></PageActions>}

    {moveRequest && <section className="pl-move" role="region" aria-label={t("Confirm reschedule", "Verplaatsing bevestigen")}>
      <span className="ui-kpi-icon ui-chip-amber" aria-hidden="true"><CalendarClock size={17} /></span>
      <div><strong>{t("Reschedule appointment?", "Afspraak verplaatsen?")}</strong>
        <p>{appointmentLabel(moveRequest.item.appointment_type, language)} · {localFormat(language).format(new Date(moveRequest.item.starts_at_utc))} → <b>{new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(moveRequest.starts_at + "Z"))}</b></p>
        <p className="pl-muted">{t("The current booking stays in place until the new time is accepted.", "De huidige afspraak blijft staan totdat de nieuwe tijd is geaccepteerd.")} {tr("Beschikbaarheid en conflicten worden door de server gecontroleerd; de klant krijgt bericht.", "Availability and conflicts are checked by the server; the customer is notified.", "Verfügbarkeit und Konflikte prüft der Server; der Kunde wird benachrichtigt.", "Le serveur vérifie la disponibilité et les conflits ; le client est prévenu.")}</p>
        {moveFailure != null && <p className="pl-error" role="alert">{calendarProblem(moveFailure, locale, errorMessage)}</p>}
        {moveFailure instanceof ApiError && Array.isArray((moveFailure.details as { alternatives?: unknown })?.alternatives) && <div className="pl-chips" aria-label={t("Alternative times", "Andere tijden")}>{((moveFailure.details as { alternatives: unknown[] }).alternatives).filter((value): value is string => typeof value === "string" && Number.isFinite(Date.parse(value))).map(value => <button key={value} type="button" disabled={moveBusy} onClick={() => { setMoveRequest({ ...moveRequest, starts_at: timeIn(value, scheduleZone).slice(0, 19), key: crypto.randomUUID() }); setMoveFailure(undefined); }}>{localFormat(language).format(new Date(value))}</button>)}</div>}
      </div>
      <div className="pl-move-actions">
        <button type="button" className="ns-primary" disabled={moveBusy || !state.online} onClick={() => void applyMove()}>{moveBusy ? tr("Bezig…", "Working…", "Wird ausgeführt…", "En cours…") : t("Confirm reschedule", "Verplaatsing bevestigen")}</button>
        <button type="button" disabled={moveBusy} onClick={() => { setMoveRequest(undefined); setMoveFailure(undefined); }}>{t("Cancel", "Annuleren")}</button>
        {moveFailure instanceof ApiError && moveFailure.code === "VERSION_CONFLICT" && <button type="button" onClick={() => { setMoveRequest(undefined); state.reload(); }}>{t("Reload appointment", "Afspraak vernieuwen")}</button>}
      </div>
    </section>}

    {touchGhost && <div className="pl-touch-ghost" role="status" aria-live="polite" style={{ position: "fixed", left: touchGhost.x, top: touchGhost.y, transform: "translate(-50%, -130%)", pointerEvents: "none", zIndex: 1000, padding: "6px 10px", borderRadius: 8, background: "var(--ui-surface, #fff)", boxShadow: "0 6px 18px rgba(0,0,0,.18)", font: "600 13px var(--ui-font, inherit)" }}>
      {appointmentLabel(all.find(item => item.id === touchGhost.id)?.appointment_type ?? "", language)} · {t("Drag to a time slot", "Sleep naar een tijdvak")}</div>}
    <div className={selectedItem ? "pl-layout pl-layout-open" : "pl-layout"}>
      <section className="pl-surface" ref={surface}>
        <div className="pl-toolbar">
          <div className="pl-period">
            <button type="button" className="pl-icon" aria-label={t("Previous period", "Vorige periode")} onClick={() => move(-1)}><ChevronLeft size={17} /></button>
            <button type="button" className="pl-icon" aria-label={t("Next period", "Volgende periode")} onClick={() => move(1)}><ChevronRight size={17} /></button>
            <h2 aria-live="polite">{label}</h2>
            <button type="button" className="pl-today" onClick={() => setDate(today)}>{t("Today", "Vandaag")}</button>
          </div>
          <div className="pl-segment" role="group" aria-label={t("Calendar view", "Kalenderweergave")}>
            {modes.map(value => <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>{value === "day" ? t("Day", "Dag") : value === "week" ? t("Week", "Week") : value === "month" ? t("Month", "Maand") : t("Agenda", "Agenda")}</button>)}
          </div>
        </div>
        <div className="pl-filters">
          <label className="pl-date"><span className="sr-only">{t("Date", "Datum")}</span><input type="date" value={date} onChange={event => { if (event.target.value) setDate(event.target.value); }} /></label>
          {locations.result && <Select aria-label={t("Marina", "Jachthaven")} value={location} onChange={event => setLocation(event.target.value)}><option value="">{t("All locations", "Alle locaties")}</option>{locations.result.data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select>}
          <Select aria-label={t("Service", "Dienst")} value={service} onChange={event => setService(event.target.value)}><option value="">{t("All services", "Alle diensten")}</option>{services.map(value => <option key={value} value={value}>{appointmentLabel(value, language)}</option>)}</Select>
          <Select aria-label="Status" value={status} onChange={event => setStatus(event.target.value)}><option value="">{t("All statuses", "Alle statussen")}</option>{states.map(value => <option key={value} value={value}>{appointmentLabel(value, language)}</option>)}</Select>
          {(yachtIds.length > 0 || yacht) && <Select aria-label={t("Yacht", "Jacht")} value={yacht} onChange={event => setYacht(event.target.value)}><option value="">{t("All yachts", "Alle jachten")}</option>{Array.from(new Set([...yachtIds, ...(yacht ? [yacht] : [])])).map(id => <option key={id} value={id}>{yachtName(id) || id.slice(-8)}</option>)}</Select>}
          {(staffIds.length > 0 || staff) && <Select aria-label={t("Staff", "Medewerker")} value={staff} onChange={event => setStaff(event.target.value)}><option value="">{t("All staff", "Alle medewerkers")}</option>{Array.from(new Set([...staffIds, ...(staff ? [staff] : [])])).map(id => <option key={id} value={id}>{person(id) ?? "#" + id}</option>)}</Select>}
          <span className="pl-legend">{services.slice(0, 4).map(value => <span key={value} data-tone={typeTone[value]}>{appointmentLabel(value, language)}</span>)}</span>
        </div>
        <ApiState error={state.error} retry={state.reload}>
          {!state.online && !state.result ? <p className="pl-muted">{t("This period has no offline snapshot. Reconnect to load the agenda.", "Deze periode is niet offline beschikbaar. Maak verbinding om de agenda te laden.")}</p>
            : !state.result ? <Skeleton rows={6} height={22} />
            : mode === "week" || mode === "day" ? <div className="pl-grid" style={{ ["--pl-days" as string]: gridDays.length }}>
              <div className="pl-grid-head"><span />{gridDays.map(day => <span key={day} aria-current={day === today ? "date" : undefined}><small>{formatted(day, { weekday: "short" })}</small><b>{Number(day.slice(-2))}</b></span>)}</div>
              <div className="pl-grid-body" style={{ height: hours.length * HOUR }}>
                <div className="pl-hours">{hours.map(value => <span key={value} style={{ top: (value - firstHour) * HOUR }}>{hhmm(value * 60)}</span>)}</div>
                {gridDays.map(day => <div key={day} className="pl-day" data-today={day === today || undefined} data-drop-day={day} data-drop-grid=""
                  onDragOver={event => { if (dragged) event.preventDefault(); }} onDrop={event => { event.preventDefault(); proposeMove(day, dropTime(event.currentTarget, event.clientY)); }}>
                  {hours.map(value => <span key={value} className="pl-line" style={{ top: (value - firstHour) * HOUR }} />)}
                  {busyOnDay(day).map((item, index) => { const top = (minutesOf(item.starts_at_utc) - firstHour * 60) / 60 * HOUR, height = Math.max(18, (Date.parse(item.ends_at_utc) - Date.parse(item.starts_at_utc)) / 3600000 * HOUR); return <span key={"b" + index} className="pl-busy" style={{ top, height }}>{appointmentLabel("busy", language)}</span>; })}
                  {onDay(day).map((item, index, list) => {
                    const startMin = dayIn(item.starts_at_utc) < day ? 0 : minutesOf(item.starts_at_utc);
                    const duration = (Date.parse(item.ends_at_utc) - Date.parse(item.starts_at_utc)) / 60000;
                    const overlap = list.filter(other => other !== item && Date.parse(other.starts_at_utc) < Date.parse(item.ends_at_utc) && Date.parse(other.ends_at_utc) > Date.parse(item.starts_at_utc));
                    const lane = overlap.filter(other => list.indexOf(other) < index).length, lanes = overlap.length + 1;
                    return <EventBlock key={item.id} item={item} compact={duration < 45} short={duration < 90} style={{ top: (startMin - firstHour * 60) / 60 * HOUR + 2, height: Math.max(22, duration / 60 * HOUR - 4), left: `calc(${(lane / lanes) * 100}% + 3px)`, width: `calc(${100 / lanes}% - 6px)` }} />;
                  })}
                  {day === today && nowMinutes >= firstHour * 60 && nowMinutes <= lastHour * 60 && <span className="pl-now" style={{ top: (nowMinutes - firstHour * 60) / 60 * HOUR }} aria-label={tr("Nu", "Now", "Jetzt", "Maintenant")} />}
                </div>)}
              </div>
            </div>
            : mode === "month" ? <div className="pl-month">
              {days.slice(0, 7).map(day => <strong key={day} className="pl-month-head">{formatted(day, { weekday: "short" })}</strong>)}
              {days.map(day => { const items = onDay(day); return <div key={day} className="pl-month-cell" data-outside={day.slice(0, 7) !== date.slice(0, 7) || undefined} data-today={day === today || undefined} data-drop-day={day}
                onDragOver={event => { if (dragged) event.preventDefault(); }} onDrop={event => { event.preventDefault(); proposeMove(day); }}>
                <button type="button" className="pl-month-day" onClick={() => { setDate(day); setMode("day"); }} aria-label={formatted(day, { dateStyle: "full" }) + " · " + items.length}>{Number(day.slice(-2))}</button>
                {items.slice(0, 3).map(item => <EventBlock key={item.id} item={item} compact />)}
                {items.length > 3 && <button type="button" className="pl-more" onClick={() => { setDate(day); setMode("day"); }}>+{items.length - 3}</button>}
              </div>; })}
            </div>
            : <div className="pl-agenda">
              {days.filter(day => onDay(day).length).map(day => <section key={day}><h3 data-today={day === today || undefined}>{formatted(day, { weekday: "long", day: "numeric", month: "long" })}</h3>
                <ul>{onDay(day).map(item => <li key={item.id}><button type="button" className="pl-agenda-row" data-tone={typeTone[item.appointment_type] ?? "teal"} aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
                  <time dateTime={item.starts_at_utc}>{hour.format(new Date(item.starts_at_utc))}<small>{hour.format(new Date(item.ends_at_utc))}</small></time>
                  <span className="pl-agenda-main"><strong>{appointmentLabel(item.appointment_type, language)}</strong><small>{yachtName(item.yacht_id) || "—"}</small></span>
                  <span className="pl-agenda-who"><Avatar name={person(staffOf(item)) ?? "?"} size={24} />{person(staffOf(item)) ?? ""}</span>
                  <StatusBadge tone={statusTone(item.status)}>{appointmentLabel(item.status, language)}</StatusBadge>
                </button></li>)}</ul></section>)}
            </div>}
          {state.result && !events.length && <EmptyState icon={<CalendarDays size={22} />} title={t("No appointments in this period.", "Geen afspraken in deze periode.")} action={canSchedule ? <button type="button" className="ns-button" onClick={() => router.push(`/${locale}/dashboard/planning/appointments/new`)}><Plus size={15} />{t("New appointment", "Nieuwe afspraak")}</button> : undefined}>{tr("Kies een andere periode of pas de filters aan.", "Choose another period or adjust the filters.", "Wählen Sie einen anderen Zeitraum oder passen Sie die Filter an.", "Choisissez une autre période ou ajustez les filtres.")}</EmptyState>}
          {canSchedule && state.result && events.length > 0 && mode !== "agenda" && <p className="pl-hint">{tr("Tip: sleep een afspraak naar een ander tijdstip of een andere dag om te verplaatsen (op een touchscreen: ingedrukt houden en dan slepen). Je kunt ook de afspraak openen en Verplaatsen kiezen.", "Tip: drag an appointment to another time or day to reschedule it (on a touch screen: press and hold, then drag). You can also open the appointment and choose Reschedule.", "Tipp: Ziehen Sie einen Termin auf eine andere Zeit oder einen anderen Tag, um ihn zu verschieben (auf Touchscreens: gedrückt halten und dann ziehen). Sie können den Termin auch öffnen und „Verschieben“ wählen.", "Astuce : faites glisser un rendez-vous vers une autre heure ou un autre jour pour le déplacer (sur écran tactile : appuyez longuement puis faites glisser). Vous pouvez aussi ouvrir le rendez-vous et choisir Déplacer.")}</p>}
        </ApiState>
      </section>
      {selectedItem && <AppointmentPanel key={selectedItem.id + ":" + selectedItem.version} item={selectedItem} locale={locale} yacht={yachtName(selectedItem.yacht_id)} staff={person(staffOf(selectedItem))} close={() => setSelected(undefined)} reload={state.reload} />}
    </div>
    {state.online && !requestId && !caseId && !listingId && <ViewingRequests key={active.scope_type + ":" + (scopedLocation || active.scope_id || "")} locale={locale} location={scopedLocation} organization={active.scope_type === "organization" ? active.scope_id : null} />}
  </div>;
}

/** Side panel with the appointment and its actions (confirm, reschedule, cancel, assign). */
function AppointmentPanel({ item, locale, yacht, staff, close, reload }: { item: CalendarAppointment; locale: ScheduleLocale; yacht?: string; staff?: string; close: () => void; reload: () => void }) {
  const { language } = useCalendarCopy(locale);
  const tr = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const fresh = useApi<CalendarAppointment>("/appointments/" + encodeURIComponent(item.id));
  const current = fresh.result?.data ?? item;
  const day = new Intl.DateTimeFormat(language, { timeZone: current.timezone, weekday: "long", day: "numeric", month: "long" });
  const time = new Intl.DateTimeFormat(language, { timeZone: current.timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return <aside className="pl-panel ui-card" aria-label={appointmentLabel(current.appointment_type, language)}>
    <header className="pl-panel-head" data-tone={typeTone[current.appointment_type] ?? "teal"}>
      <div><p>{appointmentLabel(current.appointment_type, language)}</p><h2>{day.format(new Date(current.starts_at_utc))}</h2><span className="pl-panel-time"><Clock size={14} aria-hidden="true" />{time.format(new Date(current.starts_at_utc))} – {time.format(new Date(current.ends_at_utc))}</span></div>
      <button type="button" className="pl-icon" aria-label={tr("Sluiten", "Close", "Schließen", "Fermer")} onClick={close}><X size={17} /></button>
    </header>
    <div className="pl-panel-body">
      <div className="pl-panel-facts">
        <StatusBadge tone={statusTone(current.status)}>{appointmentLabel(current.status, language)}</StatusBadge>
        {yacht && <span className="pl-panel-fact"><Sailboat size={15} aria-hidden="true" />{yacht}</span>}
        <span className="pl-panel-fact"><Avatar name={staff ?? "?"} size={22} />{staff ?? tr("Nog niet toegewezen", "Not assigned yet", "Noch nicht zugewiesen", "Pas encore attribué")}</span>
        {current.status === "confirmed" && <span className="pl-panel-ok"><CheckCircle2 size={14} aria-hidden="true" />{tr("Bevestigd in de agenda", "Confirmed in the calendar", "Im Kalender bestätigt", "Confirmé dans l’agenda")}</span>}
      </div>
      <ApiState error={fresh.error} retry={fresh.reload}><AppointmentDetails key={current.version} item={current} locale={locale} reload={() => { fresh.reload(); reload(); }} /></ApiState>
      <Link className="pl-link" href={`/${locale}/dashboard/planning/appointments/${current.id}`}>{tr("Volledige pagina openen", "Open full page", "Vollständige Seite öffnen", "Ouvrir la page complète")}<ExternalLink size={13} aria-hidden="true" /></Link>
    </div>
  </aside>;
}
