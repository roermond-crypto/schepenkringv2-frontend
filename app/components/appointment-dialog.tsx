"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { api, ApiError, errorMessage, signedApiPath } from "../api-client";
import { appointmentLabel, calendarHref, localFormat, timeIn, type CalendarAppointment, type ScheduleLocale } from "../calendar";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { useUnsavedChanges } from "./unsaved-changes";

type Action = "confirm" | "cancel" | "decline" | "reschedule" | "complete";

export function AppointmentDialog({ id, locale, close, changed }: {
  id: string; locale: ScheduleLocale; close: () => void; changed: () => void;
}) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const state = useApi<CalendarAppointment>("/appointments/" + encodeURIComponent(id));
  const nl = locale === "nl";
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return <dialog className="schedule-dialog" ref={dialog} aria-labelledby={title} onCancel={(event) => { event.preventDefault(); close(); }}>
    <header className="workspace-actions">
      <h2 id={title}>{state.result ? appointmentLabel(state.result.data.appointment_type, locale) : nl ? "Afspraak" : "Appointment"}</h2>
      <button type="button" onClick={close}>{nl ? "Sluiten" : "Close"}</button>
    </header>
    <ApiState error={state.error} retry={state.reload}>
      {state.result && <AppointmentDetails key={state.result.data.version} item={state.result.data} locale={locale} reload={() => { state.reload(); changed(); }} />}
    </ApiState>
  </dialog>;
}

