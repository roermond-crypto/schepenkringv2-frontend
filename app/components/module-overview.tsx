"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Activity, AlarmClock, ArrowRight, ArrowUpRight, CalendarCheck, CalendarClock, CheckSquare, FolderOpen, Gavel, Inbox, MailOpen, MessageSquareText, Plus, Sailboat, ShieldCheck, Sparkles } from "lucide-react";
import { useSession } from "./session-workspace";
import { useApi, ApiState } from "./api-state";
import { PortalHome } from "./portal-home";
import { InsightCard, Breakdown } from "./workspace-insights";
import { DashboardAppointments } from "./dashboard-visuals";
import { intlLocale, translator, type Locale } from "../i18n";
import { term } from "../i18n-terms";
import { Card, EmptyState, KpiTile, Skeleton, StatusBadge, statusTone, YachtThumb } from "./ui";
import { useYachtCover, useYachtSummary, yachtTitle } from "./yacht-cover";
import { money } from "./sales-context";
import { taskTypes } from "./task-pages";
import "../workspace-overview.css";

type Appointment = { id: string; appointment_type: string; starts_at_utc: string; status: string; title?: string | null; case_id?: string | null };
type CaseRow = { id: string; stage: string; status?: string; source?: string | null; priority?: string | null; yacht_id?: string | null; last_activity_at: string | null };
type CaseSummary = { stages?: Record<string, number>; open_cases: number; open_offers: number; proposed_offers_needing_review?: number | null };
type Conversation = { id: string; subject?: string | null; channel?: string; unread?: number; last_message_at?: string | null; case_id?: string | null };
type Task = { id: string; status: string; type: string; title?: string | null; priority?: string | null; due_at_utc?: string | null };
type YachtRow = { id: string; name: string | null; make: string; model: string; reference: string; status: string; build_year?: number | null; loa_cm?: number | null; updated_at?: string };
type AppointmentRequest = { id: string; status: string; appointment_type?: string; created_at?: string; preferred_start_utc?: string | null };
/** GET /dashboard/overview: permission-scoped, uncapped counts per section plus a cross-module activity feed. */
type OverviewSection = { available: boolean; reason_code: string | null; count: number | null; thread_count?: number | null };
type ActivityModule = "cases" | "offers" | "appointments" | "tasks" | "messages" | "yachts";
type ActivityItem = { module: ActivityModule; id: string; case_id: string | null; yacht_id: string | null; status: string; title: string | null; amount_minor?: number; currency?: string; occurred_at: string };
type Overview = { new_enquiries: OverviewSection; unread_messages: OverviewSection; todays_viewings: OverviewSection; pending_offers: OverviewSection; open_tasks: OverviewSection; awaiting_approval: OverviewSection;
  active_yachts?: OverviewSection; recent_activity?: { modules: Partial<Record<ActivityModule, { available: boolean; reason_code: string | null }>>; items: ActivityItem[] } };

const zone = "Europe/Amsterdam";
const dayKey = (date: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(date);
const list = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];

/** Counts from a limited first page: "5+" when the API reports more records. */
function pageCount(result?: { data: unknown; meta?: { next_cursor?: string | null } }) {
  if (!result || !Array.isArray(result.data)) return undefined;
  return result.data.length + (result.meta?.next_cursor ? "+" : "");
}

type Action = { key: string; rank: number; when?: string | null; icon: ReactNode; yachtId?: string | null; title: string; reason: string; tone: "danger" | "warning" | "info" | "accent" | "neutral"; href: string };

