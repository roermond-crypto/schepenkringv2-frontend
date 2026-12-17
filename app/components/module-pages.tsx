"use client";

import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSectionRouter as useRouter } from "./parent-section";
import { Suspense, useState } from "react";
import { adminGroups, permitted, adminDescription, adminHref, adminTree, type AdminNode } from "../navigation";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { SecuritySettingsLink } from "./mfa-redirect";
import { YachtWorkspace, Dossier } from "./yacht-workspace";
import { YachtStepOne } from "./yacht-step-one";
import { HarbourWorkspace } from "./remaining-admin-pages";
import { AdminInbox } from "./admin-inbox";
import { AdminSchedule } from "./admin-schedule";
import { BookingForm } from "./new-appointment";
import { AppointmentDetails } from "./appointment-dialog";
import { CaseOffers, DealWorkspace } from "./deal-workspace";
import { SalesBids } from "./sales-pages";
import { TaskPages, TasksNoAccess } from "./task-pages";
import type { CalendarAppointment } from "../calendar";
import { ModulePageHeading, PageActions } from "./workspace-page-heading";
import { ArrowLeft, Pencil, Plus, Image, Anchor } from "lucide-react";
import { CountCards, InsightCard, RecordCalendar } from "./workspace-insights";
import {ParentSection,ParentRecordTabs,sectionParts} from "./parent-section";
import {ParentAdministration} from "./parent-administration";
import {YachtFeeds} from "./yacht-feeds";
import { translate, type Locale } from "../i18n";


export function ModulePage({sections,locale}: {sections:string[];locale:Locale}) {
  return <Suspense fallback={<p role="status">{locale==="nl"?"Laden…":"Loading…"}</p>}><ParentSection locale={locale}><ModuleContent sections={sections} locale={locale}/></ParentSection></Suspense>;
}
function ModuleContent({sections:routeSections,locale}: {sections:string[];locale:Locale}) {
  const {account} = useSession();
  const params=useSearchParams();
  const sections=sectionParts(routeSections,new URLSearchParams(params));
  const nl = locale === "nl";
  const [module, resource, id, action] = sections;
  const base = `/${locale}/dashboard`;
  const required:Record<string,string>={yachts:resource==="harbors"?"resources.view":"yachts.view",sales:"cases.view",planning:resource==="tasks"?"operational_tasks.view":"appointments.view",messages:"conversations.read"};
  const allowed = !required[module] || account.capabilities.includes(required[module]);
  return <>
    <ModulePageHeading sections={sections} locale={locale} capabilities={account.capabilities}/>
    <ParentRecordTabs parts={sections} locale={locale} capabilities={account.capabilities}/>


    {!allowed?(module==="planning"&&resource==="tasks"?<TasksNoAccess locale={locale}/>:<Denied locale={locale}/>):module==="admin"?<ParentAdministration parts={sections} locale={locale} overview={<AdminCentre locale={locale}/>}/>:module==="account"?<SecuritySettingsLink locale={locale}/>:module==="messages"?<AdminInbox locale={locale}/>:module==="yachts"?<YachtPages parts={sections.slice(1)} locale={locale}/>:module==="planning"?resource==="tasks"?<TaskPages parts={sections.slice(2)} locale={locale}/>:resource==="appointments"?<AppointmentPage id={id} edit={action==="edit"} locale={locale}/>:<AdminSchedule locale={locale}/>:module==="sales"?resource==="dossiers"?id?<DossierPage id={id} locale={locale}/>:<DealWorkspace locale={locale}/>:<SalesBids parts={sections.slice(2)} locale={locale}/>:null}
  </>;
}
export function Denied({locale}: {locale:Locale}) {return <p role="alert">{locale==="nl"?"Je hebt geen toegang tot dit onderdeel in de huidige context.":"You do not have access to this section in the current context."}</p>;}

function AdminCentre({locale}: {locale:Locale}) {
  const {account,scopeQuery} = useSession();
  const [search,setSearch] = useState("");
  const nl = locale==="nl";
  const groups=adminGroups.map(group=>({...group,items:group.items.filter(item=>permitted(account.capabilities,item)&&[item.nl,item.en,group.nl,group.en,adminDescription(item,locale)].join(" ").toLowerCase().includes(search.toLowerCase()))}));
  function pages(nodes:AdminNode[]) {
    return <ol className="ns-page-tree">{nodes.map(item=><li key={item.path}><Link href={adminHref(item.path,locale,scopeQuery)}><span>{nl?item.nl:item.en}<small className="ns-module-description">{adminDescription(item,locale)}</small></span></Link>{item.children.length>0&&pages(item.children)}</li>)}</ol>;
  }
  return <><FilterPanel><label style={{maxWidth:380,marginBottom:22}}>{translate(locale,{nl:"Zoek een beheeronderdeel",en:"Search administration",de:"Verwaltung durchsuchen",fr:"Rechercher dans l’administration"})}<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label></FilterPanel><div className="ns-groups">{groups.filter(g=>g.items.length).map(group=><section className="ns-card ns-group" key={group.en}><h2>{nl?group.nl:group.en}</h2>{pages(adminTree(group.items))}</section>)}</div>{!groups.some(g=>g.items.length)&&<p>{translate(locale,{nl:"Geen toegankelijke onderdelen gevonden.",en:"No accessible tools found.",de:"Keine zugänglichen Bereiche gefunden.",fr:"Aucun outil accessible trouvé."})}</p>}</>;
}

