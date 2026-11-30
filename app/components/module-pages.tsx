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
import { YachtWorkspace, YachtCoreForm, Dossier } from "./yacht-workspace";
import { HarbourWorkspace } from "./remaining-admin-pages";
import { AdminInbox } from "./admin-inbox";
import { AdminSchedule } from "./admin-schedule";
import { BookingForm } from "./new-appointment";
import { AppointmentDetails } from "./appointment-dialog";
import { CaseOffers, DealWorkspace } from "./deal-workspace";
import { SalesBids } from "./sales-pages";
import { TaskPages } from "./task-pages";
import type { CalendarAppointment } from "../calendar";
import { ModulePageHeading, PageActions } from "./workspace-page-heading";
import { ArrowLeft, Pencil, Plus, Image, Anchor } from "lucide-react";
import { CountCards, InsightCard, RecordCalendar } from "./workspace-insights";
import {ParentSection,ParentRecordTabs,sectionParts} from "./parent-section";
import {ParentAdministration} from "./parent-administration";
import {YachtFeeds} from "./yacht-feeds";
import type { Locale } from "../i18n";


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


    {!allowed?<Denied locale={locale}/>:module==="admin"?<ParentAdministration parts={sections} locale={locale} overview={<AdminCentre locale={locale}/>}/>:module==="account"?<SecuritySettingsLink locale={locale}/>:module==="messages"?<AdminInbox locale={locale}/>:module==="yachts"?<YachtPages parts={sections.slice(1)} locale={locale}/>:module==="planning"?resource==="tasks"?<TaskPages parts={sections.slice(2)} locale={locale}/>:resource==="appointments"?<AppointmentPage id={id} edit={action==="edit"} locale={locale}/>:<AdminSchedule locale={locale}/>:module==="sales"?resource==="dossiers"?id?<DossierPage id={id} locale={locale}/>:<DealWorkspace locale={locale}/>:<SalesBids parts={sections.slice(2)} locale={locale}/>:null}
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
  return <><FilterPanel><label style={{maxWidth:380,marginBottom:22}}>{nl?"Zoek een beheeronderdeel":"Search administration"}<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label></FilterPanel><div className="ns-groups">{groups.filter(g=>g.items.length).map(group=><section className="ns-card ns-group" key={group.en}><h2>{nl?group.nl:group.en}</h2>{pages(adminTree(group.items))}</section>)}</div>{!groups.some(g=>g.items.length)&&<p>{nl?"Geen toegankelijke onderdelen gevonden.":"No accessible tools found."}</p>}</>;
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
  if (!id) return <><PageActions><Link className="ns-button" href={base+"/harbors"}><Anchor size={17}/>{nl?"Jachthavens":"Harbors"}</Link>{account.capabilities.includes("yachts.create")&&<Link className="ns-button ns-primary" href={base+"/new"}><Plus size={17}/>{nl?"Nieuw jacht":"New yacht"}</Link>}</PageActions><YachtWorkspace locale={locale} initialListing={listing&&/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(listing)?listing:undefined}/></>;
  if (id==="harbors") return <HarbourWorkspace locale={locale}/>;
  if (id==="new") return account.capabilities.includes("yachts.create")?<section className="ns-card ns-form-card"><YachtCoreForm locale={locale} onSaved={item=>router.push(base+"/"+item.id+"/edit?saved=1")}/></section>:<Denied locale={locale}/>;
  if (action==="feeds") return <><PageActions><Link className="ns-button" href={base+"/"+id}>{nl?"Terug naar dossier":"Back to dossier"}</Link></PageActions>{account.capabilities.includes("yachts.update")&&<Link className="ns-button ns-primary" href={base+"/"+id+"/feeds"+(parts[2]==="edit"?"":"/edit")+recordContext}>{parts[2]==="edit"?(nl?"Annuleren":"Cancel"):(nl?"Feeds bewerken":"Edit feeds")}</Link>}<YachtFeeds key={id+":"+parts[2]} yachtId={id} locale={locale} editing={parts[2]==="edit"}/></>;
  return <><PageActions><Link className="ns-button" href={base}><ArrowLeft size={17}/>{nl?"Alle jachten":"All yachts"}</Link>{action!=="edit"&&account.capabilities.includes("yachts.update")&&<Link className="ns-button ns-primary" href={base+"/"+id+"/edit"}><Pencil size={17}/>{nl?"Bewerken":"Edit"}</Link>}<Link className="ns-button" href={base+"/"+id+"/media"}><Image size={17}/>{nl?"Foto’s":"Photos"}</Link><Link className="ns-button" href={base+"/"+id+"/feeds"}>Feeds</Link></PageActions>
    <Dossier key={id+":"+action} id={id} locale={locale} editable={["edit","media"].includes(action)&&account.capabilities.includes("yachts.update")} reviewer={platformAdmin&&account.capabilities.includes("yachts.approve")} publisher={platformAdmin&&account.capabilities.includes("yachts.publish")} initialTab={action==="media"?"media":"core"} onUpdated={state.reload}/>
  </>;
}
function DossierPage({id,locale}: {id:string;locale:Locale}) {
  const {account}=useSession();
  const query="?case="+encodeURIComponent(id);
  return <><PageActions><Link className="ns-button" href={`/${locale}/dashboard/messages?case_id=${encodeURIComponent(id)}`}>{locale==="nl"?"Dossierberichten":"Case messages"}</Link><Link className="ns-button" href={`/${locale}/dashboard/sales/bids${query}`}>{locale==="nl"?"Biedingen":"Offers"}</Link>{account.capabilities.includes("contracts.view")&&<Link className="ns-button" href={`/${locale}/dashboard/admin/contracts${query}`}>Contract Studio</Link>}{account.capabilities.includes("invoices.view")&&<Link className="ns-button" href={`/${locale}/dashboard/admin/finance${query}`}>{locale==="nl"?"Financiën":"Finance"}</Link>}</PageActions><CaseOffers caseId={id} locale={locale} pageMode/></>;
}
function AppointmentPage({id,edit,locale}: {id:string;edit:boolean;locale:Locale}) {
  const {account}=useSession();
  const router=useRouter();
  const locations=useApi<{id:string;name:string}[]>(id==="new"&&account.capabilities.includes("locations.view")?"/locations?type=marina":null);
  const state=useApi<CalendarAppointment>(id!=="new"?"/appointments/"+encodeURIComponent(id):null);
  const base=`/${locale}/dashboard/planning/appointments`;
  if(id==="new") return account.capabilities.includes("appointments.schedule")?<section className="ns-card ns-form-card"><h2>{locale==="nl"?"Afspraakgegevens":"Appointment details"}</h2><p className="ns-muted">{locale==="nl"?"Kies een type, jachthaven en beschikbaar tijdstip.":"Choose a type, marina and available time."}</p><BookingForm locale={locale} location={account.active_context.scope_type==="location"?account.active_context.scope_id:undefined} locations={locations.result?.data} booked={saved=>router.push(base+"/"+saved)}/></section>:<Denied locale={locale}/>;
  const item=state.result?.data,nl=locale==="nl";
  return <><PageActions><Link className="ns-button" href={`/${locale}/dashboard/planning`}><ArrowLeft size={17}/>{nl?"Terug naar planning":"Back to planning"}</Link>{!edit&&account.capabilities.includes("appointments.schedule")&&<Link className="ns-button ns-primary" href={base+"/"+id+"/edit"}><Pencil size={17}/>{nl?"Bewerken":"Edit"}</Link>}</PageActions>{item&&<CountCards items={[
    {label:nl?"Duur":"Duration",value:Math.round((Date.parse(item.ends_at_utc)-Date.parse(item.starts_at_utc))/60000)+" min",hint:nl?"Geplande afspraak":"Scheduled appointment",icon:"calendar"},
    {label:nl?"Deelnemers":"Participants",value:item.participants.length,hint:nl?"Gekoppeld aan deze afspraak":"Linked to this appointment",icon:"records"},
    {label:nl?"Middelen":"Resources",value:item.resources.length,hint:nl?"Gereserveerde middelen":"Reserved resources",icon:"yachts"},
    {label:nl?"Versie":"Version",value:item.version,hint:nl?"Huidige afspraakversie":"Current appointment version",icon:"complete"},
  ]}/>}<div className="ns-detail-layout"><section className={edit?"ns-card ns-form-card":"ns-card"}><ApiState error={state.error} retry={state.reload}>{item&&<AppointmentDetails key={item.version} item={item} locale={locale} reload={state.reload} pageMode edit={edit}/>}</ApiState></section>{item&&<aside className="ns-detail-aside"><InsightCard title={nl?"Op de kalender":"On the calendar"}><RecordCalendar date={item.starts_at_utc} locale={locale}/></InsightCard><InsightCard title={nl?"Afspraakoverzicht":"Appointment overview"}><dl className="ns-summary-list"><div><dt>{nl?"Tijdzone":"Timezone"}</dt><dd>{item.timezone}</dd></div><div><dt>{nl?"Toewijzing":"Assignment"}</dt><dd>{item.needs_assignment?(nl?"Nog nodig":"Required"):(nl?"Gereed":"Ready")}</dd></div></dl></InsightCard></aside>}</div></>;
}
