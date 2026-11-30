"use client";

import { Activity, ArrowRight, CalendarDays, CheckCircle2, Gavel, Layers, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { adminDescription, adminLabel, adminTitle, quickViews } from "../admin-preview-data";
import { api } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { statusLabel, term } from "../i18n-terms";
import { useSession } from "./session-workspace";
import { LoadingRows } from "./workspace-loading";
import { DashboardAppointments, DashboardGraph, DashboardProgress } from "./dashboard-visuals";
import { dashboardRefreshEvent, RefreshButton, trackDashboardRequest } from "./dashboard-refresh";
import { translate, type Locale } from "../i18n";

type Summary = {
  period: { currency: string };
  counts: Record<string, number | null>;
  kpis: Record<string, { value: number | null }>;
};
type AuditEvent = { id: string; action: string; outcome: string; created_at: string };
type Appointment = { id: string; appointment_type: string; status: string; starts_at_utc: string };

const metricDefinitions = [
  { key: "unique_new_leads", label: { nl: "Nieuwe leads", en: "New leads", de: "Neue Leads" }, route: "admin/biddings", Icon: TrendingUp },
  { key: "booked_viewings", label: { nl: "Geboekte bezichtigingen", en: "Booked viewings", de: "Gebuchte Besichtigungen" }, route: "admin/schedule", Icon: CalendarDays },
  { key: "eligible_offer_cases", label: { nl: "Dossiers met geldige biedingen", en: "Cases with eligible offers", de: "Vorgänge mit gültigen Angeboten" }, route: "admin/biddings", Icon: Gavel },
  { key: "closed_sales", label: { nl: "Afgeronde verkopen in leadcohort", en: "Completed sales in lead cohort", de: "Abgeschlossene Verkäufe in der Lead-Kohorte" }, route: "admin/biddings", Icon: CheckCircle2 },
] as const;

function analyticsPath(today: string, days: number, offset = 0) {
  return "/admin/analytics/summary?" + new URLSearchParams(analyticsDates(today, days, offset));
}

function analyticsDates(today: string, days: number, offset: number) {
  const to = new Date(today + "T00:00:00Z");
  to.setUTCDate(to.getUTCDate() - offset);
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - days + 1);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

type TrendBucket = ReturnType<typeof analyticsDates> & { counts?: Summary["counts"] };

function useMetricTrend(today: string, days: number, enabled: boolean) {
  const { revision } = useSession();
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const reload = () => setRefresh(value => value + 1);
    window.addEventListener(dashboardRefreshEvent, reload);
    return () => window.removeEventListener(dashboardRefreshEvent, reload);
  }, []);
  const step = days === 30 ? 5 : 1;
  const requestKey = `${today}:${days}:${revision}:${refresh}`;
  const [result, setResult] = useState<{ key: string; buckets: TrendBucket[] }>();

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const finish = trackDashboardRequest();
    const windows = Array.from({ length: days / step }, (_, index) =>
      analyticsDates(today, step, days - (index + 1) * step));
    const requests = windows.map(range =>
      api<Summary>("/admin/analytics/summary?" + new URLSearchParams(range), { signal: controller.signal }));

    Promise.allSettled(requests).then(responses => {
      if (controller.signal.aborted) return;
      const buckets = windows.map((range, index) => {
        const response = responses[index];
        return { ...range, counts: response.status === "fulfilled" ? response.value.data.counts : undefined };
      });
      setResult({ key: requestKey, buckets });
    }).finally(finish);
    return () => { controller.abort(); finish(); };
  }, [days, enabled, requestKey, step, today]);

  return result?.key === requestKey ? result.buckets : undefined;
}

