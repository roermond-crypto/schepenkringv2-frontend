"use client";
import { Select } from "./ui-select";
import { translate } from "../i18n";
import { useCalendarCopy } from "./calendar-language";

import { useRef, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { appointmentLabel, dayIn, localFormat, scheduleZone, type CalendarAppointment, type ScheduleLocale, type SlotData } from "../calendar";
import { ApiState, useApi } from "./api-state";
import { useUnsavedChanges } from "./unsaved-changes";
import { useSession } from "./session-workspace";
import { AddressMarinaPicker } from "./address-marina-picker";

type Service = { code: string; label_i18n: Record<string, string>; requires_yacht: boolean };
type Yacht = { id: string; make: string; model: string };

export function NewAppointment({ locale, location, locations, booked }: {
  locale: ScheduleLocale; location?: string | null; locations?: { id: string; name: string }[]; booked: (id: string) => void;
}) {
  const nl = locale === "nl";
  const [expanded, setExpanded] = useState(false);
  return <section className="schedule-agenda">
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{translate(locale, { nl: "Nieuwe afspraak", en: "New appointment", de: "Neuer Termin", fr: "Nouveau rendez-vous" })}</button>
    {expanded && <BookingForm locale={locale} location={location} locations={locations} booked={(id) => { setExpanded(false); booked(id); }} />}
  </section>;
}

export function BookingForm({ locale, location, locations, booked }: {
  locale: ScheduleLocale; location?: string | null; locations?: { id: string; name: string }[]; booked: (id: string) => void;
}) {
  const { account } = useSession();
  const nl = locale === "nl";
  const { t } = useCalendarCopy(locale);
  const services = useApi<Service[]>("/appointment-types");
  const [code, setCode] = useState("");
  const [selectedLocation, setSelectedLocation] = useState(location ?? "");
  const [yacht, setYacht] = useState("");
  const [from, setFrom] = useState("");
  const [selected, setSelected] = useState("");
  useUnsavedChanges(Boolean(code || yacht || from || selected), nl);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const attempt = useRef<{ signature: string; key: string }>(null);
  const service = services.result?.data.find((item) => item.code === code);
  const yachts = useApi<Yacht[]>(service?.requires_yacht ? "/yachts?limit=50" : null);
  const marina = location || selectedLocation;
  const params = new URLSearchParams({ location_id: marina, appointment_type: code, days: "31" });
  if (service?.requires_yacht && yacht) params.set("yacht_id", yacht);
  if (from) params.set("from", from);
  params.append("participant_ids[]", account.id);
  const ready = Boolean(marina && service && (!service.requires_yacht || yacht));
  const slots = useApi<SlotData>(ready ? "/availability/slots?" + params : null);
  const data = slots.result?.data;
  const zone = data?.timezone ?? scheduleZone;
  const options = data?.available_slots.slice(0, 5) ?? [];
  const choice = data?.available_slots.find((slot) => slot.starts_at === selected);
  if (choice && !options.includes(choice)) options.push(choice);
  const start = choice?.starts_at ?? data?.first_available_at;
  const details = failure instanceof ApiError ? failure.details as { alternatives?: unknown } | undefined : undefined;
  const alternatives = Array.isArray(details?.alternatives) ? details.alternatives.filter((time): time is string =>
    typeof time === "string" && Number.isFinite(Date.parse(time))) : [];
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || !start || pending) return;
    const body = { appointment_type: code, location_id: marina, starts_at: start, timezone: zone, assignment_mode: "auto",
      ...(service?.requires_yacht ? { yacht_id: yacht } : {}) };
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    setPending(true); setFailure(undefined);
    try {
      const { data } = await api<CalendarAppointment>("/appointments", { method: "POST", body, idempotencyKey: attempt.current.key });
      booked(data.id);
    } catch (error) { setFailure(error); }
    finally { setPending(false); }
  }
  return <form className="workspace-fields schedule-form" onSubmit={submit}>
    <ApiState error={services.error} retry={services.reload}>{services.result && <label>{t("Appointment type", "Type afspraak")}
      <Select value={code} onChange={(event) => { setCode(event.target.value); setSelected(""); setFailure(undefined); }}>
        <option value="">{t("Choose a type", "Kies een type")}</option>
        {services.result.data.map((type) => <option value={type.code} key={type.code}>{type.label_i18n[locale] || appointmentLabel(type.code, locale)}</option>)}
      </Select>
    </label>}</ApiState>
    {!location && <AddressMarinaPicker kind="marina" title={t("Marina", "Jachthaven")} locale={locale}
      locations={locations ?? []} value={selectedLocation} allowSuggestions onConfirm={id => {
        setSelectedLocation(id); setSelected(""); setFailure(undefined);
      }} />}
    {service?.requires_yacht && <ApiState error={yachts.error} retry={yachts.reload}>{yachts.result && <label>{t("Yacht", "Jacht")}
      <Select value={yacht} onChange={(event) => { setYacht(event.target.value); setSelected(""); setFailure(undefined); }}>
        <option value="">{t("Choose a yacht", "Kies een jacht")}</option>
        {yachts.result.data.map((item) => <option value={item.id} key={item.id}>{item.make} {item.model}</option>)}
      </Select></label>}</ApiState>}
    {ready && <>
      <label>{t("Search from", "Zoeken vanaf")}<input type="date" value={from || dayIn(new Date(), zone)} min={dayIn(new Date(), zone)}
        onChange={(event) => { if (event.target.value) { setFrom(event.target.value); setSelected(""); setFailure(undefined); } }} /></label>
      <ApiState error={slots.error} retry={slots.reload}>{data && (options.length ? <fieldset>
        <legend>{t("Available times", "Beschikbare tijden")} · {zone}</legend>
        {options.map((slot) => <label key={slot.starts_at} className="schedule-radio"><input type="radio" name="start"
          checked={start === slot.starts_at} onChange={() => setSelected(slot.starts_at)} />
          {localFormat(locale, zone).format(new Date(slot.starts_at))}
        </label>)}
      </fieldset> : <p>{t("There are no available times in this period.", "Geen tijden in deze periode.")}</p>)}</ApiState>
    </>}
    {failure != null && <p role="alert">{alternatives.length ? (failure as ApiError).message : errorMessage(failure)}</p>}
    {!!alternatives.length && <div className="workspace-actions">{alternatives.map((time) => <button type="button" key={time}
      onClick={() => { setFrom(dayIn(time, zone)); setSelected(time); setFailure(undefined); slots.reload(); }}>
      {localFormat(locale, zone).format(new Date(time))}
    </button>)}</div>}
    <div className="ns-form-actions"><button type="submit" disabled={!ready || !start || pending}>{t("Book appointment", "Afspraak boeken")}</button></div>
  </form>;
}
