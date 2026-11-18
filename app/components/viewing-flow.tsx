"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { appointmentLabel, calendarHref, dayIn, localFormat, scheduleZone, shiftDay, type AppointmentCase, type CalendarEvents, type ScheduleLocale, type SlotData } from "../calendar";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";

export function CaseAgenda({ caseId, locale }: { caseId: string; locale: ScheduleLocale }) {
  const [expanded, setExpanded] = useState(false);
  const nl = locale === "nl";
  return <aside className="schedule-agenda" aria-label="Agenda">
    <h3>Agenda</h3>
    <div className="workspace-actions">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {nl ? "Bezichtiging inplannen" : "Schedule viewing"}
      </button>
      <Link href={calendarHref(locale) + "?case=" + encodeURIComponent(caseId)}>
        {nl ? "Volledige kalender" : "Open full calendar"}
      </Link>
    </div>
    <UpcomingSchedule caseId={caseId} locale={locale} />
    {expanded && <ViewingFlow locale={locale} caseId={caseId} />}
  </aside>;
}

export function UpcomingSchedule({ caseId, locale, viewingsOnly = false }: { caseId?: string; locale: ScheduleLocale; viewingsOnly?: boolean }) {
  const nl = locale === "nl";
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
  return <ApiState error={state.error} retry={state.reload}>{next && (next.length ? <ul>{next.map((item) => <li key={item.id}>
      <Link href={calendarHref(locale) + "?appointment=" + item.id}>
        {localFormat(locale, item.timezone).format(new Date(item.starts_at_utc))} · {appointmentLabel(item.appointment_type, locale)}
      </Link> · {appointmentLabel(item.status, locale)}
    </li>)}</ul> : <p>{viewingsOnly ? (nl ? "Geen komende bezichtigingen." : "No upcoming viewings.")
      : (nl ? "Geen afspraken in de komende 31 dagen." : "No appointments in the next 31 days.")}</p>)}</ApiState>;
}

export function ViewingFlow({ locale, caseId, listingId, requestId, preferred }: {
  locale: ScheduleLocale; caseId?: string; listingId?: string; requestId?: string; preferred?: string;
}) {
  const [opened, setOpened] = useState<string>();
  const nl = locale === "nl";
  const active = caseId ?? opened;
  const state = useApi<AppointmentCase>(active ? "/cases/" + encodeURIComponent(active) : null);
  const item = state.result?.data;
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const openingKey = useRef<string>(null);

  async function openCase() {
    if (!listingId || busy) return;
    setFailure(undefined); setBusy(true);
    try {
      openingKey.current ??= crypto.randomUUID();
      const result = await api<{ case: AppointmentCase }>("/inquiries", {
        method: "POST", idempotencyKey: openingKey.current, body: { listing_id: listingId, intent: "viewing" },
      });
      setOpened(result.data.case.id);
    } catch (error) { setFailure(error); }
    finally { setBusy(false); }
  }

  if (active) return <ApiState error={state.error} retry={state.reload}>{item && (
    item.status === "open" ? <CaseSlots key={item.id} item={item} locale={locale} refreshCase={state.reload} requestId={requestId} preferred={preferred} />
      : <p>{nl ? "Dit dossier is gesloten." : "This case is closed."}</p>
  )}</ApiState>;

  return <div className="schedule-agenda">
    <p>{nl ? "Open een dossier om tijden te bekijken en een bezichtiging aan te vragen." : "Open a case to see times and request a viewing."}</p>
    <button type="button" disabled={busy} onClick={() => void openCase()}>{nl ? "Aanvraag starten" : "Start viewing request"}</button>
    {failure != null && <p role="alert">{errorMessage(failure)}</p>}
  </div>;
}

