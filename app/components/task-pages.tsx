"use client";

import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSectionRouter as useRouter } from "./parent-section";
import { useRef, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { useUnsavedChanges } from "./unsaved-changes";
import { Denied } from "./module-pages";
import { refreshDashboard } from "./dashboard-refresh";
import { TaskInsights, InsightCard, CompletionRing } from "./workspace-insights";
import { PageActions } from "./workspace-page-heading";
import { ArrowLeft, Plus, Pencil, CalendarDays } from "lucide-react";
import type { Locale } from "../i18n";

type Task={id:string;location_id:string;type:string;status:string;priority:string;assignee_id:number|null;due_at_utc:string|null;note:string|null;version:number};

export function FieldErrors({failure}: {failure:unknown}) {
  if (!failure) return null;
  const fields=failure instanceof ApiError && failure.details && typeof failure.details==="object"?failure.details:null;
  const message=failure instanceof ApiError?errorMessage(failure):failure instanceof Error?failure.message:typeof failure==="string"?failure:errorMessage(failure);
  return <div role="alert" className="ns-error"><p>{message}</p>{fields&&Object.entries(fields).map(([key,errors])=><p key={key} data-field-error={key}><strong>{key}</strong>: {Array.isArray(errors)?errors.map(String).join(" "):String(errors)}</p>)}</div>;
}
export function TaskPages({parts,locale}: {parts:string[];locale:Locale}) {
  const {account}=useSession();
  const nl=locale==="nl";
  const params=useSearchParams();
  const [location,setLocation]=useState(account.active_context.scope_type==="location"?account.active_context.scope_id??"":params.get("location")??"");
  const [status,setStatus]=useState("");
  const [search,setSearch]=useState("");
  const [sort,setSort]=useState("due");
  const locations=useApi<{id:string;name:string}[]>(account.capabilities.includes("locations.view")?"/locations":null);
  const query=new URLSearchParams();if(location)query.set("location_id",location);if(status&&!parts.length)query.set("status",status);
  const state=useApi<Task[]>(parts[0]==="new"?null:"/operational-tasks?"+query);
  const base=`/${locale}/dashboard/planning/tasks`;
  const scope=location?"?location="+encodeURIComponent(location):"";
  const canManage=account.capabilities.includes("operational_tasks.manage");
  if(parts[0]==="new")return canManage?<TaskForm locale={locale} location={location} locations={locations.result?.data}/>:<Denied locale={locale}/>;
  if(parts[0]) {
    const task=state.result?.data.find(item=>item.id===parts[0]);
    return <ApiState error={state.error} retry={state.reload}>{state.result&&(task?parts[1]==="edit"?<TaskForm locale={locale} item={task} location={task.location_id} locations={locations.result?.data}/>:<div className="ns-detail-layout"><section className="ns-card"><h2>{task.type.replaceAll("_"," ")}</h2><dl className="ns-detail">{Object.entries({status:task.status,priority:task.priority,assignee:task.assignee_id,due:task.due_at_utc,note:task.note}).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value??"—"}</dd></div>)}</dl><PageActions><Link className="ns-button" href={base+scope}><ArrowLeft size={17}/>{nl?"Alle taken":"All tasks"}</Link><Link className="ns-button ns-primary" href={base+"/"+task.id+"/edit"+scope}><Pencil size={17}/>{nl?"Bewerken":"Edit"}</Link></PageActions></section><aside className="ns-detail-aside"><InsightCard title={nl?"Taakvoortgang":"Task progress"}><CompletionRing value={task.status==="done"?100:0} label={task.status==="done"?(nl?"Afgerond":"Completed"):(nl?"Nog niet afgerond":"Not completed")} description={nl?"Een taak telt mee zodra deze is afgerond.":"A task counts as complete when marked done."}/></InsightCard><InsightCard title={nl?"Deadline":"Due date"}><div className="ns-due-date"><CalendarDays size={30}/><strong>{task.due_at_utc?new Date(task.due_at_utc).toLocaleDateString(locale,{day:"numeric",month:"long",year:"numeric",timeZone:"Europe/Amsterdam"}):nl?"Geen deadline":"No due date"}</strong></div><p className="ns-muted">{task.due_at_utc?new Date(task.due_at_utc).toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"})+" · Europe/Amsterdam":"—"}</p></InsightCard></aside></div>:<section className="ns-card"><p role="alert">{nl?"Taak niet gevonden binnen de toegankelijke taken. Selecteer indien nodig de juiste locatie.":"Task not found among accessible tasks. Select the relevant location if needed."}</p><Link href={base}>{nl?"Naar taken":"Go to tasks"}</Link></section>)}</ApiState>;
  }
  const rows=state.result?.data.filter(task=>[task.type,task.note,task.id].join(" ").toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==="type"?a.type.localeCompare(b.type):(a.due_at_utc??"z").localeCompare(b.due_at_utc??"z"));
  return <>{state.result&&<TaskInsights items={state.result.data} locale={locale}/>}<section className="ns-card"><FilterPanel><div className="workspace-actions" style={{marginBottom:22}}><label>{nl?"Zoek taken":"Search tasks"}<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">{nl?"Alle statussen":"All statuses"}</option>{["todo","in_progress","blocked","done"].map(value=><option key={value}>{value}</option>)}</select></label>{locations.result&&<label>{nl?"Locatie":"Location"}<select value={location} onChange={e=>setLocation(e.target.value)}><option value="">{nl?"Mijn taken":"My tasks"}</option>{locations.result.data.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}<label>{nl?"Sorteren":"Sort"}<select value={sort} onChange={e=>setSort(e.target.value)}><option value="due">{nl?"Deadline":"Due date"}</option><option value="type">Type</option></select></label>{canManage&&<PageActions><Link className="ns-button ns-primary" href={base+"/new"+scope}><Plus size={17}/>{nl?"Nieuwe taak":"New task"}</Link></PageActions>}</div></FilterPanel><ApiState error={state.error} retry={state.reload}>{rows&&<><p className="ns-muted">{nl?"Opgehaalde taken, maximaal 500. Zoeken en sorteren binnen deze selectie.":"Loaded tasks, up to 500. Search and sort apply to this selection."}</p><div className="ns-table"><table><thead><tr><th>{nl?"Taak":"Task"}</th><th>Status</th><th>{nl?"Prioriteit":"Priority"}</th><th>{nl?"Deadline":"Due date"}</th></tr></thead><tbody>{rows.map(task=><tr key={task.id}><td><Link href={base+"/"+task.id+scope}>{task.type.replaceAll("_"," ")}</Link><p className="ns-muted">{task.note}</p></td><td>{task.status}</td><td>{task.priority}</td><td>{task.due_at_utc?new Date(task.due_at_utc).toLocaleString(locale):"—"}</td></tr>)}</tbody></table></div>{!rows.length&&<p>{nl?"Geen taken gevonden.":"No tasks found."}</p>}</>}</ApiState></section></>;
}
function TaskForm({item,locale,location,locations}: {item?:Task;locale:Locale;location:string;locations?:{id:string;name:string}[]}) {
  const {account}=useSession();const router=useRouter();const nl=locale==="nl";
  const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[failure,setFailure]=useState<unknown>();
  const attempt=useRef<{signature:string;key:string}|null>(null);
  useUnsavedChanges(dirty,nl);
  const manager=account.capabilities.includes("operational_tasks.manage");
  if(!manager&&(!item||String(item.assignee_id)!==String(account.id)))return <Denied locale={locale}/>;
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(busy)return;
    const form=new FormData(event.currentTarget);const text=(key:string)=>String(form.get(key)??"");
    const body={note:text("note")||null,...(!item?{location_id:text("location_id"),type:text("type")}:{}),...(item?{status:text("status")}:{}),...(manager?{priority:text("priority"),assignee_id:text("assignee_id")?Number(text("assignee_id")):null,...(text("due_at")?{due_at:text("due_at"),timezone:"Europe/Amsterdam"}:{})}:{})};
    const signature=JSON.stringify([body,item?.version]);if(attempt.current?.signature!==signature)attempt.current={signature,key:crypto.randomUUID()};
    setBusy(true);setFailure(undefined);
    try {const {data}=await api<Task>("/operational-tasks"+(item?"/"+item.id:""),{method:item?"PATCH":"POST",body,version:item?.version,idempotencyKey:attempt.current.key});setDirty(false);refreshDashboard();router.push(`/${locale}/dashboard/planning/tasks/${data.id}?location=${encodeURIComponent(data.location_id)}&saved=1`);}
    catch(error){setFailure(error);if(error instanceof ApiError&&error.status<500)attempt.current=null;setBusy(false);}
  }
  return <section className="ns-card ns-form-card"><PageActions><Link className="ns-button" href={`/${locale}/dashboard/planning/tasks`}><ArrowLeft size={17}/>{nl?"Terug naar taken":"Back to tasks"}</Link></PageActions><h2>{nl?"Taakgegevens":"Task details"}</h2><p className="ns-muted">{nl?"Leg de werkzaamheden, prioriteit en deadline vast.":"Set the work, priority and due date."}</p><form onSubmit={submit} onChange={()=>setDirty(true)}><fieldset disabled={busy} style={{border:0,padding:0}}><div className="ns-form-grid">{!item&&<><label>{nl?"Locatie":"Location"}{locations?<select name="location_id" defaultValue={location} required><option value="">—</option>{locations.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select>:<input name="location_id" defaultValue={location} required/>}</label><label>Type<input name="type" required pattern="[a-z][a-z0-9_]*" maxLength={32}/></label></>}{item&&<label>Status<select name="status" defaultValue={item.status}>{["todo","in_progress","blocked","done"].map(value=><option key={value}>{value}</option>)}</select></label>}{manager&&<><label>{nl?"Prioriteit":"Priority"}<select name="priority" defaultValue={item?.priority??"normal"}>{["low","normal","high","urgent"].map(value=><option key={value}>{value}</option>)}</select></label><label>{nl?"Medewerker-ID":"Assignee ID"}<input name="assignee_id" type="number" min={1} defaultValue={item?.assignee_id??""}/></label><label>{nl?"Deadline (Amsterdam)":"Due date (Amsterdam)"}<input name="due_at" type="datetime-local"/></label></>}<label>{nl?"Notitie":"Note"}<textarea name="note" maxLength={2000} defaultValue={item?.note??""}/></label></div><FieldErrors failure={failure}/><div className="ns-form-actions"><Link className="ns-button" href={`/${locale}/dashboard/planning/tasks`}>{nl?"Annuleren":"Cancel"}</Link><button type="submit" disabled={busy}>{busy?(nl?"Opslaan…":"Saving…"):(nl?"Opslaan":"Save")}</button></div></fieldset></form></section>;
}