export function ModuleOverview({ locale }: { locale: Locale }) {
  const { account, activeRole, scopeQuery } = useSession();
  const t = translator(locale);
  const base = `/${locale}/dashboard`;
  const can = (key: string) => account.capabilities.includes(key);
  const scope = new URLSearchParams(scopeQuery);
  if (["location", "organization"].includes(account.active_context.scope_type) && account.active_context.scope_id) scope.set(account.active_context.scope_type + "_id", account.active_context.scope_id);
  const [now] = useState(() => new Date());
  const end = new Date(now.getTime() + 7 * 86400000);

  const customer = Boolean(activeRole && ["buyer", "seller"].includes(activeRole.key));
  // Totals and the activity feed come from the server so they cover every record in scope, not one returned page.
  const overview = useApi<Overview>(customer ? null : "/dashboard/overview?" + new URLSearchParams({ ...Object.fromEntries(scope), timezone: zone }));
  const ov = overview.result?.data;
  const overviewFailed = Boolean(overview.error);
  const cases = useApi<CaseSummary>(can("cases.view") ? "/dashboard/cases?" + scope : null);
  const recent = useApi<CaseRow[]>(can("cases.view") ? "/cases?limit=6&" + scope : null);
  const yachts = useApi<YachtRow[]>(can("yachts.view") ? "/yachts?limit=8&" + scope : null);
  // Only when the overview is not available for this role: count active yachts from the yacht list (shown as "100+" beyond one page).
  const activeYachtList = useApi<YachtRow[]>(overviewFailed && can("yachts.view") ? "/yachts?status=active&limit=100&" + scope : null);
  const tasks = useApi<Task[]>(can("operational_tasks.view") ? "/operational-tasks?mine=1" : null);
  const conversations = useApi<Conversation[]>(can("conversations.read") ? "/conversations?unread=1&limit=6" : null);
  const appointments = useApi<{ events: Appointment[] }>(can("appointments.view") ? "/calendar/events?" + new URLSearchParams({ from: now.toISOString(), to: end.toISOString(), ...Object.fromEntries(scope) }) : null);
  const requests = useApi<AppointmentRequest[]>(can("appointments.approve") ? "/appointment-requests?limit=20&" + scope : null);

  const events = useMemo(() => list<Appointment>(appointments.result?.data?.events).slice().sort((a, b) => Date.parse(a.starts_at_utc) - Date.parse(b.starts_at_utc)), [appointments.result]);
  const taskList = list<Task>(tasks.result?.data);
  const recentCases = list<CaseRow>(recent.result?.data);
  const unreadList = list<Conversation>(conversations.result?.data);
  const pendingRequests = list<AppointmentRequest>(requests.result?.data).filter(item => ["pending", "requested", "new"].includes(item.status));
  const recentYachts = list<YachtRow>(yachts.result?.data).slice().sort((a, b) => Date.parse(b.updated_at ?? "") - Date.parse(a.updated_at ?? "")).slice(0, 4);
  // Buyers and sellers always get their personal customer home (track F), also once fully onboarded.
  if (customer) return <PortalHome locale={locale} />;

  const today = dayKey(now);
  const tomorrow = dayKey(new Date(now.getTime() + 86400000));
  const todayEvents = events.filter(item => dayKey(new Date(item.starts_at_utc)) === today);
  const time = new Intl.DateTimeFormat(intlLocale[locale], { hour: "2-digit", minute: "2-digit", timeZone: zone });
  const activity = new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: zone });
  const longDate = new Intl.DateTimeFormat(intlLocale[locale], { weekday: "long", day: "numeric", month: "long", timeZone: zone }).format(now);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: zone }).format(now));
  const greeting = hour < 12 ? t({ nl: "Goedemorgen", en: "Good morning", de: "Guten Morgen", fr: "Bonjour" }) : hour < 18 ? t({ nl: "Goedemiddag", en: "Good afternoon", de: "Guten Tag", fr: "Bon après-midi" }) : t({ nl: "Goedenavond", en: "Good evening", de: "Guten Abend", fr: "Bonsoir" });
  const dayLabel = (iso: string) => {
    const key = dayKey(new Date(iso));
    if (key === today) return t({ nl: "Vandaag", en: "Today", de: "Heute", fr: "Aujourd’hui" });
    if (key === tomorrow) return t({ nl: "Morgen", en: "Tomorrow", de: "Morgen", fr: "Demain" });
    return new Intl.DateTimeFormat(intlLocale[locale], { weekday: "short", day: "numeric", month: "short", timeZone: zone }).format(new Date(iso));
  };
  const office = account.active_location?.name ?? account.active_organization?.name ?? null;
  const roleName = activeRole ? term(locale, "role", activeRole.key) : null;
  const firstName = account.display_name.split(" ")[0];

  const summary = cases.result?.data;
  const openTasks = taskList.filter(task => task.status !== "done");
  const approvals = (summary?.proposed_offers_needing_review ?? 0) + pendingRequests.length;
  const unread = pageCount(conversations.result);
  const noAccess = t({ nl: "Geen toegang", en: "No access", de: "Kein Zugriff", fr: "Pas d’accès" });
  const value = (enabled: boolean, state: { result?: unknown; error?: unknown }, v: ReactNode) => !enabled || state.error ? "—" : state.result === undefined ? <span className="wc-kpi-loading" aria-label="…" /> : v ?? "—";
  /** Server total of one overview section; null when the section is not readable for this role. Falls back to the local value only when the overview itself is unavailable. */
  const total = (section: OverviewSection | undefined, fallback: ReactNode) => ov ? section?.available ? section.count ?? 0 : null : fallback;
  const fromOverview = (fallback: { result?: unknown; error?: unknown }) => overviewFailed ? fallback : overview;
  const unreadThreads = ov?.unread_messages?.available ? ov.unread_messages.thread_count : null;

  const kpis = [
    { key: "yachts", enabled: can("yachts.view"), state: fromOverview(activeYachtList), value: total(ov?.active_yachts, pageCount(activeYachtList.result)), icon: <Sailboat size={17} />, tone: "sky" as const, label: t({ nl: "Actieve jachten", en: "Active yachts", de: "Aktive Yachten", fr: "Yachts actifs" }), hint: t({ nl: "Alle actieve jachten in je bereik", en: "All active yachts in your scope", de: "Alle aktiven Yachten in Ihrem Bereich", fr: "Tous les yachts actifs de votre périmètre" }), href: "/yachts" },
    { key: "enquiries", enabled: can("cases.view"), state: fromOverview(cases), value: total(ov?.new_enquiries, summary?.stages?.new ?? 0), icon: <MailOpen size={17} />, tone: "sky" as const, label: t({ nl: "Nieuwe aanvragen", en: "New enquiries", de: "Neue Anfragen", fr: "Nouvelles demandes" }), hint: t({ nl: "Dossiers in fase ‘Nieuw’", en: "Cases in stage ‘New’", de: "Vorgänge in Phase ‚Neu‘", fr: "Dossiers au stade « Nouveau »" }), href: "/sales/dossiers?stage=new" },
    { key: "unread", enabled: can("conversations.read"), state: fromOverview(conversations), value: total(ov?.unread_messages, unread ?? 0), icon: <MessageSquareText size={17} />, tone: "violet" as const, label: t({ nl: "Ongelezen berichten", en: "Unread messages", de: "Ungelesene Nachrichten", fr: "Messages non lus" }),
      hint: typeof unreadThreads === "number" ? t({ nl: `In ${unreadThreads} gesprek(ken)`, en: `In ${unreadThreads} conversation(s)`, de: `In ${unreadThreads} Gespräch(en)`, fr: `Dans ${unreadThreads} conversation(s)` }) : t({ nl: "Gesprekken met nieuwe berichten", en: "Conversations with new messages", de: "Gespräche mit neuen Nachrichten", fr: "Conversations avec nouveaux messages" }), href: "/messages?filter=unread" },
    { key: "viewings", enabled: can("appointments.view"), state: appointments, value: todayEvents.length, icon: <CalendarCheck size={17} />, tone: "emerald" as const, label: t({ nl: "Afspraken vandaag", en: "Today’s viewings", de: "Termine heute", fr: "Rendez-vous du jour" }), hint: t({ nl: `${events.length} in de komende 7 dagen`, en: `${events.length} in the next 7 days`, de: `${events.length} in den nächsten 7 Tagen`, fr: `${events.length} dans les 7 prochains jours` }), href: `/planning?date=${today}&view=day` },
    { key: "offers", enabled: can("cases.view"), state: fromOverview(cases), value: total(ov?.pending_offers, summary?.open_offers ?? 0), icon: <Gavel size={17} />, tone: "amber" as const, label: t({ nl: "Openstaande biedingen", en: "Pending offers", de: "Offene Angebote", fr: "Offres en attente" }), hint: t({ nl: "Wachten op opvolging", en: "Awaiting follow-up", de: "Warten auf Rückmeldung", fr: "En attente de suivi" }), href: "/sales/bids?status=pending" },
    { key: "tasks", enabled: can("operational_tasks.view"), state: fromOverview(tasks), value: total(ov?.open_tasks, openTasks.length), icon: <CheckSquare size={17} />, tone: "accent" as const, label: t({ nl: "Open taken", en: "Outstanding tasks", de: "Offene Aufgaben", fr: "Tâches ouvertes" }), hint: t({ nl: "Aan jou toegewezen", en: "Assigned to you", de: "Ihnen zugewiesen", fr: "Qui vous sont assignées" }), href: "/planning/tasks?status=open" },
    { key: "approvals", enabled: can("cases.view") || can("appointments.approve"), state: summary ? cases : requests, value: approvals, icon: <ShieldCheck size={17} />, tone: "rose" as const, label: t({ nl: "Wacht op jouw akkoord", en: "Awaiting your approval", de: "Wartet auf Ihre Freigabe", fr: "En attente de votre accord" }), hint: t({ nl: "Biedingen en bezichtigingsverzoeken", en: "Offers and viewing requests", de: "Angebote und Besichtigungsanfragen", fr: "Offres et demandes de visite" }), href: (summary?.proposed_offers_needing_review ?? 0) > 0 || !pendingRequests.length ? "/sales/bids?status=proposed" : `/planning?request=${encodeURIComponent(pendingRequests[0].id)}` },
  ];

  // My next actions: one prioritised list built from the records above.
  const actions: Action[] = [];
  for (const task of openTasks) {
    const due = task.due_at_utc ? Date.parse(task.due_at_utc) : null;
    if (due !== null && due < now.getTime() + 86400000) actions.push({ key: "task" + task.id, rank: due < now.getTime() ? 0 : 2, when: task.due_at_utc, icon: <AlarmClock size={16} />, title: task.title || term(locale, "taskStatus", task.status), tone: due < now.getTime() ? "danger" : "warning",
      reason: due < now.getTime() ? t({ nl: "Taak is over de deadline", en: "Task is overdue", de: "Aufgabe ist überfällig", fr: "Tâche en retard" }) : t({ nl: "Taak verloopt vandaag", en: "Task is due today", de: "Aufgabe ist heute fällig", fr: "Tâche à rendre aujourd’hui" }), href: `/planning/tasks/${encodeURIComponent(task.id)}` });
  }
  for (const item of recentCases.filter(row => row.stage === "offer_pending")) actions.push({ key: "offer" + item.id, rank: 1, when: item.last_activity_at, icon: <Gavel size={16} />, yachtId: item.yacht_id, tone: "warning", title: t({ nl: "Bod beoordelen", en: "Review offer", de: "Angebot prüfen", fr: "Examiner l’offre" }),
    reason: t({ nl: "Een koper wacht op een reactie", en: "A buyer is waiting for a response", de: "Ein Käufer wartet auf Antwort", fr: "Un acheteur attend une réponse" }), href: `/sales/dossiers/${encodeURIComponent(item.id)}` });
  for (const request of pendingRequests.slice(0, 3)) actions.push({ key: "req" + request.id, rank: 1, when: request.preferred_start_utc ?? request.created_at, icon: <CalendarClock size={16} />, tone: "warning", title: t({ nl: "Bezichtigingsverzoek bevestigen", en: "Confirm viewing request", de: "Besichtigungsanfrage bestätigen", fr: "Confirmer la demande de visite" }),
    reason: request.appointment_type ? term(locale, "appointmentType", request.appointment_type) : t({ nl: "Nieuw verzoek", en: "New request", de: "Neue Anfrage", fr: "Nouvelle demande" }), href: `/planning?request=${encodeURIComponent(request.id)}` });
  for (const event of todayEvents) actions.push({ key: "ev" + event.id, rank: 2, when: event.starts_at_utc, icon: <CalendarCheck size={16} />, tone: "info", title: `${term(locale, "appointmentType", event.appointment_type)} · ${time.format(new Date(event.starts_at_utc))}`,
    reason: t({ nl: "Afspraak vandaag", en: "Appointment today", de: "Termin heute", fr: "Rendez-vous aujourd’hui" }), href: `/planning/appointments/${encodeURIComponent(event.id)}` });
  for (const conversation of unreadList.slice(0, 3)) actions.push({ key: "msg" + conversation.id, rank: 3, when: conversation.last_message_at, icon: <Inbox size={16} />, tone: "accent", title: conversation.subject || t({ nl: "Nieuw bericht", en: "New message", de: "Neue Nachricht", fr: "Nouveau message" }),
    reason: t({ nl: `${conversation.unread ?? 1} ongelezen · beantwoorden`, en: `${conversation.unread ?? 1} unread · reply`, de: `${conversation.unread ?? 1} ungelesen · antworten`, fr: `${conversation.unread ?? 1} non lu(s) · répondre` }), href: `/messages?conversation=${encodeURIComponent(conversation.id)}` });
  for (const item of recentCases.filter(row => row.stage === "new").slice(0, 2)) actions.push({ key: "new" + item.id, rank: 4, when: item.last_activity_at, icon: <MailOpen size={16} />, yachtId: item.yacht_id, tone: "info", title: t({ nl: "Nieuwe aanvraag opvolgen", en: "Follow up new enquiry", de: "Neue Anfrage nachverfolgen", fr: "Suivre la nouvelle demande" }),
    reason: t({ nl: "Neem binnen 24 uur contact op", en: "Get in touch within 24 hours", de: "Innerhalb von 24 Stunden melden", fr: "Prenez contact sous 24 heures" }), href: `/sales/dossiers/${encodeURIComponent(item.id)}` });
  actions.sort((a, b) => a.rank - b.rank || Date.parse(a.when ?? "") - Date.parse(b.when ?? ""));
  const actionsLoading = ([[recent, can("cases.view")], [conversations, can("conversations.read")], [appointments, can("appointments.view")]] as const).some(([state, enabled]) => enabled && state.result === undefined && !state.error);

  const offersWaiting = summary?.open_offers ?? 0;
  const newCount = summary?.stages?.new ?? 0;
  const headline = actions.length
    ? <>{t({ nl: "Je hebt vandaag ", en: "You have ", de: "Sie haben heute ", fr: "Vous avez aujourd’hui " })}<b>{actions.length}</b>{t({ nl: " acties openstaan", en: " open actions today", de: " offene Aktionen", fr: " actions en cours" })}{offersWaiting > 0 && <>{t({ nl: ", waarvan ", en: ", including ", de: ", davon ", fr: ", dont " })}<b>{offersWaiting}</b>{t({ nl: offersWaiting === 1 ? " bod" : " biedingen", en: offersWaiting === 1 ? " offer" : " offers", de: offersWaiting === 1 ? " Angebot" : " Angebote", fr: offersWaiting === 1 ? " offre" : " offres" })}</>}{newCount > 0 && <>{t({ nl: " en ", en: " and ", de: " und ", fr: " et " })}<b>{newCount}</b>{t({ nl: " nieuwe aanvragen", en: " new enquiries", de: " neue Anfragen", fr: " nouvelles demandes" })}</>}.</>
    : <>{t({ nl: "Alles is bijgewerkt. ", en: "You’re all caught up. ", de: "Alles erledigt. ", fr: "Tout est à jour. " })}<b>{events.length}</b>{t({ nl: " afspraken in de komende 7 dagen.", en: " appointments in the next 7 days.", de: " Termine in den nächsten 7 Tagen.", fr: " rendez-vous dans les 7 prochains jours." })}</>;
  // Pulse: fractions that show progress at a glance, plus the week's appointment curve.
  const confirmed = events.filter(event => ["confirmed", "completed"].includes(event.status)).length;
  const doneTasks = taskList.filter(task => task.status === "done").length;
  const liveYachts = list<YachtRow>(yachts.result?.data).filter(yacht => ["active", "published"].includes(yacht.status)).length;
  const pulse = [
    { key: "conf", enabled: can("appointments.view") && Boolean(appointments.result), label: t({ nl: "Afspraken bevestigd", en: "Appointments confirmed", de: "Termine bestätigt", fr: "Rendez-vous confirmés" }), part: confirmed, total: events.length },
    { key: "offers", enabled: can("cases.view") && Boolean(summary), label: t({ nl: "Dossiers met bod", en: "Cases with an offer", de: "Vorgänge mit Angebot", fr: "Dossiers avec offre" }), part: summary?.open_offers ?? 0, total: summary?.open_cases ?? 0 },
    { key: "tasks", enabled: can("operational_tasks.view") && Boolean(tasks.result), label: t({ nl: "Taken afgerond", en: "Tasks completed", de: "Aufgaben erledigt", fr: "Tâches terminées" }), part: doneTasks, total: taskList.length },
    { key: "yachts", enabled: can("yachts.view") && Boolean(yachts.result), label: t({ nl: "Jachten actief", en: "Yachts active", de: "Yachten aktiv", fr: "Yachts actifs" }), part: liveYachts, total: list<YachtRow>(yachts.result?.data).length },
  ].filter(item => item.enabled);
  const week = Array.from({ length: 7 }, (_, index) => { const key = dayKey(new Date(now.getTime() + index * 86400000)); return events.filter(event => dayKey(new Date(event.starts_at_utc)) === key).length; });
  const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(intlLocale[locale], { weekday: "short", timeZone: zone }).format(new Date(now.getTime() + index * 86400000)));

  return <div className="ov wc">
    <section className="wc-hero ui-rise" aria-labelledby="wc-title">
      <div className="wc-hero-copy">
        <p className="wc-hero-date">{longDate} · {roleName ?? ""}{office ? " · " + office : ""}</p>
        <h1 id="wc-title">{greeting}, {firstName}</h1>
        <p className="wc-headline">{headline}</p>
      </div>
      <div className="wc-hero-actions">
        {can("conversations.read") && <Link className="ns-button" href={base + "/messages"}><Inbox size={16} aria-hidden="true" />{t({ nl: "Inbox", en: "Inbox", de: "Posteingang", fr: "Boîte de réception" })}</Link>}
        {can("appointments.view") && <Link className="ns-button" href={base + "/planning"}><CalendarClock size={16} aria-hidden="true" />{t({ nl: "Planning", en: "Planning", de: "Planung", fr: "Planning" })}</Link>}
        {can("yachts.create") && <Link className="ns-button ns-primary" href={base + "/yachts/new"}><Plus size={16} aria-hidden="true" />{t({ nl: "Nieuw jacht", en: "New yacht", de: "Neue Yacht", fr: "Nouveau yacht" })}</Link>}
      </div>
    </section>

    <div className="wc-kpis" style={{ "--kpis": kpis.filter(kpi => kpi.enabled).length } as CSSProperties} aria-label={t({ nl: "Kerncijfers", en: "Key figures", de: "Kennzahlen", fr: "Chiffres clés" })}>
      {kpis.filter(kpi => kpi.enabled).map(kpi => <div className="ui-rise" key={kpi.key}><KpiTile icon={kpi.icon} tone={kpi.tone} label={kpi.label}
        value={value(kpi.enabled, kpi.state, kpi.value)} hint={kpi.enabled ? kpi.hint : noAccess} href={kpi.enabled ? base + kpi.href : undefined} /></div>)}
    </div>

    {pulse.length > 0 && <section className="ui-card wc-pulse ui-rise" aria-labelledby="wc-pulse-title">
      <header><h2 id="wc-pulse-title">{t({ nl: "Puls van je werkweek", en: "Your week’s pulse", de: "Puls Ihrer Woche", fr: "Le pouls de votre semaine" })}</h2><p>{t({ nl: "Voortgang en afspraken voor de komende 7 dagen", en: "Progress and appointments for the next 7 days", de: "Fortschritt und Termine der nächsten 7 Tage", fr: "Avancement et rendez-vous des 7 prochains jours" })}</p></header>
      <div className="wc-pulse-body">
        <dl className="wc-fractions">{pulse.map(item => <div key={item.key}>
          <dt>{item.label}</dt>
          <dd><strong>{item.part}</strong><span> / {item.total}</span></dd>
          <span className="wc-fraction-bar" aria-hidden="true"><i style={{ width: `${item.total ? Math.round(item.part / item.total * 100) : 0}%` }} /></span>
        </div>)}</dl>
        {can("appointments.view") && appointments.result && <WeekCurve values={week} labels={weekdays} label={t({ nl: "Afspraken per dag", en: "Appointments per day", de: "Termine pro Tag", fr: "Rendez-vous par jour" })} />}
      </div>
    </section>}

    <div className="wc-grid">
      <Card className="wc-actions-card" icon={<Sparkles size={17} />} title={t({ nl: "Mijn volgende acties", en: "My next actions", de: "Meine nächsten Schritte", fr: "Mes prochaines actions" })}
        subtitle={t({ nl: "Op volgorde van urgentie", en: "Ordered by urgency", de: "Nach Dringlichkeit sortiert", fr: "Par ordre d’urgence" })}>
        {actionsLoading && !actions.length ? <Skeleton rows={4} height={44} /> : actions.length ? <ol className="wc-actions">
          {actions.slice(0, 7).map(action => <li key={action.key}><Link href={base + action.href}>
            {action.yachtId ? <YachtCover id={action.yachtId} /> : <span className={`wc-action-icon ui-chip-${action.tone === "neutral" ? "neutral" : action.tone}`} aria-hidden="true">{action.icon}</span>}
            <span className="wc-action-text"><strong>{action.title}</strong><small>{action.yachtId ? <YachtName id={action.yachtId} suffix={" · " + action.reason} /> : action.reason}</small></span>
            {action.when && <span className="wc-action-when">{dayLabel(action.when)}</span>}
            <ArrowRight size={16} className="wc-action-go" aria-hidden="true" />
          </Link></li>)}
        </ol> : <EmptyState icon={<CheckSquare size={22} />} title={t({ nl: "Alles bijgewerkt", en: "You’re all caught up", de: "Alles erledigt", fr: "Tout est à jour" })}>
          {t({ nl: "Geen openstaande acties. Nieuwe aanvragen, biedingen en afspraken verschijnen hier automatisch.", en: "No open actions. New enquiries, offers and appointments appear here automatically.", de: "Keine offenen Aktionen. Neue Anfragen, Angebote und Termine erscheinen hier automatisch.", fr: "Aucune action en attente. Les nouvelles demandes, offres et rendez-vous apparaissent ici automatiquement." })}
        </EmptyState>}
      </Card>

      <Card icon={<CalendarClock size={17} />} title={t({ nl: "Agenda", en: "Agenda", de: "Agenda", fr: "Agenda" })} subtitle={t({ nl: "Komende 7 dagen", en: "Next 7 days", de: "Nächste 7 Tage", fr: "7 prochains jours" })}
        action={can("appointments.view") ? <Link href={base + "/planning"}>{t({ nl: "Planning", en: "Planning", de: "Planung", fr: "Planning" })}<ArrowUpRight size={14} aria-hidden="true" /></Link> : undefined}>
        {!can("appointments.view") ? <EmptyState title={noAccess} /> : <ApiState error={appointments.error} retry={appointments.reload}>
          {!appointments.result ? <Skeleton rows={3} height={40} /> : events.length ? <ol className="wc-agenda">{events.slice(0, 6).map(item => <li key={item.id}>
            <Link href={`${base}/planning/appointments/${encodeURIComponent(item.id)}`}>
              <span className="wc-agenda-time"><strong>{time.format(new Date(item.starts_at_utc))}</strong><small>{dayLabel(item.starts_at_utc)}</small></span>
              <span className="wc-agenda-body"><strong>{item.title || term(locale, "appointmentType", item.appointment_type)}</strong><StatusBadge tone={statusTone(item.status)}>{term(locale, "status", item.status)}</StatusBadge></span>
            </Link>
          </li>)}</ol> : <EmptyState icon={<CalendarClock size={22} />} title={t({ nl: "Geen afspraken gepland", en: "No appointments planned", de: "Keine Termine geplant", fr: "Aucun rendez-vous prévu" })}>
            {t({ nl: "Bezichtigingen en proefvaarten van de komende week verschijnen hier.", en: "Viewings and test sails for the coming week appear here.", de: "Besichtigungen und Probefahrten der kommenden Woche erscheinen hier.", fr: "Les visites et essais en mer de la semaine apparaissent ici." })}
          </EmptyState>}
        </ApiState>}
      </Card>
    </div>

    <div className="wc-grid">
      {ov?.recent_activity ? <RecentActivity feed={ov.recent_activity} locale={locale} base={base} format={item => activity.format(new Date(item))} /> :
      <Card icon={<FolderOpen size={17} />} title={t({ nl: "Recente verkoopdossiers", en: "Recent sales cases", de: "Aktuelle Verkaufsvorgänge", fr: "Dossiers de vente récents" })}
        subtitle={t({ nl: "Laatste activiteit in je dossiers", en: "Latest activity in your cases", de: "Neueste Aktivität in Ihren Vorgängen", fr: "Dernière activité dans vos dossiers" })}
        action={can("cases.view") ? <Link href={base + "/sales/dossiers"}>{t({ nl: "Alle dossiers", en: "All cases", de: "Alle Vorgänge", fr: "Tous les dossiers" })}<ArrowUpRight size={14} aria-hidden="true" /></Link> : undefined}>
        {!can("cases.view") ? <EmptyState title={noAccess} /> : <ApiState error={recent.error} retry={recent.reload}>
          {!recent.result ? <Skeleton rows={4} height={44} /> : recentCases.length ? <ul className="wc-cases">{recentCases.map(item => <li key={item.id}>
            <Link href={base + "/sales/dossiers/" + encodeURIComponent(item.id)}>
              <YachtCover id={item.yacht_id} />
              <span className="wc-case-main"><strong><YachtName id={item.yacht_id} fallback={t({ nl: "Dossier", en: "Case", de: "Vorgang", fr: "Dossier" })} /></strong>
                <small>{item.source === "site" ? t({ nl: "Via de website", en: "Via the website", de: "Über die Website", fr: "Via le site web" }) : item.source ? item.source : t({ nl: "Handmatig", en: "Manual", de: "Manuell", fr: "Manuel" })} · <span className="wc-mono">#{item.id.slice(-6)}</span></small></span>
              <StatusBadge tone={statusTone(item.stage)}>{term(locale, "caseStage", item.stage)}</StatusBadge>
              <span className="wc-case-time">{item.last_activity_at ? activity.format(new Date(item.last_activity_at)) : "—"}</span>
            </Link>
          </li>)}</ul> : <EmptyState icon={<FolderOpen size={22} />} title={t({ nl: "Nog geen verkoopdossiers", en: "No sales cases yet", de: "Noch keine Verkaufsvorgänge", fr: "Pas encore de dossiers" })}>
            {t({ nl: "Nieuwe aanvragen van de website verschijnen hier.", en: "New enquiries from the website appear here.", de: "Neue Anfragen von der Website erscheinen hier.", fr: "Les nouvelles demandes du site apparaissent ici." })}
          </EmptyState>}
        </ApiState>}
      </Card>}

      <Card icon={<Sailboat size={17} />} title={t({ nl: "Recent bijgewerkte jachten", en: "Recently updated yachts", de: "Kürzlich aktualisierte Yachten", fr: "Yachts récemment mis à jour" })}
        action={can("yachts.view") ? <Link href={base + "/yachts"}>{t({ nl: "Alle jachten", en: "All yachts", de: "Alle Yachten", fr: "Tous les yachts" })}<ArrowUpRight size={14} aria-hidden="true" /></Link> : undefined}>
        {!can("yachts.view") ? <EmptyState title={noAccess} /> : <ApiState error={yachts.error} retry={yachts.reload}>
          {!yachts.result ? <Skeleton rows={4} height={44} /> : recentYachts.length ? <ul className="wc-yachts">{recentYachts.map(yacht => <li key={yacht.id}>
            <Link href={`${base}/yachts/${encodeURIComponent(yacht.id)}`}>
              <YachtCover id={yacht.id} size={52} />
              <span className="wc-case-main"><strong>{yachtTitle(yacht)}</strong><small>{[yacht.build_year, yacht.loa_cm ? `${(yacht.loa_cm / 100).toLocaleString(intlLocale[locale])} m` : null, yacht.reference].filter(Boolean).join(" · ")}</small></span>
              <StatusBadge tone={statusTone(yacht.status)}>{term(locale, "listingStatus", yacht.status)}</StatusBadge>
            </Link>
          </li>)}</ul> : <EmptyState icon={<Sailboat size={22} />} title={t({ nl: "Nog geen jachten", en: "No yachts yet", de: "Noch keine Yachten", fr: "Pas encore de yachts" })} action={can("yachts.create") ? <Link className="ns-button ns-primary" href={base + "/yachts/new"}>{t({ nl: "Jacht toevoegen", en: "Add yacht", de: "Yacht hinzufügen", fr: "Ajouter un yacht" })}</Link> : undefined} />}
        </ApiState>}
      </Card>
    </div>

    {(can("appointments.view") || can("operational_tasks.view")) && <div className="ov-grid ov-grid-secondary">
      {can("appointments.view") && <DashboardAppointments events={appointments.result ? events : undefined} loading={!appointments.result && !appointments.error} locale={locale} base={base} />}
      {can("operational_tasks.view") && <InsightCard title={t({ nl: "Voortgang van mijn taken", en: "My task progress", de: "Fortschritt meiner Aufgaben", fr: "Avancement de mes tâches" })} description={t({ nl: "Status van de taken die aan jou zijn toegewezen", en: "Status of the tasks assigned to you", de: "Status der Ihnen zugewiesenen Aufgaben", fr: "Statut des tâches qui vous sont assignées" })}>
        {tasks.result ? <Breakdown label={t({ nl: "Taakstatussen", en: "Task statuses", de: "Aufgabenstatus", fr: "Statuts des tâches" })} items={(["todo", "in_progress", "blocked", "done"] as const).map(key => ({ label: term(locale, "taskStatus", key), value: taskList.filter(task => task.status === key).length }))} /> : <ApiState error={tasks.error} retry={tasks.reload} />}
      </InsightCard>}
    </div>}
  </div>;
}