function CaseSlots({ item, locale, refreshCase, requestId, preferred }: {
  item: AppointmentCase; locale: ScheduleLocale; refreshCase: () => void; requestId?: string; preferred?: string;
}) {
  const { account, platformAdmin } = useSession();
  const nl = locale === "nl";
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
  const state = useApi<SlotData>(item.location_id && !submitted ? "/availability/slots?" + query : null);
  const result = state.result?.data;
  const zone = result?.timezone ?? scheduleZone;
  const currentDay = from || dayIn(new Date(), zone);
  const slots = result?.available_slots.slice(0, 5) ?? [];
  const chosenSlot = result?.available_slots.find((slot) => chosen ? slot.starts_at === chosen
    : preferred ? Date.parse(slot.starts_at) === Date.parse(preferred) : false);
  if (chosenSlot && !slots.includes(chosenSlot)) slots.push(chosenSlot);
  const selected = chosenSlot?.starts_at ?? result?.first_available_at ?? "";
  const canBook = Boolean(requestId && (platformAdmin ||
    (account.capabilities.includes("appointments.schedule") && account.capabilities.includes("appointments.approve"))));
  const mayBook = canBook && !!selected;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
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
    } catch (error) { setFailure(error); }
    finally { setBusy(false); }
  }

  const details = failure instanceof ApiError ? failure.details as { alternatives?: unknown } | undefined : undefined;
  const alternatives = Array.isArray(details?.alternatives) ? details.alternatives.filter((time): time is string =>
    typeof time === "string" && Number.isFinite(Date.parse(time))) : [];
  if (submitted) return <p role="status">{booked ? <Link href={calendarHref(locale) + "?appointment=" + booked.id}>
    {appointmentLabel(booked.status, locale)}
  </Link> : nl ? "Bezichtiging aangevraagd. Er is nog geen afspraak geboekt." : "Viewing requested. No appointment has been booked yet."}</p>;

  return <form className="workspace-fields schedule-form" onSubmit={submit}>
    {item.location_id && <>
      <label>{nl ? "Zoeken vanaf" : "Search from"} <input type="date" value={currentDay} min={dayIn(new Date(), zone)}
        onChange={(event) => { if (event.target.value) setFrom(event.target.value); }} /></label>
      <div className="workspace-actions">{[10, 14, 30].map((days) => <button type="button" key={days}
        onClick={() => setFrom(shiftDay(currentDay, days))}>+{days} {nl ? "dagen" : "days"}</button>)}</div>
      <ApiState error={state.error} retry={state.reload}>{result && (slots.length ? <fieldset>
        <legend>{nl ? "Beschikbare tijden" : "Available times"} · {zone}</legend>
        {slots.map((slot) => <label className="schedule-radio" key={slot.starts_at}><input type="radio" name="slot"
          value={slot.starts_at} checked={selected === slot.starts_at} onChange={() => setChosen(slot.starts_at)} />
          <span>{localFormat(locale, zone).format(new Date(slot.starts_at))}{slot.starts_at === result.first_available_at && (nl ? " · Eerst beschikbaar" : " · Earliest available")}</span></label>)}
      </fieldset> : <p>{nl ? "Geen tijden in deze periode." : "There are no available times in this period."}</p>)}</ApiState>
    </>}
    {!selected && !requestId && <p>{nl ? "Vraag een bezichtiging aan zonder voorkeurstijd." : "Request a viewing without a preferred time."}</p>}
    {failure != null && <p role="alert">{alternatives.length ? (failure as ApiError).message : errorMessage(failure)}</p>}
    {failure instanceof ApiError && failure.code === "VERSION_CONFLICT" && <button type="button" onClick={refreshCase}>
      {nl ? "Dossier vernieuwen" : "Reload case"}
    </button>}
    {!!alternatives.length && <div className="workspace-actions" aria-label={nl ? "Andere tijden" : "Alternative times"}>
      {alternatives.map((time) => <button type="button" key={time} onClick={() => {
        setFrom(dayIn(time, zone)); setChosen(time); setFailure(undefined); state.reload();
      }}>{localFormat(locale, zone).format(new Date(time))}</button>)}
    </div>}
    <div className="workspace-actions">
      {!requestId && <button disabled={busy || Boolean(item.location_id && !result && !state.error)} type="submit">{nl ? "Bezichtiging aanvragen" : "Request viewing"}</button>}
      {canBook && <button disabled={busy || !mayBook} type="submit">{nl ? "Afspraak boeken" : "Book appointment"}</button>}
    </div>
  </form>;
}
