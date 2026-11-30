"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, CalendarClock, FolderOpen } from "lucide-react";
import { useSession } from "./session-workspace";
import { useApi, ApiState } from "./api-state";
import { PortalHome } from "./portal-home";
import { pwaBrandName } from "../navigation-brand";
import { CountCards, InsightCard, Breakdown } from "./workspace-insights";
import { DashboardAppointments } from "./dashboard-visuals";
import { intlLocale, translator, type Locale } from "../i18n";
import { term } from "../i18n-terms";
import "../workspace-overview.css";

type Appointment = { id: string; appointment_type: string; starts_at_utc: string; status: string };
type CaseRow = { id: string; stage: string; last_activity_at: string | null };
const zone = "Europe/Amsterdam";
const dayKey = (date: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(date);

/** Counts from a limited first page: "5+" when the API reports more records. */
function pageCount(result?: { data: unknown; meta?: { next_cursor?: string | null } }) {
  if (!result || !Array.isArray(result.data)) return undefined;
  return result.data.length + (result.meta?.next_cursor ? "+" : "");
}

export function ModuleOverview({ locale }: { locale: Locale }) {
  const { account, activeRole, scopeQuery } = useSession();
  const t = translator(locale);
  const base = `/${locale}/dashboard`;
  const can = (key: string) => account.capabilities.includes(key);
  const scope = new URLSearchParams(scopeQuery);
  if (["location", "organization"].includes(account.active_context.scope_type) && account.active_context.scope_id) scope.set(account.active_context.scope_type + "_id", account.active_context.scope_id);
  const cases = useApi<{ open_cases: number; open_offers: number }>(can("cases.view") ? "/dashboard/cases?" + scope : null);
  const yachts = useApi<{ id: string }[]>(can("yachts.view") ? "/yachts?status=active&limit=5&" + scope : null);
  const tasks = useApi<{ id: string; status: string; type: string }[]>(can("operational_tasks.view") ? "/operational-tasks?mine=1" : null);
  const conversations = useApi<{ id: string }[]>(can("conversations.read") ? "/conversations?unread=1&limit=5" : null);
  const [now] = useState(() => new Date());
  const end = new Date(now.getTime() + 7 * 86400000);
  const appointments = useApi<{ events: Appointment[] }>(can("appointments.view") ? "/calendar/events?" + new URLSearchParams({ from: now.toISOString(), to: end.toISOString(), ...Object.fromEntries(scope) }) : null);
  const recent = useApi<CaseRow[]>(can("cases.view") ? "/cases?limit=5&" + scope : null);

  // Guard against unexpected payloads so one module cannot break the whole overview.
  const events = Array.isArray(appointments.result?.data?.events) ? appointments.result.data.events.slice().sort((a, b) => Date.parse(a.starts_at_utc) - Date.parse(b.starts_at_utc)) : [];
  const taskList = Array.isArray(tasks.result?.data) ? tasks.result.data : [];
  const recentCases = Array.isArray(recent.result?.data) ? recent.result.data : [];
  if (activeRole && ["buyer", "seller"].includes(activeRole.key) && account.readiness[activeRole.key]?.mode !== "full") return <PortalHome locale={locale} />;

  const noAccess = t({ nl: "Geen toegang", en: "No access", de: "Kein Zugriff" });
  const stats = [
    { label: t({ nl: "Actieve jachten", en: "Active yachts", de: "Aktive Yachten" }), value: pageCount(yachts.result), path: "/yachts", hint: t({ nl: "Jachtdossiers in verkoop", en: "Yacht dossiers for sale", de: "Yachtdossiers im Verkauf" }), state: yachts, enabled: can("yachts.view"), icon: "yachts" },
    { label: t({ nl: "Open biedingen", en: "Open offers", de: "Offene Angebote" }), value: cases.result?.data?.open_offers, path: "/sales/bids", hint: t({ nl: "Vragen om opvolging", en: "Awaiting follow-up", de: "Warten auf Rückmeldung" }), state: cases, enabled: can("cases.view"), icon: "money" },
    { label: t({ nl: "Afspraken", en: "Appointments", de: "Termine" }), value: appointments.result ? events.length : undefined, path: "/planning", hint: t({ nl: "Komende 7 dagen", en: "Next 7 days", de: "Nächste 7 Tage" }), state: appointments, enabled: can("appointments.view"), icon: "calendar" },
    { label: t({ nl: "Open taken", en: "Open tasks", de: "Offene Aufgaben" }), value: tasks.result ? taskList.filter(task => task.status !== "done").length : undefined, path: "/planning/tasks", hint: t({ nl: "Aan jou toegewezen", en: "Assigned to you", de: "Ihnen zugewiesen" }), state: tasks, enabled: can("operational_tasks.view"), icon: "tasks" },
    { label: t({ nl: "Nieuwe berichten", en: "New messages", de: "Neue Nachrichten" }), value: pageCount(conversations.result), path: "/messages", hint: t({ nl: "Gesprekken met ongelezen berichten", en: "Conversations with unread messages", de: "Gespräche mit ungelesenen Nachrichten" }), state: conversations, enabled: can("conversations.read"), icon: "messages" },
  ] as const;

  const today = dayKey(now);
  const tomorrow = dayKey(new Date(now.getTime() + 86400000));
  const time = new Intl.DateTimeFormat(intlLocale[locale], { hour: "2-digit", minute: "2-digit", timeZone: zone });
  const dayLabel = (iso: string) => {
    const key = dayKey(new Date(iso));
    if (key === today) return t({ nl: "Vandaag", en: "Today", de: "Heute" });
    if (key === tomorrow) return t({ nl: "Morgen", en: "Tomorrow", de: "Morgen" });
    return new Intl.DateTimeFormat(intlLocale[locale], { weekday: "long", day: "numeric", month: "long", timeZone: zone }).format(new Date(iso));
  };
  const longDate = new Intl.DateTimeFormat(intlLocale[locale], { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: zone }).format(now);
  const activity = new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: zone });

  return <div className="ov">
    <section className="ns-hero ov-hero">
      <p className="ns-kicker">{pwaBrandName} · {t({ nl: "Jouw werkdag", en: "Your working day", de: "Ihr Arbeitstag" })}</p>
      <h1>{t({ nl: "Welkom terug, ", en: "Welcome back, ", de: "Willkommen zurück, " })}{account.display_name.split(" ")[0]}.</h1>
      <p>{t({ nl: "Alles wat je vandaag nodig hebt, op één rustige plek. Bekijk je jachten, volg biedingen op en plan je afspraken.", en: "Everything you need today, in one calm place. Review your yachts, follow up on offers and plan your appointments.", de: "Alles, was Sie heute brauchen, an einem ruhigen Ort. Prüfen Sie Ihre Yachten, verfolgen Sie Angebote und planen Sie Ihre Termine." })}</p>
      <Link className="ns-button ov-hero-action" href={base + "/yachts"}>{t({ nl: "Bekijk jachten", en: "View yachts", de: "Yachten ansehen" })}<ArrowRight size={16} aria-hidden="true" /></Link>
    </section>

    <CountCards items={stats.map(stat => ({ label: stat.label, value: stat.enabled ? <Link href={base + stat.path}>{stat.value ?? "—"}</Link> : "—", hint: stat.enabled ? stat.hint : noAccess, icon: stat.icon }))} />
    {stats.filter(stat => stat.enabled && stat.state.error).map(stat => <ApiState key={stat.path} error={stat.state.error} retry={stat.state.reload} />)}

    <div className="ov-grid">
      <section className="ns-card ov-panel" aria-labelledby="ov-activity-title">
        <header className="ov-panel-head">
          <div><h2 id="ov-activity-title">{t({ nl: "Recente verkoopdossiers", en: "Recent sales dossiers", de: "Aktuelle Verkaufsdossiers" })}</h2><p>{t({ nl: "De laatste ontwikkelingen in je verkoopdossiers", en: "The latest developments in your sales dossiers", de: "Die neuesten Entwicklungen in Ihren Verkaufsdossiers" })}</p></div>
          {can("cases.view") && <Link className="ov-link" href={base + "/sales/dossiers"}>{t({ nl: "Alle dossiers", en: "All dossiers", de: "Alle Dossiers" })}<ArrowUpRight size={15} aria-hidden="true" /></Link>}
        </header>
        {!can("cases.view") ? <p className="ov-empty">{t({ nl: "Je hebt geen toegang tot verkoopdossiers.", en: "You do not have access to sales dossiers.", de: "Sie haben keinen Zugriff auf Verkaufsdossiers." })}</p>
          : <ApiState error={recent.error} retry={recent.reload}>{recent.result && (recentCases.length ? <table className="ov-table">
            <thead><tr><th scope="col">{t({ nl: "Dossier", en: "Dossier", de: "Dossier" })}</th><th scope="col">{t({ nl: "Fase", en: "Stage", de: "Phase" })}</th><th scope="col">{t({ nl: "Laatste activiteit", en: "Last activity", de: "Letzte Aktivität" })}</th></tr></thead>
            <tbody>{recentCases.map(item => <tr key={item.id}>
              <td data-label={t({ nl: "Dossier", en: "Dossier", de: "Dossier" })}><Link href={base + "/sales/dossiers/" + item.id}>#{item.id.slice(-8)}</Link></td>
              <td data-label={t({ nl: "Fase", en: "Stage", de: "Phase" })}><span className="ov-badge" data-tone={["completed", "agreed"].includes(item.stage) ? "positive" : item.stage === "closed_lost" ? "negative" : ["offer_pending", "negotiating", "contract_pending"].includes(item.stage) ? "attention" : "neutral"}>{term(locale, "caseStage", item.stage)}</span></td>
              <td data-label={t({ nl: "Laatste activiteit", en: "Last activity", de: "Letzte Aktivität" })}>{item.last_activity_at ? activity.format(new Date(item.last_activity_at)) : "—"}</td>
            </tr>)}</tbody>
          </table> : <div className="ov-empty"><FolderOpen size={26} aria-hidden="true" /><p>{t({ nl: "Nog geen verkoopdossiers. Nieuwe aanvragen verschijnen hier.", en: "No sales dossiers yet. New enquiries will appear here.", de: "Noch keine Verkaufsdossiers. Neue Anfragen erscheinen hier." })}</p></div>)}</ApiState>}
      </section>

      <section className="ns-card ov-panel" aria-labelledby="ov-agenda-title">
        <header className="ov-panel-head">
          <div><h2 id="ov-agenda-title">{t({ nl: "Op de planning", en: "On the schedule", de: "Auf dem Plan" })}</h2><p className="ov-date">{longDate}</p></div>
          {can("appointments.view") && <Link className="ov-link" href={base + "/planning"}>{t({ nl: "Planning", en: "Planning", de: "Planung" })}<ArrowUpRight size={15} aria-hidden="true" /></Link>}
        </header>
        {!can("appointments.view") ? <p className="ov-empty">{noAccess}</p>
          : <ApiState error={appointments.error} retry={appointments.reload}>{appointments.result && (events.length ? <ol className="ov-agenda">{events.slice(0, 5).map(item => <li key={item.id}>
            <Link href={`${base}/planning/appointments/${encodeURIComponent(item.id)}`}>
              <time dateTime={item.starts_at_utc}>{time.format(new Date(item.starts_at_utc))}</time>
              <span><strong>{term(locale, "appointmentType", item.appointment_type)}</strong><small>{dayLabel(item.starts_at_utc)}</small></span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </li>)}</ol> : <div className="ov-empty"><CalendarClock size={26} aria-hidden="true" /><p>{t({ nl: "Geen afspraken in de komende 7 dagen.", en: "No appointments in the next 7 days.", de: "Keine Termine in den nächsten 7 Tagen." })}</p></div>)}</ApiState>}
      </section>
    </div>

    {(can("appointments.view") || can("operational_tasks.view")) && <div className="ov-grid ov-grid-secondary">
      {can("appointments.view") && <DashboardAppointments events={appointments.result ? events : undefined} loading={!appointments.result && !appointments.error} locale={locale} base={base} />}
      {can("operational_tasks.view") && <InsightCard title={t({ nl: "Voortgang van mijn taken", en: "My task progress", de: "Fortschritt meiner Aufgaben" })} description={t({ nl: "Status van de taken die aan jou zijn toegewezen", en: "Status of the tasks assigned to you", de: "Status der Ihnen zugewiesenen Aufgaben" })}>
        {tasks.result ? <Breakdown label={t({ nl: "Taakstatussen", en: "Task statuses", de: "Aufgabenstatus" })} items={(["todo", "in_progress", "blocked", "done"] as const).map(key => ({ label: term(locale, "taskStatus", key), value: taskList.filter(task => task.status === key).length }))} /> : <ApiState error={tasks.error} retry={tasks.reload} />}
      </InsightCard>}
    </div>}
  </div>;
}