function YachtPages({parts,locale}: {parts:string[];locale:Locale}) {
  const {account,platformAdmin} = useSession();
  const router = useRouter();
  const yachtQuery=useSearchParams();
  const listing=yachtQuery.get("listing"),recordContext=yachtQuery.size?"?"+yachtQuery.toString():"";
  const [id,action]=parts;
  const nl=locale==="nl";
  const base=`/${locale}/dashboard/yachts`;
  const state = useApi<{id:string;version:number;name:string;make:string;model:string}>(id&&!["new","harbors"].includes(id)?"/yachts/"+encodeURIComponent(id):null);
  if (!id) return <><PageActions><Link className="ns-button" href={base+"/harbors"}><Anchor size={17}/>{translate(locale,{nl:"Jachthavens",en:"Harbors",de:"Yachthäfen",fr:"Ports"})}</Link>{account.capabilities.includes("yachts.create")&&<Link className="ns-button ns-primary" href={base+"/new"}><Plus size={17}/>{translate(locale,{nl:"Nieuw jacht",en:"New yacht",de:"Neue Yacht",fr:"Nouveau yacht"})}</Link>}</PageActions><YachtWorkspace locale={locale} initialListing={listing&&/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(listing)?listing:undefined}/></>;
  if (id==="harbors") return <HarbourWorkspace locale={locale}/>;
  if (id==="new") return account.capabilities.includes("yachts.create")?<section className="ns-card ns-form-card"><YachtStepOne locale={locale} onSaved={id=>router.push(base+"/"+id+"/edit?saved=1")}/></section>:<Denied locale={locale}/>;
  if (action==="feeds") return <><PageActions><Link className="ns-button" href={base+"/"+id}>{translate(locale,{nl:"Terug naar dossier",en:"Back to dossier",de:"Zurück zum Dossier",fr:"Retour au dossier"})}</Link></PageActions>{account.capabilities.includes("yachts.update")&&<Link className="ns-button ns-primary" href={base+"/"+id+"/feeds"+(parts[2]==="edit"?"":"/edit")+recordContext}>{parts[2]==="edit"?(translate(locale,{nl:"Annuleren",en:"Cancel",de:"Abbrechen",fr:"Annuler"})):(translate(locale,{nl:"Feeds bewerken",en:"Edit feeds",de:"Feeds bearbeiten",fr:"Modifier les flux"}))}</Link>}<YachtFeeds key={id+":"+parts[2]} yachtId={id} locale={locale} editing={parts[2]==="edit"}/></>;
  return <><PageActions><Link className="ns-button" href={base}><ArrowLeft size={17}/>{translate(locale,{nl:"Alle jachten",en:"All yachts",de:"Alle Yachten",fr:"Tous les yachts"})}</Link></PageActions>{/* Details, Bewerken, Foto’s and Feeds are in the record tabs. */}
    <Dossier key={id+":"+action} id={id} locale={locale} editable={["edit","media"].includes(action)&&account.capabilities.includes("yachts.update")} reviewer={platformAdmin&&account.capabilities.includes("yachts.approve")} publisher={platformAdmin&&account.capabilities.includes("yachts.publish")} initialTab={action==="media"?"media":"core"} onUpdated={state.reload}/>
  </>;
}
function DossierPage({id,locale}: {id:string;locale:Locale}) {
  // The dossier detail renders its own actions (messages, offers, planning, contracts).
  return <CaseOffers caseId={id} locale={locale} pageMode/>;
}
function AppointmentPage({id,edit,locale}: {id:string;edit:boolean;locale:Locale}) {
  const {account}=useSession();
  const router=useRouter();
  const locations=useApi<{id:string;name:string}[]>(id==="new"&&account.capabilities.includes("locations.view")?"/locations?type=marina":null);
  const state=useApi<CalendarAppointment>(id!=="new"?"/appointments/"+encodeURIComponent(id):null);
  const base=`/${locale}/dashboard/planning/appointments`;
  if(id==="new") return account.capabilities.includes("appointments.schedule")?<section className="ns-card ns-form-card"><h2>{translate(locale,{nl:"Afspraakgegevens",en:"Appointment details",de:"Termindetails",fr:"Détails du rendez-vous"})}</h2><p className="ns-muted">{translate(locale,{nl:"Kies een type, jachthaven en beschikbaar tijdstip. Staat je jachthaven er niet bij, stel hem dan voor via ‘Anders’.",en:"Choose a type, marina and available time. If your marina is not listed, suggest it under ‘Other’.",de:"Wählen Sie Terminart, Hafen und freie Zeit. Fehlt Ihr Hafen, schlagen Sie ihn unter ‚Andere‘ vor.",fr:"Choisissez un type, un port et un créneau libre. Si votre port n’est pas listé, proposez-le sous « Autre »."})}</p><BookingForm locale={locale} location={account.active_context.scope_type==="location"?account.active_context.scope_id:undefined} locations={locations.result?.data} booked={saved=>router.push(base+"/"+saved)}/></section>:<Denied locale={locale}/>;
  const item=state.result?.data,nl=locale==="nl";
  return <><PageActions><Link className="ns-button" href={`/${locale}/dashboard/planning`}><ArrowLeft size={17}/>{translate(locale,{nl:"Terug naar planning",en:"Back to planning",de:"Zurück zur Planung",fr:"Retour au planning"})}</Link>{!edit&&account.capabilities.includes("appointments.schedule")&&<Link className="ns-button ns-primary" href={base+"/"+id+"/edit"}><Pencil size={17}/>{translate(locale,{nl:"Bewerken",en:"Edit",de:"Bearbeiten",fr:"Modifier"})}</Link>}</PageActions>{item&&<CountCards items={[
    {label:translate(locale,{nl:"Duur",en:"Duration",de:"Dauer",fr:"Durée"}),value:Math.round((Date.parse(item.ends_at_utc)-Date.parse(item.starts_at_utc))/60000)+" min",hint:translate(locale,{nl:"Geplande afspraak",en:"Scheduled appointment",de:"Geplanter Termin",fr:"Rendez-vous prévu"}),icon:"calendar"},
    {label:translate(locale,{nl:"Deelnemers",en:"Participants",de:"Teilnehmer",fr:"Participants"}),value:item.participants.length,hint:translate(locale,{nl:"Gekoppeld aan deze afspraak",en:"Linked to this appointment",de:"Mit diesem Termin verknüpft",fr:"Liés à ce rendez-vous"}),icon:"records"},
    {label:translate(locale,{nl:"Middelen",en:"Resources",de:"Ressourcen",fr:"Ressources"}),value:item.resources.length,hint:translate(locale,{nl:"Gereserveerde middelen",en:"Reserved resources",de:"Reservierte Ressourcen",fr:"Ressources réservées"}),icon:"yachts"},
    {label:translate(locale,{nl:"Versie",en:"Version",de:"Version",fr:"Version"}),value:item.version,hint:translate(locale,{nl:"Huidige afspraakversie",en:"Current appointment version",de:"Aktuelle Terminversion",fr:"Version actuelle du rendez-vous"}),icon:"complete"},
  ]}/>}<div className="ns-detail-layout"><section className={edit?"ns-card ns-form-card":"ns-card"}><ApiState error={state.error} retry={state.reload}>{item&&<AppointmentDetails key={item.version} item={item} locale={locale} reload={state.reload} pageMode edit={edit}/>}</ApiState></section>{item&&<aside className="ns-detail-aside"><InsightCard title={translate(locale,{nl:"Op de kalender",en:"On the calendar",de:"Im Kalender",fr:"Au calendrier"})}><RecordCalendar date={item.starts_at_utc} locale={locale}/></InsightCard><InsightCard title={translate(locale,{nl:"Afspraakoverzicht",en:"Appointment overview",de:"Terminübersicht",fr:"Aperçu du rendez-vous"})}><dl className="ns-summary-list"><div><dt>{translate(locale,{nl:"Tijdzone",en:"Timezone",de:"Zeitzone",fr:"Fuseau horaire"})}</dt><dd>{item.timezone}</dd></div><div><dt>{translate(locale,{nl:"Toewijzing",en:"Assignment",de:"Zuweisung",fr:"Attribution"})}</dt><dd>{item.needs_assignment?(translate(locale,{nl:"Nog nodig",en:"Required",de:"Noch erforderlich",fr:"Requis"})):(translate(locale,{nl:"Gereed",en:"Ready",de:"Bereit",fr:"Prêt"}))}</dd></div></dl></InsightCard></aside>}</div></>;
}