const activityModules: Record<ActivityModule, { icon: ReactNode; label: { nl: string; en: string; de: string; fr: string } }> = {
  cases: { icon: <FolderOpen size={16} />, label: { nl: "Verkoopdossier", en: "Sales case", de: "Verkaufsvorgang", fr: "Dossier de vente" } },
  offers: { icon: <Gavel size={16} />, label: { nl: "Bod", en: "Offer", de: "Angebot", fr: "Offre" } },
  appointments: { icon: <CalendarCheck size={16} />, label: { nl: "Afspraak", en: "Appointment", de: "Termin", fr: "Rendez-vous" } },
  tasks: { icon: <CheckSquare size={16} />, label: { nl: "Taak", en: "Task", de: "Aufgabe", fr: "Tâche" } },
  messages: { icon: <MessageSquareText size={16} />, label: { nl: "Bericht", en: "Message", de: "Nachricht", fr: "Message" } },
  yachts: { icon: <Sailboat size={16} />, label: { nl: "Jacht", en: "Yacht", de: "Yacht", fr: "Yacht" } },
};

/** Latest changes across sales cases, offers, appointments, tasks, messages and yachts, as the server scoped them for this user. */
function RecentActivity({ feed, locale, base, format }: { feed: NonNullable<Overview["recent_activity"]>; locale: Locale; base: string; format: (iso: string) => string }) {
  const t = translator(locale);
  const hidden = (Object.entries(feed.modules) as [ActivityModule, { available: boolean }][]).filter(([, state]) => !state.available).map(([module]) => t(activityModules[module].label));
  const href = (item: ActivityItem) => ({
    cases: `/sales/dossiers/${encodeURIComponent(item.id)}`, offers: `/sales/bids/${encodeURIComponent(item.id)}`, appointments: `/planning/appointments/${encodeURIComponent(item.id)}`,
    tasks: `/planning/tasks/${encodeURIComponent(item.id)}`, messages: `/messages?conversation=${encodeURIComponent(item.id)}`, yachts: `/yachts/${encodeURIComponent(item.id)}`,
  })[item.module];
  const title = (item: ActivityItem) => {
    switch (item.module) {
      case "cases": return term(locale, "caseStage", item.status);
      case "offers": return `${money(item.amount_minor, item.currency ?? "EUR", locale)} · ${term(locale, "status", item.status)}`;
      case "appointments": return `${item.title ? term(locale, "appointmentType", item.title) : t(activityModules.appointments.label)} · ${term(locale, "status", item.status)}`;
      case "tasks": return `${item.title && taskTypes[item.title] ? t(taskTypes[item.title]) : t(activityModules.tasks.label)} · ${term(locale, "taskStatus", item.status)}`;
      case "messages": return item.title || t({ nl: "Gesprek", en: "Conversation", de: "Gespräch", fr: "Conversation" });
      case "yachts": return item.title || t(activityModules.yachts.label);
    }
  };
  return <Card icon={<Activity size={17} />} title={t({ nl: "Recente activiteit", en: "Recent activity", de: "Neueste Aktivität", fr: "Activité récente" })}
    subtitle={t({ nl: "Laatste wijzigingen in dossiers, biedingen, agenda, taken, berichten en jachten", en: "Latest changes in cases, offers, calendar, tasks, messages and yachts", de: "Neueste Änderungen in Vorgängen, Angeboten, Kalender, Aufgaben, Nachrichten und Yachten", fr: "Dernières modifications des dossiers, offres, agenda, tâches, messages et yachts" })}>
    {feed.items.length ? <ul className="wc-cases">{feed.items.map(item => <li key={item.module + item.id}>
      <Link href={base + href(item)}>
        {item.yacht_id ? <YachtCover id={item.yacht_id} /> : <span className="wc-action-icon ui-chip-neutral" aria-hidden="true">{activityModules[item.module].icon}</span>}
        <span className="wc-case-main"><strong>{title(item)}</strong><small>{t(activityModules[item.module].label)}{item.yacht_id && item.module !== "yachts" ? <YachtName id={item.yacht_id} fallback="" suffix="" prefix=" · " /> : null}{item.case_id && item.module !== "cases" ? <> · <span className="wc-mono">#{item.case_id.slice(-6)}</span></> : null}</small></span>
        <span className="wc-case-time">{format(item.occurred_at)}</span>
      </Link>
    </li>)}</ul> : <EmptyState icon={<Activity size={22} />} title={t({ nl: "Nog geen activiteit", en: "No activity yet", de: "Noch keine Aktivität", fr: "Pas encore d’activité" })} />}
    {hidden.length > 0 && <p className="wc-muted"><small>{t({ nl: "Niet zichtbaar in jouw rol: ", en: "Not visible in your role: ", de: "In Ihrer Rolle nicht sichtbar: ", fr: "Non visible pour votre rôle : " })}{hidden.join(", ")}</small></p>}
  </Card>;
}

function YachtCover({ id, size = 44 }: { id?: string | null; size?: number }) {
  const cover = useYachtCover(id);
  return <YachtThumb src={cover} size={size} />;
}

function YachtName({ id, fallback = "", suffix = "", prefix = "" }: { id?: string | null; fallback?: string; suffix?: string; prefix?: string }) {
  const summary = useYachtSummary(id);
  if (!id) return <>{fallback}{suffix}</>;
  if (summary === undefined) return <span className="wc-name-loading">{prefix}…{suffix}</span>;
  return <>{summary?.name || fallback ? prefix : ""}{summary?.name || fallback}{suffix}</>;
}

/** Smooth area curve of appointments per day (pure SVG). */
function WeekCurve({ values, labels, label }: { values: number[]; labels: string[]; label: string }) {
  const width = 420, height = 120, max = Math.max(1, ...values), step = width / (values.length - 1);
  const points = values.map((value, index) => [index * step, height - 16 - (value / max) * (height - 36)] as const);
  const path = points.map(([x, y], index) => {
    if (!index) return `M${x},${y}`;
    const [px, py] = points[index - 1];
    return `C${px + step / 2},${py} ${x - step / 2},${y} ${x},${y}`;
  }).join(" ");
  return <figure className="wc-curve" aria-label={`${label}: ${values.map((value, index) => `${labels[index]} ${value}`).join(", ")}`}>
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="wc-curve-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#3b8fcc" stopOpacity=".22" /><stop offset="1" stopColor="#3b8fcc" stopOpacity="0" /></linearGradient></defs>
      <path d={`${path} L${width},${height} L0,${height} Z`} fill="url(#wc-curve-fill)" />
      <path d={path} fill="none" stroke="#2a77b1" strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {points.map(([x, y], index) => values[index] > 0 && <circle key={index} cx={x} cy={y} r="3.5" fill="#fff" stroke="#2a77b1" strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
    </svg>
    <figcaption>{labels.map((day, index) => <span key={index}>{day}<b>{values[index] || ""}</b></span>)}</figcaption>
  </figure>;
}
