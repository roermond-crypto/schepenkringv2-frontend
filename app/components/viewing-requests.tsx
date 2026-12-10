"use client";
import { Inbox } from "lucide-react";
import "../planning.css";

import Link from "next/link";
import { useCalendarCopy } from "./calendar-language";
import { useRef, useState } from "react";
import { api, errorMessage } from "../api-client";
import { appointmentLabel, calendarHref, localFormat, type ScheduleLocale } from "../calendar";
import { ApiState, useApi } from "./api-state";
import { ViewingFlow } from "./viewing-flow";
import { useSession } from "./session-workspace";

type ViewingRequest = {
  id: string; case_id: string | null; appointment_id: string | null; yacht_id: string | null;
  appointment_type: string; preferred_slots: string[]; status: string; created_at: string;
  customer_name?: string | null; customer_message?: string | null;
};

export function ViewingRequests({ locale, location, organization, requestId, onChanged }: {
  locale: ScheduleLocale; location?: string | null; organization?: string | null; requestId?: string; onChanged?: () => void;
}) {
  const { language, t } = useCalendarCopy(locale);
  const { account, platformAdmin } = useSession();
  const [cursor, setCursor] = useState("");
  const [expanded, setExpanded] = useState(Boolean(requestId));
  const params = new URLSearchParams({ limit: "10" });
  if (location) params.set("location_id", location);
  else if (organization) params.set("organization_id", organization);
  if (cursor) params.set("cursor", cursor);
  const state = useApi<ViewingRequest[] | ViewingRequest>(expanded ? requestId
    ? "/appointment-requests/" + encodeURIComponent(requestId) : "/appointment-requests?" + params : null);
  const data = state.result?.data;
  const items = data ? Array.isArray(data) ? data : [data] : undefined;
  const date = localFormat(language);
  const changed = () => { state.reload(); onChanged?.(); };
  return <section className="ui-card pl-requests">
    <div className="pl-requests-head">
      <span className="ui-kpi-icon ui-chip-amber" aria-hidden="true"><Inbox size={17} /></span><h2>{t("Viewing requests", "Bezichtigingsaanvragen")}</h2>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? (t("Hide", "Verbergen")) : (t("Show requests", "Aanvragen tonen"))}
      </button>
      {requestId && <Link href={calendarHref(locale)}>{t("All requests", "Alle aanvragen")}</Link>}
    </div>
    {expanded && <ApiState error={state.error} retry={state.reload}>
      {items && (items.length ? <>
        <ul className="pl-request-list">{items.map((item) => <li key={item.id}>
          <strong>{appointmentLabel(item.appointment_type, language)}</strong>
          <span className="pl-upcoming-state" data-state={item.status === "new" || item.status === "proposed" ? "hold" : item.status === "converted" ? "confirmed" : item.status}>{appointmentLabel(item.status, language)}</span>
          {item.customer_name && <span className="pl-request-who">{item.customer_name}</span>}
          {item.preferred_slots[0] ? <time dateTime={item.preferred_slots[0]}>{t("Preferred", "Voorkeur")}: {date.format(new Date(item.preferred_slots[0]))}</time>
            : <time dateTime={item.created_at}>{t("Received", "Ontvangen")}: {date.format(new Date(item.created_at))}</time>}
          {item.appointment_id ? <Link href={calendarHref(locale) + "?appointment=" + item.appointment_id}>
            {t("Open appointment", "Open afspraak")}
          </Link> : item.case_id && ["new", "proposed"].includes(item.status) && !requestId ? <Link href={calendarHref(locale) + "?request=" + item.id}>
            {t("Open request", "Open aanvraag")}
          </Link> : null}
        </li>)}</ul>
        {requestId && items[0] && <div className="pl-request-wish">
          <h3>{t("Customer's request", "Wens van de klant")}{items[0].customer_name ? " · " + items[0].customer_name : ""}</h3>
          <p><strong>{t("Preferred moment", "Voorkeursmoment")}:</strong> {items[0].preferred_slots[0] ? date.format(new Date(items[0].preferred_slots[0])) : t("no preference given", "geen voorkeur opgegeven")}</p>
          {items[0].customer_message && <blockquote>{items[0].customer_message}</blockquote>}
        </div>}
        {requestId && items[0]?.case_id && items[0].appointment_type === "viewing" && ["new", "proposed"].includes(items[0].status) &&
          <ViewingFlow locale={locale} caseId={items[0].case_id} requestId={requestId} preferred={items[0].preferred_slots[0]} onBooked={changed} />}
        {requestId && items[0] && ["new", "proposed"].includes(items[0].status) &&
          (platformAdmin || account.capabilities.includes("appointments.approve")) &&
          <DeclineViewing id={requestId} locale={locale} changed={changed} />}
        <div className="workspace-actions">
          {state.result?.meta?.prev_cursor && <button type="button" onClick={() => setCursor(state.result?.meta?.prev_cursor ?? "")}>{t("Previous", "Vorige")}</button>}
          {state.result?.meta?.next_cursor && <button type="button" onClick={() => setCursor(state.result?.meta?.next_cursor ?? "")}>{t("Next", "Volgende")}</button>}
        </div>
      </> : <p>{t("No requests.", "Geen aanvragen.")}</p>)}
    </ApiState>}
  </section>;
}

function DeclineViewing({ id, locale, changed }: { id: string; locale: ScheduleLocale; changed: () => void }) {
  const { language, t } = useCalendarCopy(locale);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const attempt = useRef<{ reason: string; key: string }>(null);
  return <details>
    <summary>{t("Decline request", "Aanvraag afwijzen")}</summary>
    <form className="workspace-fields schedule-form" onSubmit={async (event) => {
      event.preventDefault();
      const trimmed = reason.trim();
      if (!trimmed || busy) return;
      if (attempt.current?.reason !== trimmed) attempt.current = { reason: trimmed, key: crypto.randomUUID() };
      setBusy(true); setFailure(undefined);
      try {
        await api("/appointment-requests/" + encodeURIComponent(id) + "/decline", {
          method: "POST", body: { reason: trimmed }, idempotencyKey: attempt.current.key,
        });
        changed();
      } catch (error) { setFailure(error); }
      finally { setBusy(false); }
    }}>
      <label>{t("Reason", "Reden")}<textarea required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      {failure != null && <p role="alert">{errorMessage(failure)}</p>}
      <button disabled={busy || !reason.trim()}>{t("Confirm decline", "Afwijzing bevestigen")}</button>
    </form>
  </details>;
}