export function AdminOverview({ name, locale }: { name: string; locale: Locale }) {
  const [days, setDays] = useState(7);
  const [now] = useState(() => new Date());
  const base = `/${locale}/dashboard`;
  const t = (nl: string, en: string, de: string) => translate(locale, { nl, en, de });
  const metrics = metricDefinitions.map(metric => ({ ...metric, label: translate(locale, metric.label) }));
  const today = now.toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Amsterdam" });
  const summary = useApi<Summary>(analyticsPath(today, days));
  const yesterday = useApi<Summary>(analyticsPath(today, 1, 1));
  const audit = useApi<AuditEvent[]>("/admin/audit-events?limit=5");
  const upcoming = useApi<{ events: Appointment[] }>("/calendar/events?" + new URLSearchParams({
    from: now.toISOString(), to: new Date(now.getTime() + 7 * 86400000).toISOString(),
  }));
  const data = summary.result?.data;
  const trend = useMetricTrend(today, days, Boolean(data) && !summary.error);
  const loadingSummary = !data && !summary.error;
  const yesterdayCounts = yesterday.result?.data.counts;
  const count = (value: number | null | undefined) => value == null ? "–" : number.format(value);
  const percent = (value: number | null | undefined) => value == null ? "–" : number.format(value) + "%";
  const commission = data?.counts.commission_minor;
  const snapshots = data && [
    [t("Gekwalificeerde leads", "Qualified leads", "Qualifizierte Leads"), count(data.counts.qualified_leads)],
    [t("Opkomst bezichtigingen", "Viewing attendance", "Besichtigungsquote"), percent(data.kpis.viewing_attendance_pct?.value)],
    [t("Bod naar verkoop", "Offer to sale", "Angebot zu Verkauf"), percent(data.kpis.offer_to_sale_pct?.value)],
    [t("Uitbetaalde commissie", "Paid commission", "Ausgezahlte Provision"), commission == null ? "–" : new Intl.NumberFormat(locale, {
      style: "currency", currency: data.period.currency,
    }).format(commission / 100)],
  ];
  const appointments = upcoming.result?.data.events;
  const bookings = appointments?.filter(event => event.status === "confirmed");
  const events = appointments?.slice(0, 5);

  return (
    <div className="admin-page admin-overview">
      <section className="admin-welcome" aria-labelledby="admin-overview-title">
        <div><p className="dashboard-eyebrow">{t("JOUW WERKRUIMTE", "YOUR COMMAND CENTER", "IHR ARBEITSBEREICH")}</p><h1 id="admin-overview-title">{adminTitle("admin", locale)}</h1><p>{t("Welkom terug", "Welcome back", "Willkommen zurück")}, {name}. {t("Dit is je vloot in één oogopslag.", "Here’s your fleet at a glance.", "Ihre Flotte auf einen Blick.")}</p></div>
        <div className="dashboard-overview-actions"><Link href={`${base}/admin?section=analytics`}>{t("Analytics & AI-inzichten", "Analytics & AI insights", "Analytics & KI-Erkenntnisse")}</Link><span className="dashboard-date"><CalendarDays size={15}/>{new Intl.DateTimeFormat(locale, {day:"numeric",month:"short",year:"numeric",timeZone:"Europe/Amsterdam"}).format(now)}</span><RefreshButton locale={locale}/>
        <div className="admin-segments" role="group" aria-label={t("Rapportageperiode", "Reporting period", "Berichtszeitraum")}>
          {[7, 30].map((period) => <button type="button" key={period} aria-pressed={period === days} onClick={() => setDays(period)}>
            {period} {t("dagen", "days", "Tage")}
          </button>)}
        </div>
        </div>
      </section>
      <div className="admin-metrics" aria-label={t("Kerncijfers", "Key metrics", "Kennzahlen")} aria-busy={loadingSummary || !trend && Boolean(data)}>
        {metrics.map(({ key, label, route, Icon }) => {
          return <Link className="admin-metric" href={`${base}/${route}`} key={key}>
            <div className="admin-metric-top"><span><Icon size={20} aria-hidden="true" /></span></div>
            <h2>{label}</h2>
            {loadingSummary ? <span className="workspace-skeleton admin-loading-total" aria-hidden="true" /> : <strong>{count(data?.counts[key])}</strong>}
            <MetricTrend buckets={trend} metric={key} days={days} locale={locale}
              loading={loadingSummary || (!trend && Boolean(data))} />
            <span className="admin-metric-link">{t("Details bekijken", "View details", "Details ansehen")} <ArrowRight size={15} aria-hidden="true" /></span>
          </Link>;
        })}
      </div>
      <div className="dashboard-insights-grid">
        <DashboardGraph buckets={trend} metrics={metrics} days={days} locale={locale} loading={loadingSummary || (!trend && Boolean(data))}/>
        <DashboardProgress counts={data?.counts} metrics={metrics} locale={locale}/>
      </div>
      <section className="admin-panel admin-performance" aria-labelledby="performance-title">
        <header><div><p>{t("Bedrijfsinzichten", "Business insights", "Geschäftseinblicke")}</p><h2 id="performance-title">{t("Prestaties in één oogopslag", "Performance Snapshot", "Leistung auf einen Blick")}</h2></div><Sparkles size={21} aria-hidden="true" /></header>
        <ApiState error={summary.error} retry={summary.reload}>
          {snapshots && <div className="admin-snapshots">
            {snapshots.map(([label, value], index) => <div key={label}><span>{label}</span><strong>{value}</strong>{(index === 1 || index === 2) && <progress aria-label={label} max={100} value={Math.min(100, Math.max(0, (index === 1 ? data?.kpis.viewing_attendance_pct?.value : data?.kpis.offer_to_sale_pct?.value) ?? 0))}/>}</div>)}
          </div>}
        </ApiState>
      </section>
      {upcoming.error ? <section className="admin-panel"><h2>{t("Afspraken & proefvaarten", "Appointments & test sails", "Termine & Probefahrten")}</h2><ApiState error={upcoming.error} retry={upcoming.reload}/></section> : <DashboardAppointments events={appointments} locale={locale} base={base} loading={!appointments}/>}
      <div className="admin-overview-pair">
        <section className="admin-panel"><h2>{t("Prestaties van gisteren", "Yesterday’s Performance", "Leistung von gestern")}</h2>
          <ApiState error={yesterday.error} retry={yesterday.reload}>
            {yesterdayCounts && <ul className="admin-demo-list">
              {metrics.slice(0, 3).map(({ key, label }) => <li key={key}>
                <strong>{label}</strong><span>{count(yesterdayCounts[key])}</span>
              </li>)}
            </ul>}
          </ApiState>
        </section>
        <section className="admin-panel"><h2>{t("Laatste platformactiviteit", "Latest Platform Activity", "Neueste Plattformaktivität")}</h2>
          <ApiState error={audit.error} retry={audit.reload}>
            {audit.result && (audit.result.data.length ? <ul className="admin-demo-list">
              {audit.result.data.map((event) => <li key={event.id}>
                <strong>{event.action}</strong><span>{event.outcome} · {date.format(new Date(event.created_at))}</span>
              </li>)}
            </ul> : <p>{t("Geen activiteit om te tonen.", "No activity to show.", "Keine Aktivität vorhanden.")}</p>)}
          </ApiState>
        </section>
      </div>
      <section className="admin-panel" aria-labelledby="quick-access-title">
        <h2 id="quick-access-title">{t("Snel naar", "Quick access", "Schnellzugriff")}</h2>
        <div className="admin-shortcuts">
          {quickViews.map((key) => {
            const label = adminLabel(key, locale), description = adminDescription(key, locale);
            return <Link key={key} href={`${base}/${key}`}><Layers size={19} aria-hidden="true" /><div><strong>{label}</strong><p>{description}</p></div><ArrowRight size={16} aria-hidden="true" /></Link>;
          })}
        </div>
      </section>
      <div className="admin-overview-pair">
        <section className="admin-panel"><h2><CalendarDays size={20} aria-hidden="true" />{t("Boekingen & proefvaarten", "Bookings & Test Drives", "Buchungen & Probefahrten")}</h2>
          {bookings ? <ul className="admin-demo-list">
              <li><strong>{t("Bezichtigingen", "Viewings", "Besichtigungen")}</strong><span>{count(bookings.filter(event => event.appointment_type === "viewing").length)} {t("bevestigd in de komende 7 dagen", "confirmed in the next 7 days", "bestätigt in den nächsten 7 Tagen")}</span></li>
              <li><strong>{t("Proefvaarten", "Test drives", "Probefahrten")}</strong><span>{count(bookings.filter(event => event.appointment_type === "sea_trial").length)} {t("bevestigd in de komende 7 dagen", "confirmed in the next 7 days", "bestätigt in den nächsten 7 Tagen")}</span></li>
            </ul> : upcoming.error ? <p>{t("Agendagegevens niet beschikbaar.", "Calendar data unavailable.", "Kalenderdaten nicht verfügbar.")}</p> : <LoadingRows label={t("Agenda laden…", "Loading calendar…", "Kalender wird geladen…")} />}
          <Link className="admin-inline-link" href={`${base}/admin/schedule`}>{t("Volledige planning openen", "Open full schedule", "Vollständige Planung öffnen")} <ArrowRight size={16} aria-hidden="true" /></Link>
        </section>
        <section className="admin-panel"><h2><Activity size={20} aria-hidden="true" />{t("Komende afspraken", "Upcoming events", "Anstehende Termine")}</h2>
          <ApiState error={upcoming.error} retry={upcoming.reload}>
            {events && (events.length ? <ul className="admin-demo-list">
              {events.map((event) => <li key={event.id}>
                <strong>{locale === "en" ? event.appointment_type.replaceAll("_", " ") : term(locale, "appointmentType", event.appointment_type)}</strong>
                <span><time dateTime={event.starts_at_utc}>{date.format(new Date(event.starts_at_utc))}</time> · {locale === "en" ? event.status.replaceAll("_", " ") : statusLabel(locale, event.status)}</span>
              </li>)}
            </ul> : <p>{t("Geen afspraken in de komende zeven dagen.", "No events scheduled for the next seven days.", "Keine Termine in den nächsten sieben Tagen.")}</p>)}
          </ApiState>
        </section>
      </div>
    </div>
  );
}