export function AppointmentDetails({ item, locale, reload, pageMode = false, edit = false }: { item: CalendarAppointment; locale: ScheduleLocale; reload: () => void; pageMode?: boolean; edit?: boolean }) {
  const { account, platformAdmin } = useSession();
  const nl = locale === "nl";
  const t = (en: string, dutch: string) => nl ? dutch : en;
  const f = localFormat(locale, item.timezone);
  const path = "/appointments/" + encodeURIComponent(item.id);
  const approver = platformAdmin || account.capabilities.includes("appointments.approve");
  const canSchedule = platformAdmin || account.capabilities.includes("appointments.schedule");
  const open = ["confirmed", "hold", "pending_approval"].includes(item.status);
  const ownParticipant = item.participants.find((part) => String(part.user_id) === String(account.id));
  const [action, setAction] = useState<Action | undefined>(edit && canSchedule && open ? "reschedule" : undefined);
  const [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty, nl);
  const [time, setTime] = useState("");
  const [offsetTime, setOffsetTime] = useState("");
  const [reason, setReason] = useState("");
  const [outcome, setOutcome] = useState("completed");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const attempt = useRef<{ signature: string; key: string }>(null);
  const info = failure instanceof ApiError ? failure.details as { alternatives?: unknown; offsets?: unknown } | undefined : undefined;
  const alternatives = Array.isArray(info?.alternatives) ? info.alternatives.filter((value): value is string =>
    typeof value === "string" && Number.isFinite(Date.parse(value))) : [];
  const offsets = Array.isArray(info?.offsets) ? info.offsets.filter((value): value is string =>
    typeof value === "string" && /^[+-]\d\d:\d\d$/.test(value)) : [];
  const actions: [Action, string][] = [];
  if (!item.needs_assignment && ((item.status === "pending_approval" && approver) || (item.status === "hold" && canSchedule))) {
    actions.push(["confirm", t("Confirm", "Bevestigen")]);
  }
  if (open && canSchedule) actions.push(["reschedule", t("Reschedule", "Verplaatsen")], ["cancel", t("Cancel appointment", "Afspraak annuleren")]);
  if (approver && item.status === "pending_approval") actions.push(["decline", t("Decline", "Afwijzen")]);
  if (approver && item.status === "confirmed" && Date.parse(item.starts_at_utc) <= Date.now()) actions.push(["complete", t("Record outcome", "Uitkomst vastleggen")]);

  async function send(suffix: string, body?: unknown, download = false) {
    if (busy) return;
    setBusy(true); setFailure(undefined);
    const signature = JSON.stringify([suffix, body, item.version]);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    try {
      const result = await api<{ download_url?: string }>(path + "/" + suffix, {
        body, method: "POST", version: item.version, idempotencyKey: attempt.current.key,
      });
      if (download && result.data.download_url) {
        window.location.assign(signedApiPath(result.data.download_url, path + "/ics"));
        attempt.current = null;
      } else {setDirty(false); reload();}
    } catch (error) { setFailure(error); }
    finally { setBusy(false); }
  }

  return <>
    <dl className="schedule-details">
      <dt>Status</dt><dd>{appointmentLabel(item.status, locale)}</dd>
      <dt>{t("From", "Van")}</dt><dd><time dateTime={item.starts_at_utc}>{f.format(new Date(item.starts_at_utc))}</time></dd>
      <dt>{t("Until", "Tot")}</dt><dd><time dateTime={item.ends_at_utc}>{f.format(new Date(item.ends_at_utc))}</time> · {item.timezone}</dd>
      {item.case_id && <><dt>{t("Case", "Dossier")}</dt><dd><Link href={calendarHref(locale) + "?case=" + item.case_id}>{t("Open case agenda", "Open dossieragenda")}</Link></dd></>}
      {item.hold_expires_at && <><dt>{t("Hold expires", "Reservering verloopt")}</dt><dd>{f.format(new Date(item.hold_expires_at))}</dd></>}
      {item.notes_private && <><dt>{t("Private notes", "Privénotities")}</dt><dd>{item.notes_private}</dd></>}
    </dl>
    {item.needs_assignment && <p>{t("Staff assignment required.", "Er moet een medewerker worden toegewezen.")}</p>}
    {item.dimension_review && <p>{t("Yacht dimensions need review.", "Afmetingen van het jacht moeten worden gecontroleerd.")}</p>}
    <div className="workspace-actions">
      {(!pageMode || edit ? actions : []).map(([value, label]) => <button key={value} type="button" disabled={busy} aria-pressed={action === value} onClick={() => {
        setAction(action === value ? undefined : value); setFailure(undefined); setReason(""); setTime(""); setOffsetTime("");
      }}>{label}</button>)}
      <button type="button" disabled={busy} onClick={() => void send("ics-links", undefined, true)}>{t("Download calendar invite", "Download agenda-uitnodiging")}</button>
    </div>
    {open && ownParticipant && <label className="schedule-attendance">{t("My attendance", "Mijn aanwezigheid")}
      <select disabled={busy} value={ownParticipant.attendance} onChange={(event) => void send("participants/" + encodeURIComponent(ownParticipant.id) + "/respond", { attendance: event.target.value })}>
        {ownParticipant.attendance === "invited" && <option value="invited" disabled>{t("Invited", "Uitgenodigd")}</option>}
        <option value="accepted">{t("Accept", "Accepteren")}</option>
        <option value="tentative">{t("Maybe", "Misschien")}</option>
        <option value="declined">{t("Decline", "Afwijzen")}</option>
      </select>
    </label>}
    {action && <form className="workspace-fields schedule-form" onChange={() => setDirty(true)} onSubmit={(event) => {
      event.preventDefault();
      void send(action, action === "reschedule" ? { starts_at: offsetTime || time, timezone: item.timezone }
        : action === "cancel" || action === "decline" ? { reason }
        : action === "complete" ? { outcome } : undefined);
    }}>
      {action === "reschedule" && <label>{t("New time", "Nieuwe tijd")} · {item.timezone}<input required type="datetime-local" value={time}
        onChange={(event) => { setTime(event.target.value); setOffsetTime(""); setFailure(undefined); }} /></label>}
      {action === "reschedule" && offsetTime && <p>{f.format(new Date(offsetTime))} · UTC{offsetTime.slice(-6)}</p>}
      {(action === "cancel" || action === "decline") && <label>{t("Reason", "Reden")}<textarea required maxLength={500} value={reason}
        onChange={(event) => setReason(event.target.value)} /></label>}
      {action === "complete" && <label>{t("Outcome", "Uitkomst")}<select value={outcome} onChange={(event) => setOutcome(event.target.value)}>
        <option value="completed">{appointmentLabel("completed", locale)}</option><option value="no_show">{appointmentLabel("no_show", locale)}</option>
      </select></label>}
      <div className="ns-form-actions"><button disabled={busy} type="submit">{t("Apply change", "Wijziging toepassen")}</button></div>
    </form>}
    {failure != null && <p role="alert">{alternatives.length ? (failure as ApiError).message : errorMessage(failure)}</p>}
    {failure instanceof ApiError && failure.code === "VERSION_CONFLICT" && <button type="button" onClick={reload}>{t("Reload appointment", "Afspraak vernieuwen")}</button>}
    {action === "reschedule" && alternatives.length > 0 && <div className="workspace-actions" aria-label={t("Alternative times", "Andere tijden")}>
      {alternatives.map((start) => <button disabled={busy} key={start} type="button"
        onClick={() => { const local = timeIn(start, item.timezone); setTime(local.slice(0, 16)); setOffsetTime(local); setFailure(undefined); }}>
        {f.format(new Date(start))}</button>)}
    </div>}
    {action === "reschedule" && offsets.length > 0 && <div className="workspace-actions" aria-label={t("Choose time offset", "Kies tijdsverschil")}>
      {offsets.map((offset) => <button disabled={busy} key={offset} type="button"
        onClick={() => { setOffsetTime(time + offset); setFailure(undefined); }}>{offset}</button>)}
    </div>}
  </>;
}
