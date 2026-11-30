"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "./session-workspace";
import { useApi, ApiState } from "./api-state";
import { PortalHome } from "./portal-home";
import { pwaBrandName } from "../navigation-brand";
import { CountCards, InsightCard, ValueChart, Breakdown } from "./workspace-insights";
import { DashboardAppointments } from "./dashboard-visuals";
import { translate, type Locale } from "../i18n";
import { term } from "../i18n-terms";

export function ModuleOverview({locale}: {locale:Locale}) {
  const {account, activeRole, scopeQuery} = useSession();
  const nl = locale === "nl";
  const base = `/${locale}/dashboard`;
  const can = (key:string) => account.capabilities.includes(key);
  const scope = new URLSearchParams(scopeQuery);
  if (["location","organization"].includes(account.active_context.scope_type) && account.active_context.scope_id) scope.set(account.active_context.scope_type + "_id", account.active_context.scope_id);
  const cases = useApi<{open_cases:number;open_offers:number}>(can("cases.view") ? "/dashboard/cases?"+scope : null);
  const yachts = useApi<{id:string;name:string;make:string;model:string;status:string}[]>(can("yachts.view") ? "/yachts?status=active&limit=5&"+scope : null);
  const tasks = useApi<{id:string;status:string;type:string}[]>(can("operational_tasks.view") ? "/operational-tasks?mine=1" : null);
  const conversations = useApi<{id:string;unread_count?:number}[]>(can("conversations.read") ? "/conversations?unread=1&limit=5" : null);
  const [now] = useState(() => new Date());
  const end = new Date(now.getTime()+7*86400000);
  const appointments = useApi<{events:{id:string;appointment_type:string;starts_at_utc:string;status:string}[]}>(can("appointments.view") ? "/calendar/events?"+new URLSearchParams({from:now.toISOString(),to:end.toISOString(),...Object.fromEntries(scope)}) : null);
  const recent = useApi<{id:string;stage:string;last_activity_at:string|null}[]>(can("cases.view") ? "/cases?limit=5&"+scope : null);
  // Guard against unexpected payloads so one module cannot break the whole overview.
  const events = Array.isArray(appointments.result?.data?.events) ? appointments.result.data.events : [];
  const taskList = Array.isArray(tasks.result?.data) ? tasks.result.data : [];
  const recentCases = Array.isArray(recent.result?.data) ? recent.result.data : [];
  if (activeRole && ["buyer","seller"].includes(activeRole.key) && account.readiness[activeRole.key]?.mode !== "full") return <PortalHome locale={locale}/>;
  const stats = [
    {label:translate(locale,{nl:"Actieve jachten",en:"Active yachts",de:"Aktive Yachten"}),value:yachts.result?.data.length,path:"/yachts",hint:translate(locale,{nl:"Opgehaalde actieve dossiers (max. 5)",en:"Loaded active dossiers (up to 5)",de:"Geladene aktive Dossiers (max. 5)"}),state:yachts,enabled:can("yachts.view")},
    {label:translate(locale,{nl:"Open biedingen",en:"Open offers",de:"Offene Angebote"}),value:cases.result?.data.open_offers,path:"/sales/bids",hint:translate(locale,{nl:"Binnen jouw toegang",en:"Within your access",de:"Innerhalb Ihres Zugriffs"}),state:cases,enabled:can("cases.view")},
    {label:translate(locale,{nl:"Afspraken",en:"Appointments",de:"Termine"}),value:appointments.result?events.length:undefined,path:"/planning",hint:translate(locale,{nl:"Komende 7 dagen",en:"Next 7 days",de:"Nächste 7 Tage"}),state:appointments,enabled:can("appointments.view")},
    {label:translate(locale,{nl:"Mijn open taken",en:"My pending tasks",de:"Meine offenen Aufgaben"}),value:tasks.result?taskList.filter(t=>t.status!=="done").length:undefined,path:"/planning/tasks",hint:translate(locale,{nl:"Opgehaalde taken (max. 500)",en:"Loaded tasks (up to 500)",de:"Geladene Aufgaben (max. 500)"}),state:tasks,enabled:can("operational_tasks.view")},
    {label:translate(locale,{nl:"Ongelezen gesprekken",en:"Unread conversations",de:"Ungelesene Gespräche"}),value:conversations.result?.data.length,path:"/messages",hint:translate(locale,{nl:"Eerste pagina (max. 5)",en:"First page (up to 5)",de:"Erste Seite (max. 5)"}),state:conversations,enabled:can("conversations.read")},
  ];
  return <>
    <section className="ns-hero"><p className="ns-kicker">{pwaBrandName} · YACHT PLATFORM</p><h1>{translate(locale,{nl:"Welkom terug, ",en:"Welcome back, ",de:"Willkommen zurück, "})}{account.display_name.split(" ")[0]}.</h1><p>{translate(locale,{nl:"Alles rondom je jachten. Op één plek. Houd zicht op je dossiers, biedingen en de volgende afspraak.",en:"Everything around your yachts. In one place. Keep track of dossiers, offers and your next appointment.",de:"Alles rund um Ihre Yachten. An einem Ort. Behalten Sie Dossiers, Angebote und Ihren nächsten Termin im Blick."})}</p><Link className="ns-button" href={base+"/yachts"}>{translate(locale,{nl:"Bekijk jachten",en:"View yachts",de:"Yachten ansehen"})} →</Link></section>
    <CountCards items={stats.map((stat,index)=>({label:stat.label,value:stat.enabled?<Link href={base+stat.path}>{stat.value??"—"}</Link>:"—",hint:stat.enabled?stat.hint:translate(locale,{nl:"Geen toegang",en:"No access",de:"Kein Zugriff"}),icon:(["yachts","money","calendar","tasks","messages"] as const)[index]}))}/>
    {stats.filter(stat=>stat.enabled&&stat.state.error).map(stat=><ApiState key={stat.path} error={stat.state.error} retry={stat.state.reload}/>)}
    <div className="ns-two-col"><section className="ns-card"><h2>{translate(locale,{nl:"Recente activiteit",en:"Recent activity",de:"Letzte Aktivitäten"})}</h2>{can("cases.view")?<ApiState error={recent.error} retry={recent.reload}>{recent.result && <ul className="ns-list">{recentCases.map(item=><li key={item.id}><Link href={base+"/sales/dossiers/"+item.id}>{translate(locale,{nl:"Dossier",en:"Case",de:"Dossier"})} {item.id.slice(-8)} · {term(locale,"caseStage",item.stage)}</Link><div className="ns-muted">{item.last_activity_at?new Date(item.last_activity_at).toLocaleString(locale):"—"}</div></li>)}{!recentCases.length&&<li>{translate(locale,{nl:"Nog geen activiteit.",en:"No activity yet.",de:"Noch keine Aktivität."})}</li>}</ul>}</ApiState>:<p className="ns-muted">{translate(locale,{nl:"Geen toegankelijke dossieractiviteit.",en:"No accessible case activity.",de:"Keine zugängliche Dossieraktivität."})}</p>}</section>
    <section className="ns-card"><h2>{translate(locale,{nl:"Komende afspraken",en:"Upcoming appointments",de:"Anstehende Termine"})}</h2>{can("appointments.view")?<ApiState error={appointments.error} retry={appointments.reload}>{appointments.result&&<ul className="ns-list">{events.slice(0,5).map(item=><li key={item.id}><Link href={base+"/planning/appointments/"+item.id}>{term(locale,"appointmentType",item.appointment_type)}</Link><div className="ns-muted">{new Date(item.starts_at_utc).toLocaleString(locale)}</div></li>)}{!events.length&&<li>{translate(locale,{nl:"Geen afspraken deze week.",en:"No appointments this week.",de:"Keine Termine in dieser Woche."})}</li>}</ul>}</ApiState>:<p>{translate(locale,{nl:"Geen toegang",en:"No access",de:"Kein Zugriff"})}</p>}</section></div>
    <div className="ns-two-col ns-overview-insights"><div className="ns-detail-aside">
      {can("appointments.view")&&<InsightCard title={translate(locale,{nl:"Afspraken per dag",en:"Appointments by day",de:"Termine pro Tag"})} description={translate(locale,{nl:"Je planning voor de komende 7 dagen",en:"Your schedule for the next 7 days",de:"Ihr Zeitplan für die nächsten 7 Tage"})}>{appointments.result?<ValueChart label={translate(locale,{nl:"Werkelijk ingeplande afspraken · Europe/Amsterdam",en:"Scheduled appointments · Europe/Amsterdam",de:"Geplante Termine · Europe/Amsterdam"})} items={Array.from({length:7},(_,index)=>{const date=new Date(now.getTime()+index*86400000);const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Amsterdam"}).format(date);return {label:new Intl.DateTimeFormat(locale,{weekday:"short",timeZone:"Europe/Amsterdam"}).format(date),value:events.filter(item=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Amsterdam"}).format(new Date(item.starts_at_utc))===day).length};})}/>:<p className="ns-muted">{translate(locale,{nl:"Grafiek laden…",en:"Loading chart…",de:"Diagramm wird geladen…"})}</p>}</InsightCard>}
      {can("operational_tasks.view")&&<InsightCard title={translate(locale,{nl:"Voortgang van mijn taken",en:"My task progress",de:"Fortschritt meiner Aufgaben"})} description={translate(locale,{nl:"Verdeling van opgehaalde taken (max. 500)",en:"Breakdown of loaded tasks (up to 500)",de:"Aufteilung der geladenen Aufgaben (max. 500)"})}>{tasks.result?<Breakdown label={translate(locale,{nl:"Taakstatussen",en:"Task statuses",de:"Aufgabenstatus"})} items={[["todo",translate(locale,{nl:"Te doen",en:"To do",de:"Offen"})],["in_progress",translate(locale,{nl:"In uitvoering",en:"In progress",de:"In Bearbeitung"})],["blocked",translate(locale,{nl:"Geblokkeerd",en:"Blocked",de:"Blockiert"})],["done",translate(locale,{nl:"Afgerond",en:"Completed",de:"Erledigt"})]].map(([key,label])=>({label,value:taskList.filter(task=>task.status===key).length}))}/>:<p className="ns-muted">{translate(locale,{nl:"Taken laden…",en:"Loading tasks…",de:"Aufgaben werden geladen…"})}</p>}</InsightCard>}
    </div>{can("appointments.view")&&<DashboardAppointments events={appointments.result?events:undefined} loading={!appointments.result&&!appointments.error} locale={locale} base={base}/>}</div>
  </>;
}