function MetricTrend({ buckets, metric, days, locale, loading }: {
  buckets?: TrendBucket[];
  metric: string;
  days: number;
  locale: Locale;
  loading: boolean;
}) {
  const t = (nl: string, en: string, de: string) => translate(locale, { nl, en, de });
  const caption = days === 7 ? t("Totalen per dag", "Daily totals", "Tagessummen") : t("Totalen per 5 dagen", "Totals by 5-day period", "Summen pro 5 Tage");
  if (loading) return <div className="admin-metric-chart" aria-hidden="true">
    <span className="workspace-skeleton admin-loading-chart" />
    <span className="workspace-skeleton admin-loading-caption" />
  </div>;

  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const number = new Intl.NumberFormat(locale);
  const points = buckets?.map(({ from, to, counts }) => {
    const start = date.format(new Date(from));
    const range = from === to ? start : `${start} – ${date.format(new Date(to))}`;
    const value = counts?.[metric];
    return { from, value, label: `${range}: ${value == null ? t("niet beschikbaar", "unavailable", "nicht verfügbar") : number.format(value)}` };
  }) ?? [];
  if (!points.some(point => point.value != null)) {
    return <div className="admin-metric-chart admin-metric-chart-empty">{t("Trend niet beschikbaar", "Trend unavailable", "Trend nicht verfügbar")}</div>;
  }

  const maximum = Math.max(1, ...points.map(point => point.value ?? 0));
  return <div className="admin-metric-chart">
    <div className="admin-metric-bars" role="img" aria-label={`${caption}. ${points.map(point => point.label).join("; ")}`}>
      {points.map(({ from, label, value }) => <span className="admin-metric-bar-slot" key={from} title={label} aria-hidden="true">
        <i data-missing={value == null} style={{ height: value == null ? 0 : `max(2px, ${value / maximum * 100}%)` }} />
      </span>)}
    </div>
    <small>{caption}</small>
  </div>;
}
