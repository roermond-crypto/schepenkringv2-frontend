"use client";

import Link from "next/link";
import "../planning.css";
import { useCalendarCopy } from "./calendar-language";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { consentedAttribution } from "../analytics-tracking";
import { appointmentLabel, calendarHref, dayIn, localFormat, scheduleZone, shiftDay, type AppointmentCase, type CalendarEvents, type ScheduleLocale, type SlotData } from "../calendar";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { useCalendarOnline } from "./calendar-connection";
import { readOffline, removeOffline, writeOffline } from "../offline-store";

/** Unsent viewing drafts stay on this device (per account and case, 14 days) until sent or discarded. */
const draftTtl = 14 * 86400 * 1000;

export function CaseAgenda({ caseId, locale }: { caseId: string; locale: ScheduleLocale }) {
  const [expanded, setExpanded] = useState(false);
  const { t } = useCalendarCopy(locale);
  return <div className="pl-case-agenda" aria-label="Agenda">
    <UpcomingSchedule caseId={caseId} locale={locale} />
    <div className="pl-case-actions">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{t("Schedule viewing", "Bezichtiging inplannen")}</button>
      <Link className="pl-link" href={calendarHref(locale) + "?case=" + encodeURIComponent(caseId)}>{t("Open full calendar", "Volledige kalender")}</Link>
    </div>
    {expanded && <ViewingFlow locale={locale} caseId={caseId} />}
  </div>;
}

