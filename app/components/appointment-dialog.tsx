"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import { calendarProblem, useCalendarCopy } from "./calendar-language";
import { usePeople } from "./sales-context";
import { Avatar } from "./ui";
import { translate } from "../i18n";
import { useEffect, useId, useRef, useState } from "react";
import { api, ApiError, errorMessage, signedApiPath } from "../api-client";
import { appointmentLabel, calendarHref, localFormat, timeIn, type CalendarAppointment, type ScheduleLocale } from "../calendar";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { useUnsavedChanges } from "./unsaved-changes";
import { useCalendarOnline } from "./calendar-connection";

type Action = "confirm" | "cancel" | "decline" | "reschedule" | "complete" | "assign";

export function AppointmentDialog({ id, locale, close, changed }: {
  id: string; locale: ScheduleLocale; close: () => void; changed: () => void;
}) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const state = useApi<CalendarAppointment>("/appointments/" + encodeURIComponent(id));
  const nl = locale === "nl";
  const { language, t } = useCalendarCopy(locale);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return <dialog className="schedule-dialog" ref={dialog} aria-labelledby={title} onCancel={(event) => { event.preventDefault(); close(); }}>
    <header className="workspace-actions">
      <h2 id={title}>{state.result ? appointmentLabel(state.result.data.appointment_type, language) : t("Appointment", "Afspraak")}</h2>
      <button type="button" onClick={close}>{t("Close", "Sluiten")}</button>
    </header>
    <ApiState error={state.error} retry={state.reload}>
      {state.result && <AppointmentDetails key={state.result.data.version} item={state.result.data} locale={locale} reload={() => { state.reload(); changed(); }} />}
    </ApiState>
  </dialog>;
}

