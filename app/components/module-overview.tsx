"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "./session-workspace";
import { useApi, ApiState } from "./api-state";
import { PortalHome } from "./portal-home";
import { pwaBrandName } from "../navigation-brand";
import { CountCards, InsightCard, ValueChart, Breakdown } from "./workspace-insights";
import { DashboardAppointments } from "./dashboard-visuals";

export function ModuleOverview({locale}: {locale:"nl"|"en"}) {
  const {account, activeRole, scopeQuery} = useSession();
  const nl = locale === "nl";
  const base = `/${locale}/dashboard`;
  const can = (key:string) => account.capabilities.includes(key);
  const scope = new URLSearchParams(scopeQuery);
  if (["location","organization"].includes(account.active_context.scope_type) && account.active_context.scope_id) scope.set(account.active_context.scope_type + "_id", account.active_context.scope_id);
  const cases = useApi<{open_cases:number;open_offers:number}>(can("cases.view") ? "/dashboard/cases?"+scope : null);
  const yachts = useApi<{id:string;name:string;make:string;model:string;status:string}[]>(can("yachts.view") ? "/yachts?limit=5&"+scope : null);
  const tasks = useApi<{id:string;status:string;type:string}[]>(can("operational_tasks.view") ? "/operational-tasks?mine=1" : null);
  const conversations = useApi<{id:string;unread_count?:number}[]>(can("conversations.read") ? "/conversations?unread=1&limit=5" : null);
  const [now] = useState(() => new Date());
  const end = new Date(now.getTime()+7*86400000);
  const appointments = useApi<{events:{id:string;appointment_type:string;starts_at_utc:string;status:string}[]}>(can("appointments.view") ? "/calendar/events?"+new URLSearchParams({from:now.toISOString(),to:end.toISOString(),...Object.fromEntries(scope)}) : null);
  const recent = useApi<{id:string;stage:string;last_activity_at:string|null}[]>(can("cases.view") ? "/cases?limit=5&"+scope : null);
  if (activeRole && ["buyer","seller"].includes(activeRole.key) && account.readiness[activeRole.key]?.mode !== "full") return <PortalHome locale={locale}/>;
  const stats = [
    {label:nl?"Jachten":"Yachts",value:yachts.result?.data.length,path:"/yachts",hint:nl?"Recent opgehaalde dossiers (max. 5)":"Recently loaded dossiers (up to 5)",state:yachts,enabled:can("yachts.view")},
    {label:nl?"Open biedingen":"Open offers",value:cases.result?.data.open_offers,path:"/sales/bids",hint:nl?"Binnen jouw toegang":"Within your access",state:cases,enabled:can("cases.view")},
    {label:nl?"Afspraken":"Appointments",value:appointments.result?.data.events.length,path:"/planning",hint:nl?"Komende 7 dagen":"Next 7 days",state:appointments,enabled:can("appointments.view")},
    {label:nl?"Mijn open taken":"My pending tasks",value:tasks.result?.data.filter(t=>t.status!=="done").length,path:"/planning/tasks",hint:nl?"Opgehaalde taken (max. 500)":"Loaded tasks (up to 500)",state:tasks,enabled:can("operational_tasks.view")},
    {label:nl?"Ongelezen gesprekken":"Unread conversations",value:conversations.result?.data.length,path:"/messages",hint:nl?"Eerste pagina (max. 5)":"First page (up to 5)",state:conversations,enabled:can("conversations.read")},
  ];
  return <>
    <section className="ns-hero"><p className="ns-kicker">{pwaBrandName} · YACHT PLATFORM</p><h1>{nl?"Welkom terug, ":"Welcome back, "}{account.display_name.split(" ")[0]}.</h1><p>{nl?"Alles rondom je jachten. Op één plek. Houd zicht op je dossiers, biedingen en de volgende afspraak.":"Everything around your yachts. In one place. Keep track of dossiers, offers and your next appointment."}</p><Link className="ns-button" href={base+"/yachts"}>{nl?"Bekijk jachten":"View yachts"} →</Link></section>
    <CountCards items={stats.filter(stat=>stat.path!=="/planning/tasks").map((stat,index)=>({label:stat.label,value:<Link href={base+stat.path}>{stat.enabled?stat.value??"—":"—"}</Link>,hint:stat.enabled?stat.hint:nl?"Geen toegang":"No access",icon:(["yachts","money","calendar","messages"] as const)[index]}))}/>
    {stats.filter(stat=>stat.enabled&&stat.state.error).map(stat=><ApiState key={stat.path} error={stat.state.error} retry={stat.state.reload}/>)}
    <div className="ns-two-col"><section className="ns-card"><h2>{nl?"Recente activiteit":"Recent activity"}</h2>{can("cases.view")?<ApiState error={recent.error} retry={recent.reload}>{recent.result && <ul className="ns-list">{recent.result.data.map(item=><li key={item.id}><Link href={base+"/sales/dossiers/"+item.id}>{nl?"Dossier":"Case"} {item.id.slice(-8)} · {item.stage.replaceAll("_"," ")}</Link><div className="ns-muted">{item.last_activity_at?new Date(item.last_activity_at).toLocaleString(locale):"—"}</div></li>)}{!recent.result.data.length&&<li>{nl?"Nog geen activiteit.":"No activity yet."}</li>}</ul>}</ApiState>:<p className="ns-muted">{nl?"Geen toegankelijke dossieractiviteit.":"No accessible case activity."}</p>}</section>
    <section className="ns-card"><h2>{nl?"Komende afspraken":"Upcoming appointments"}</h2>{can("appointments.view")?<ApiState error={appointments.error} retry={appointments.reload}>{appointments.result&&<ul className="ns-list">{appointments.result.data.events.slice(0,5).map(item=><li key={item.id}><Link href={base+"/planning/appointments/"+item.id}>{item.appointment_type.replaceAll("_"," ")}</Link><div className="ns-muted">{new Date(item.starts_at_utc).toLocaleString(locale)}</div></li>)}{!appointments.result.data.events.length&&<li>{nl?"Geen afspraken deze week.":"No appointments this week."}</li>}</ul>}</ApiState>:<p>{nl?"Geen toegang":"No access"}</p>}</section></div>
    <div className="ns-two-col ns-overview-insights"><div className="ns-detail-aside">
      {can("appointments.view")&&<InsightCard title={nl?"Afspraken per dag":"Appointments by day"} description={nl?"Je planning voor de komende 7 dagen":"Your schedule for the next 7 days"}>{appointments.result?<ValueChart label={nl?"Werkelijk ingeplande afspraken · Europe/Amsterdam":"Scheduled appointments · Europe/Amsterdam"} items={Array.from({length:7},(_,index)=>{const date=new Date(now.getTime()+index*86400000);const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Amsterdam"}).format(date);return {label:new Intl.DateTimeFormat(locale,{weekday:"short",timeZone:"Europe/Amsterdam"}).format(date),value:appointments.result!.data.events.filter(item=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Amsterdam"}).format(new Date(item.starts_at_utc))===day).length};})}/>:<p className="ns-muted">{nl?"Grafiek laden…":"Loading chart…"}</p>}</InsightCard>}
      {can("operational_tasks.view")&&<InsightCard title={nl?"Voortgang van mijn taken":"My task progress"} description={nl?"Verdeling van opgehaalde taken (max. 500)":"Breakdown of loaded tasks (up to 500)"}>{tasks.result?<Breakdown label={nl?"Taakstatussen":"Task statuses"} items={[["todo",nl?"Te doen":"To do"],["in_progress",nl?"In uitvoering":"In progress"],["blocked",nl?"Geblokkeerd":"Blocked"],["done",nl?"Afgerond":"Completed"]].map(([key,label])=>({label,value:tasks.result!.data.filter(task=>task.status===key).length}))}/>:<p className="ns-muted">{nl?"Taken laden…":"Loading tasks…"}</p>}</InsightCard>}
    </div>{can("appointments.view")&&<DashboardAppointments events={appointments.result?.data.events} loading={!appointments.result&&!appointments.error} locale={locale} base={base}/>}</div>
  </>;
}