export function UpcomingSchedule({ caseId, locale, viewingsOnly = false }: { caseId?: string; locale: ScheduleLocale; viewingsOnly?: boolean }) {
  const nl = locale === "nl";
  const { language, t } = useCalendarCopy(locale);
  const { account } = useSession();
  const today = dayIn(new Date());
  const query = new URLSearchParams({ from: shiftDay(today, -1) + "T00:00:00Z", to: shiftDay(today, 32) + "T00:00:00Z" });
  if (account.active_context.scope_id && account.active_context.scope_type === "location") {
    query.set("location_id", account.active_context.scope_id);
  } else if (account.active_context.scope_id && account.active_context.scope_type === "organization") {
    query.set("organization_id", account.active_context.scope_id);
  }
  const state = useApi<CalendarEvents>("/calendar/events?" + query);
  const next = state.result?.data.events.filter((item) => (!caseId || item.case_id === caseId) &&
    (!viewingsOnly || item.appointment_type === "viewing") &&
    (account.active_context.scope_type !== "case" || item.case_id === account.active_context.scope_id) &&
    Date.parse(item.ends_at_utc) > Date.now()).slice(0, 3);
  const day = (value: string, zone: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(language, { ...options, timeZone: zone }).format(new Date(value));
  return <ApiState error={state.error} retry={state.reload}>{next && (next.length ? <ul className="pl-upcoming">{next.map((item) => <li key={item.id}>
      <Link href={calendarHref(locale) + "?appointment=" + item.id}>
        <span className="pl-upcoming-date"><b>{day(item.starts_at_utc, item.timezone, { day: "numeric" })}</b><small>{day(item.starts_at_utc, item.timezone, { month: "short" })}</small></span>
        <span className="pl-upcoming-main"><strong>{appointmentLabel(item.appointment_type, language)}</strong><small>{day(item.starts_at_utc, item.timezone, { weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</small></span>
        <span className="pl-upcoming-state" data-state={item.status}>{appointmentLabel(item.status, language)}</span>
      </Link>
    </li>)}</ul> : <p className="pl-muted">{viewingsOnly ? (t("No upcoming viewings.", "Geen komende bezichtigingen."))
      : (t("No appointments in the next 31 days.", "Geen afspraken in de komende 31 dagen."))}</p>)}</ApiState>;
}

export function ViewingFlow({ locale, caseId, listingId, requestId, preferred, onBooked }: {
  locale: ScheduleLocale; caseId?: string; listingId?: string; requestId?: string; preferred?: string; onBooked?: () => void;
}) {
  const [opened, setOpened] = useState<string>();
  const nl = locale === "nl";
  const { language, t } = useCalendarCopy(locale);
  const active = caseId ?? opened;
  const state = useApi<AppointmentCase>(active ? "/cases/" + encodeURIComponent(active) : null);
  const item = state.result?.data;
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const openingAttempt = useRef<{ signature: string; key: string }>(null);

  async function openCase() {
    if (!listingId || busy) return;
    setFailure(undefined); setBusy(true);
    try {
      const body = { listing_id: listingId, intent: "viewing", attribution: consentedAttribution() };
      const signature = JSON.stringify(body);
      if (openingAttempt.current?.signature !== signature) openingAttempt.current = { signature, key: crypto.randomUUID() };
      const result = await api<{ case: AppointmentCase }>("/inquiries", {
        method: "POST", idempotencyKey: openingAttempt.current.key, body,
      });
      setOpened(result.data.case.id);
    } catch (error) { setFailure(error); }
    finally { setBusy(false); }
  }

  if (active) return <ApiState error={state.error} retry={state.reload}>{item && (
    item.status === "open" ? <CaseSlots key={item.id} item={item} locale={locale} refreshCase={state.reload} requestId={requestId} preferred={preferred} onBooked={onBooked} />
      : <p>{t("This case is closed.", "Dit dossier is gesloten.")}</p>
  )}</ApiState>;

  return <div className="schedule-agenda">
    <p>{t("Open a case to see times and request a viewing.", "Open een dossier om tijden te bekijken en een bezichtiging aan te vragen.")}</p>
    <button type="button" disabled={busy} onClick={() => void openCase()}>{t("Start viewing request", "Aanvraag starten")}</button>
    {failure != null && <p role="alert">{errorMessage(failure)}</p>}
  </div>;
}

function CaseSlots({ item, locale, refreshCase, requestId, preferred, onBooked }: {
  item: AppointmentCase; locale: ScheduleLocale; refreshCase: () => void; requestId?: string; preferred?: string; onBooked?: () => void;
}) {
  const { account, platformAdmin } = useSession();
  const nl = locale === "nl";
  const { language, t } = useCalendarCopy(locale);
  const online = useCalendarOnline();
  const draftName = "viewing-draft:" + account.id + ":" + item.id;
  const [queued, setQueuedState] = useState<{ preferred: string }>();
  useEffect(() => {
    if (requestId) return;
    const saved = readOffline<{ preferred: string }>(draftName, account.id);
    if (saved && typeof saved.preferred === "string") setQueuedState({ preferred: saved.preferred });
  }, [draftName, account.id, requestId]);
  const setQueued = (draft?: { preferred: string }) => {
    setQueuedState(draft);
    if (draft) writeOffline(draftName, account.id, { preferred: draft.preferred }, draftTtl);
  };
  const discardDraft = () => { setQueuedState(undefined); removeOffline(draftName); };
  const [from, setFrom] = useState(() => preferred && Date.parse(preferred) > Date.now() ? dayIn(preferred) : "");
  const [chosen, setChosen] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const [booked, setBooked] = useState<{ id: string; status: string }>();
  const attempt = useRef<{ signature: string; key: string }>(null);
  const participants = [...new Map(
    ([["buyer", item.buyer_id], ["broker", item.broker_id], ["seller", item.seller_id]] as const)
      .flatMap(([role, id]) => id == null ? [] : [[id, { user_id: id, role }] as const]),
  ).values()];
  const query = new URLSearchParams({ appointment_type: "viewing", days: "31" });
  if (item.location_id) query.set("location_id", item.location_id);
  if (item.listing_id) query.set("listing_id", item.listing_id);
  else query.set("yacht_id", item.yacht_id);
  if (from) query.set("from", from);
  const availabilityParticipants = new Set(participants.map((participant) => String(participant.user_id)));
  if (requestId) availabilityParticipants.add(String(account.id));
  for (const id of availabilityParticipants) query.append("participant_ids[]", id);
  const state = useApi<SlotData>(online && item.location_id && !submitted ? "/availability/slots?" + query : null);
  const result = state.result?.data;
  const zone = result?.timezone ?? scheduleZone;
  const currentDay = from || dayIn(new Date(), zone);
  const slots = result?.available_slots.slice(0, 5) ?? [];
  const chosenSlot = result?.available_slots.find((slot) => chosen ? slot.starts_at === chosen
    : preferred ? Date.parse(slot.starts_at) === Date.parse(preferred) : false);
  if (chosenSlot && !slots.includes(chosenSlot)) slots.push(chosenSlot);
  const selected = chosenSlot?.starts_at ?? result?.first_available_at ?? "";
  const lastSelection = useRef("");
  useEffect(() => { if (online) lastSelection.current = selected; }, [online, selected]);
  const canBook = Boolean(requestId && (platformAdmin ||
    (account.capabilities.includes("appointments.schedule") && account.capabilities.includes("appointments.approve"))));
  const mayBook = canBook && !!selected;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!online || queued) return;
    const book = Boolean(requestId);
    if (book && !mayBook) return;
    setBusy(true); setFailure(undefined);
    const path = book ? "/appointments" : "/cases/" + encodeURIComponent(item.id) + "/viewing-requests";
    const body = book ? {
      appointment_type: "viewing", case_id: item.id, request_id: requestId, location_id: item.location_id, starts_at: selected, timezone: zone,
      assignment_mode: "auto", participants,
    } : { appointment_type: "viewing", timezone: zone, preferred_slots: selected ? [selected] : [] };
    const version = book ? undefined : item.version;
    const signature = JSON.stringify([path, body, version]);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    try {
      const response = await api<{ id?: string; status?: string }>(path, {
        method: "POST", body, version, idempotencyKey: attempt.current.key,
      });
      if (book && response.data.id) setBooked({ id: response.data.id, status: response.data.status ?? "" });
      setSubmitted(true);
      removeOffline(draftName);
      // The request, its actions, the calendar and the counters reflect the booking straight away (no page reload).
      if (book) onBooked?.();
    } catch (error) { setFailure(error); }
    finally { setBusy(false); }
  }

  const details = failure instanceof ApiError ? failure.details as { alternatives?: unknown } | undefined : undefined;
  const alternatives = Array.isArray(details?.alternatives) ? details.alternatives.filter((time): time is string =>
    typeof time === "string" && Number.isFinite(Date.parse(time))) : [];
  if (submitted) return <p role="status">{booked ? <Link href={calendarHref(locale) + "?appointment=" + booked.id}>
    {appointmentLabel(booked.status, language)}
  </Link> : t("Viewing requested. No appointment has been booked yet.", "Bezichtiging aangevraagd. Er is nog geen afspraak geboekt.")}</p>;

  return <form className="workspace-fields schedule-form" onSubmit={submit}>
    {!online && <p role="status">{t("Offline. Requests are not submitted and do not reserve a time. Save a draft and review availability when online. Drafts are kept on this device for 14 days until you send or discard them.", "Offline. Aanvragen worden niet verzonden en reserveren geen tijd. Bewaar een concept en controleer de beschikbaarheid zodra je online bent. Concepten blijven 14 dagen op dit apparaat bewaard totdat je ze verzendt of verwijdert.")}</p>}
    {queued && <section className="schedule-agenda" aria-label={t("Unsent requests", "Niet verzonden aanvragen")}>
      <h3>{t("Not submitted · viewing request", "Niet verzonden · bezichtigingsaanvraag")}</h3>
      <p>{queued.preferred ? localFormat(language, zone).format(new Date(queued.preferred)) : t("No preferred time", "Zonder voorkeurstijd")}</p>
      <p>{t("No appointment is booked. Review live availability, then explicitly submit.", "Er is geen afspraak geboekt. Online beschikbaarheid controleren en daarna expliciet verzenden.")}</p>
      <button type="button" disabled={!online} onClick={() => { setChosen(queued.preferred); if (queued.preferred) setFrom(dayIn(queued.preferred, zone)); setQueuedState(undefined); state.reload(); }}>{t("Review availability", "Beschikbaarheid controleren")}</button>
      <button type="button" onClick={discardDraft}>{t("Discard draft", "Concept verwijderen")}</button>
    </section>}
    {item.location_id && <>
      <label>{t("Search from", "Zoeken vanaf")} <input type="date" value={currentDay} min={dayIn(new Date(), zone)}
        onChange={(event) => { if (event.target.value) setFrom(event.target.value); }} /></label>
      <div className="workspace-actions">{[10, 14, 30].map((days) => <button type="button" key={days}
        onClick={() => setFrom(shiftDay(currentDay, days))}>+{days} {t("days", "dagen")}</button>)}</div>
      <ApiState error={state.error} retry={state.reload}>{result && (slots.length ? <fieldset>
        <legend>{t("Available times", "Beschikbare tijden")} · {zone}</legend>
        {slots.map((slot) => <label className="schedule-radio" key={slot.starts_at}><input type="radio" name="slot"
          value={slot.starts_at} checked={selected === slot.starts_at} onChange={() => setChosen(slot.starts_at)} />
          <span>{localFormat(language, zone).format(new Date(slot.starts_at))}{slot.starts_at === result.first_available_at && (t(" · Earliest available", " · Eerst beschikbaar"))}</span></label>)}
      </fieldset> : <p>{t("There are no available times in this period.", "Geen tijden in deze periode.")}</p>)}</ApiState>
    </>}
    {!selected && !requestId && <p>{t("Request a viewing without a preferred time.", "Vraag een bezichtiging aan zonder voorkeurstijd.")}</p>}
    {failure != null && <p role="alert">{alternatives.length ? (failure as ApiError).message : errorMessage(failure)}</p>}
    {failure instanceof ApiError && failure.code === "VERSION_CONFLICT" && <button type="button" onClick={refreshCase}>
      {t("Reload case", "Dossier vernieuwen")}
    </button>}
    {!!alternatives.length && <div className="workspace-actions" aria-label={t("Alternative times", "Andere tijden")}>
      {alternatives.map((time) => <button type="button" key={time} onClick={() => {
        setFrom(dayIn(time, zone)); setChosen(time); setFailure(undefined); state.reload();
      }}>{localFormat(language, zone).format(new Date(time))}</button>)}
    </div>}
    <div className="workspace-actions">
      {!requestId && !online && <button type="button" disabled={!!queued} onClick={() => setQueued({ preferred: selected || chosen || lastSelection.current })}>{t("Save as unsent request", "Bewaren als niet verzonden aanvraag")}</button>}
      {!requestId && <button disabled={!online || !!queued || busy || Boolean(item.location_id && !result && !state.error)} type="submit">{t("Request viewing", "Bezichtiging aanvragen")}</button>}
      {canBook && <button disabled={!online || busy || !mayBook} type="submit">{t("Book appointment", "Afspraak boeken")}</button>}
    </div>
  </form>;
}