export function AppointmentDetails({ item, locale, reload, pageMode = false, edit = false }: { item: CalendarAppointment; locale: ScheduleLocale; reload: () => void; pageMode?: boolean; edit?: boolean }) {
  const { account, platformAdmin } = useSession();
  const online = useCalendarOnline();
  const nl = locale === "nl";
  const { language, t } = useCalendarCopy(locale);

  const f = localFormat(language, item.timezone);
  const people = usePeople(item.participants.map(part => part.user_id));
  const attendance = (value: string) => value === "accepted" ? translate(locale, { nl: "Aanwezig", en: "Attending", de: "Nimmt teil", fr: "Présent" }) : value === "declined" ? translate(locale, { nl: "Afwezig", en: "Not attending", de: "Nimmt nicht teil", fr: "Absent" }) : value === "tentative" ? translate(locale, { nl: "Misschien", en: "Maybe", de: "Vielleicht", fr: "Peut-être" }) : translate(locale, { nl: "Uitgenodigd", en: "Invited", de: "Eingeladen", fr: "Invité" });
  const path = "/appointments/" + encodeURIComponent(item.id);
  const approver = platformAdmin || account.capabilities.includes("appointments.approve");
  const canSchedule = platformAdmin || account.capabilities.includes("appointments.schedule");
  const open = ["confirmed", "hold", "pending_approval"].includes(item.status);
  const ownParticipant = item.participants.find((part) => String(part.user_id) === String(account.id));
  const [action, setAction] = useState<Action | undefined>(edit && canSchedule && open ? "reschedule" : undefined);
  const [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty, nl);
  const [time, setTime] = useState("");
  const [role, setRole] = useState("");
  const [resource, setResource] = useState("");
  const types = useApi<{ code: string; required_roles: string[] }[]>(approver && open ? "/appointment-types" : null);
  const requiredRoles = types.result?.data.find(type => type.code === item.appointment_type)?.required_roles.filter(value => ["broker", "staff", "manager"].includes(value)) ?? [];
  const resources = useApi<{ id: string; name: string; kind: string; active: boolean; user_id: number | null }[]>(approver && open ? "/resources?location_id=" + encodeURIComponent(item.location_id) : null);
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
  // Confirm appears only when the server's live berth-fit recheck passes; a local tick can never unlock it.
  const fitPassed = !item.dimension_review || item.dimension_check?.status === "fit";
  const dimensionNames: Record<string, string> = { loa_cm: t("Length", "Lengte"), beam_cm: t("Beam", "Breedte"), draft_cm: t("Draft", "Diepgang") };
  if (!item.needs_assignment && fitPassed && !item.workflow_blocker && ((item.status === "pending_approval" && approver) || (item.status === "hold" && canSchedule))) {
    actions.push(["confirm", t("Confirm", "Bevestigen")]);
  }
  if (open && canSchedule) actions.push(["reschedule", t("Reschedule", "Verplaatsen")], ["cancel", t("Cancel appointment", "Afspraak annuleren")]);
  if (open && approver) actions.push(["assign", t("Assign or replace staff", "Medewerker toewijzen of vervangen")]);
  if (approver && item.status === "pending_approval") actions.push(["decline", t("Decline", "Afwijzen")]);
  if (approver && item.status === "confirmed" && Date.parse(item.starts_at_utc) <= Date.now()) actions.push(["complete", t("Record outcome", "Uitkomst vastleggen")]);

  async function send(suffix: string, body?: unknown, download = false) {
    if (busy || !online) return;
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
    {!online && <p role="status">{t("Offline · appointment is read-only.", "Offline · afspraak is alleen-lezen.")}</p>}
    <dl className="schedule-details">
      <dt>{t("Status", "Status")}</dt><dd>{appointmentLabel(item.status, language)}</dd>
      <dt>{t("From", "Van")}</dt><dd><time dateTime={item.starts_at_utc}>{f.format(new Date(item.starts_at_utc))}</time></dd>
      <dt>{t("Until", "Tot")}</dt><dd><time dateTime={item.ends_at_utc}>{f.format(new Date(item.ends_at_utc))}</time> · {item.timezone}</dd>
      {item.case_id && <><dt>{t("Case", "Dossier")}</dt><dd><Link href={calendarHref(locale) + "?case=" + item.case_id}>{t("Open case agenda", "Open dossieragenda")}</Link></dd></>}
      {item.hold_expires_at && <><dt>{t("Hold expires", "Reservering verloopt")}</dt><dd>{f.format(new Date(item.hold_expires_at))}</dd></>}
      {item.notes_private && <><dt>{t("Private notes", "Privénotities")}</dt><dd>{item.notes_private}</dd></>}
    </dl>
    {item.needs_assignment && <p>{t("Staff assignment required.", "Er moet een medewerker worden toegewezen.")}</p>}
    {item.dimension_review && (item.dimension_check?.status === "fit"
      ? <p role="status">{t("Server recheck: the yacht’s recorded dimensions fit the reserved berth. Confirming checks this again.", "Servercontrole: de vastgelegde jachtafmetingen passen in de gereserveerde ligplaats. Bij bevestigen wordt dit opnieuw gecontroleerd.")}</p>
      : item.dimension_check?.status === "misfit"
        ? <p role="alert">{t("Server recheck: the yacht’s recorded dimensions do not fit the reserved berth. Reschedule or assign another berth.", "Servercontrole: de vastgelegde jachtafmetingen passen niet in de gereserveerde ligplaats. Verplaats de afspraak of kies een andere ligplaats.")}</p>
        : <p role="status">{t("Confirmation is blocked until the yacht dimensions and berth fit have been verified in the dossier. Reload after verification.", "Bevestigen is geblokkeerd totdat de jachtafmetingen en ligplaats in het dossier zijn gecontroleerd. Vernieuw daarna de afspraak.")}
          {!!item.dimension_check?.missing.length && <> {t("Missing in the dossier", "Ontbreekt in het dossier")}: {item.dimension_check.missing.map(key => dimensionNames[key] ?? key).join(", ")}.</>}</p>)}
    {item.dimension_review && item.dimension_check && <p className="pl-muted">{t("Last server recheck", "Laatste servercontrole")}: {f.format(new Date(item.dimension_check.checked_at))}</p>}
    {item.workflow_blocker && <p role="status">{t("Confirmation is waiting for workflow or identity checks", "Bevestigen wacht op workflow- of identiteitscontroles")}: {item.workflow_blocker.replaceAll("_", " ")}</p>}
    {item.workflow_instance_id && <Link href={`/workflow-instances/${encodeURIComponent(item.workflow_instance_id)}`}>{t("Open approval workflow", "Goedkeuringsworkflow openen")}</Link>}
    {(item.needs_assignment || item.dimension_review || item.workflow_blocker) && <button type="button" disabled={busy} onClick={reload}>{item.dimension_review ? t("Recheck berth fit", "Ligplaats opnieuw controleren") : t("Reload appointment", "Afspraak vernieuwen")}</button>}
    <ul className="ap-people">{item.participants.map(part => { const name = people(part.user_id); const role = appointmentLabel(part.role, language); return <li key={part.id}><Avatar name={name ?? role} size={26} /><span>{name ?? role}<br /><small>{name ? role + " · " : ""}{attendance(part.attendance)}</small></span></li>; })}</ul>
    {!!item.email_deliveries?.length && <details><summary>{t("Email delivery", "E-mailbezorging")}</summary><ul>{item.email_deliveries.map(delivery => <li key={delivery.id}>{delivery.status}{delivery.reason_code && ` · ${delivery.reason_code}`}</li>)}</ul></details>}
    <div className="workspace-actions">
      {(!pageMode || edit ? actions : []).map(([value, label]) => <button key={value} type="button" disabled={busy || !online} aria-pressed={action === value} onClick={() => {
        setAction(action === value ? undefined : value); setFailure(undefined); setReason(""); setTime(""); setOffsetTime("");
      }}>{label}</button>)}
      <button type="button" disabled={busy || !online} onClick={() => void send("ics-links", undefined, true)}>{t("Download calendar invite", "Download agenda-uitnodiging")}</button>
    </div>
    {open && ownParticipant && <label className="schedule-attendance">{t("My attendance", "Mijn aanwezigheid")}
      <Select disabled={busy || !online} value={ownParticipant.attendance} onChange={(event) => void send("participants/" + encodeURIComponent(ownParticipant.id) + "/respond", { attendance: event.target.value })}>
        {ownParticipant.attendance === "invited" && <option value="invited" disabled>{t("Invited", "Uitgenodigd")}</option>}
        <option value="accepted">{t("Accept", "Accepteren")}</option>
        <option value="tentative">{t("Maybe", "Misschien")}</option>
        <option value="declined">{t("Decline", "Afwijzen")}</option>
      </Select>
    </label>}
    {action && <form className="workspace-fields schedule-form" onChange={() => setDirty(true)} onSubmit={(event) => {
      event.preventDefault();
      void send(action, action === "assign" ? { resource_id: resource, role, reason } : action === "reschedule" ? { starts_at: offsetTime || time, timezone: item.timezone }
        : action === "cancel" || action === "decline" ? { reason }
        : action === "complete" ? { outcome } : undefined);
    }}>
      {action === "reschedule" && <label>{t("New time", "Nieuwe tijd")} · {item.timezone}<input required type="datetime-local" value={time}
        onChange={(event) => { setTime(event.target.value); setOffsetTime(""); setFailure(undefined); }} /></label>}
      {action === "reschedule" && offsetTime && <p>{f.format(new Date(offsetTime))} · UTC{offsetTime.slice(-6)}</p>}
      {action === "assign" && <>
        <ApiState error={types.error} retry={types.reload}>{types.result && <label>{t("Required role", "Vereiste rol")}<Select required value={role} onChange={event => { setRole(event.target.value); setResource(""); }}>
          <option value="" disabled>{t("Choose role", "Kies rol")}</option>{Array.from(new Set([role, ...requiredRoles])).filter(value => requiredRoles.includes(value)).map(value => <option key={value} value={value}>{appointmentLabel(value, language)}</option>)}
        </Select></label>}</ApiState>
        <ApiState error={resources.error} retry={resources.reload}>{resources.result && <label>{t("Staff resource", "Medewerker")}<Select required value={resource} onChange={event => setResource(event.target.value)}>
          <option value="">{t("Choose staff", "Kies medewerker")}</option>{resources.result.data.filter(value => value.active && value.user_id && value.kind === (role === "broker" ? "broker" : "employee")).map(value => <option key={value.id} value={value.id}>{value.name}</option>)}
        </Select></label>}</ApiState>
        <p>{t("Availability, skills and permissions are checked when you apply the assignment.", "Beschikbaarheid, vaardigheden en rechten worden gecontroleerd bij het toewijzen.")}</p>
      </>}
      {(action === "cancel" || action === "decline" || action === "assign") && <label>{t("Reason", "Reden")}<textarea required maxLength={500} value={reason}
        onChange={(event) => setReason(event.target.value)} /></label>}
      {action === "complete" && <label>{t("Outcome", "Uitkomst")}<Select value={outcome} onChange={(event) => setOutcome(event.target.value)}>
        <option value="completed">{appointmentLabel("completed", language)}</option><option value="no_show">{appointmentLabel("no_show", language)}</option>
      </Select></label>}
      <div className="ns-form-actions"><button disabled={busy || !online || (action === "assign" && (!resource || !requiredRoles.includes(role)))} type="submit">{t("Apply change", "Wijziging toepassen")}</button></div>
    </form>}
    {failure != null && <p role="alert">{calendarProblem(failure, locale, error => alternatives.length ? (error as ApiError).message : errorMessage(error))}</p>}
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
