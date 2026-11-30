"use client";

import { Anchor, CalendarDays, CheckCheck, CircleDollarSign, ClipboardList, Layers, MessageSquare, Ruler } from "lucide-react";
import type { ReactNode } from "react";
import { translate, weekdayLabels, type Locale } from "../i18n";

const icons={yachts:Anchor,calendar:CalendarDays,complete:CheckCheck,money:CircleDollarSign,tasks:ClipboardList,records:Layers,messages:MessageSquare,length:Ruler};
export type CountCard={label:string;value:ReactNode;hint?:string;icon:keyof typeof icons};
export function CountCards({items}:{items:CountCard[]}) {
  return <div className="ns-count-cards">{items.map(item=>{const Icon=icons[item.icon];return <section className="ns-card ns-count-card" key={item.label}><div><span>{item.label}</span><i><Icon size={20} strokeWidth={1.7}/></i></div><strong>{item.value??"—"}</strong>{item.hint&&<small>{item.hint}</small>}</section>;})}</div>;
}

export function InsightCard({title,description,children}:{title:string;description?:string;children:ReactNode}) {
  return <section className="ns-card ns-insight-card"><header><h2>{title}</h2>{description&&<p>{description}</p>}</header>{children}</section>;
}

/** Values and labels come from the displayed API selection, never demo trends. */
export function ValueChart({items,label,format=(n:number)=>String(n)}:{items:{label:string;value:number}[];label:string;format?:(value:number)=>string}) {
  const max=Math.max(4,Math.ceil(Math.max(0,...items.map(item=>item.value))/4)*4);
  return <figure className="ns-value-chart"><svg viewBox="0 0 640 230" role="img" aria-label={label}>
    {[0,1,2,3,4].map(i=><g key={i}><line x1="48" x2="626" y1={24+i*42} y2={24+i*42}/><text x="38" y={28+i*42} textAnchor="end">{format(max*(4-i)/4)}</text></g>)}
    {items.map((item,i)=>{const column=570/Math.max(items.length,1),width=Math.min(48,column*.55),x=54+column*(i+.5),height=item.value/max*168;return <g key={i}><rect x={x-width/2} y={192-height} width={width} height={height} rx="5"><title>{item.label}: {format(item.value)}</title></rect><text x={x} y="218" textAnchor="middle">{item.label}</text></g>;})}
  </svg><figcaption>{label}</figcaption></figure>;
}

export function CompletionRing({value,label,description}:{value:number;label:string;description?:string}) {
  const percent=Math.max(0,Math.min(100,value));
  return <div className="ns-completion"><div className="ns-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="51"/><circle cx="60" cy="60" r="51" pathLength="100" strokeDasharray={`${percent} 100`}/></svg><strong>{Math.round(percent)}<small>%</small></strong></div><h3>{label}</h3>{description&&<p>{description}</p>}<progress max={100} value={percent} aria-label={label}/></div>;
}

export function Breakdown({items,label}:{items:{label:string;value:number}[];label:string}) {
  const total=items.reduce((sum,item)=>sum+item.value,0);
  return <div className="ns-breakdown" aria-label={label}>{items.map(item=><div key={item.label}><div><span>{item.label}</span><strong>{item.value}</strong></div><progress max={Math.max(1,total)} value={item.value} aria-label={item.label}/></div>)}</div>;
}

export function TaskInsights({items,locale}:{items:{status:string;priority:string;due_at_utc:string|null}[];locale:Locale}) {
  const nl=locale==="nl";
  const statuses=[["todo",translate(locale,{nl:"Te doen",en:"To do",de:"Offen"})],["in_progress",translate(locale,{nl:"Bezig",en:"In progress",de:"In Bearbeitung"})],["blocked",translate(locale,{nl:"Geblokkeerd",en:"Blocked",de:"Blockiert"})],["done",translate(locale,{nl:"Afgerond",en:"Completed",de:"Erledigt"})]].map(([status,label])=>({label,value:items.filter(item=>item.status===status).length}));
  return <><CountCards items={[
    {label:translate(locale,{nl:"Geladen taken",en:"Loaded tasks",de:"Geladene Aufgaben"}),value:items.length,hint:translate(locale,{nl:"Binnen deze selectie (max. 500)",en:"In this selection (up to 500)",de:"In dieser Auswahl (max. 500)"}),icon:"tasks"},
    {label:translate(locale,{nl:"In uitvoering",en:"In progress",de:"In Bearbeitung"}),value:statuses[1].value,hint:translate(locale,{nl:"Actieve werkzaamheden",en:"Active work",de:"Laufende Arbeiten"}),icon:"records"},
    {label:translate(locale,{nl:"Hoge prioriteit",en:"High priority",de:"Hohe Priorität"}),value:items.filter(item=>["high","urgent"].includes(item.priority)).length,hint:translate(locale,{nl:"Hoog en urgent",en:"High and urgent",de:"Hoch und dringend"}),icon:"calendar"},
    {label:translate(locale,{nl:"Afgerond",en:"Completed",de:"Erledigt"}),value:statuses[3].value,hint:translate(locale,{nl:"Taken met status afgerond",en:"Tasks marked as completed",de:"Als erledigt markierte Aufgaben"}),icon:"complete"},
  ]}/><div className="ns-two-col ns-task-insights"><InsightCard title={translate(locale,{nl:"Taakverdeling",en:"Task distribution",de:"Aufgabenverteilung"})} description={translate(locale,{nl:"Status van de geladen taken",en:"Status of the loaded tasks",de:"Status der geladenen Aufgaben"})}><ValueChart items={statuses} label={translate(locale,{nl:"Aantal taken per status",en:"Number of tasks by status",de:"Anzahl der Aufgaben nach Status"})}/></InsightCard><InsightCard title={translate(locale,{nl:"Voortgang",en:"Progress",de:"Fortschritt"})}><CompletionRing value={items.length?statuses[3].value/items.length*100:0} label={translate(locale,{nl:"Taken afgerond",en:"Tasks completed",de:"Erledigte Aufgaben"})} description={items.length?`${statuses[3].value} / ${items.length}`:translate(locale,{nl:"Nog geen taken in deze selectie.",en:"No tasks in this selection yet.",de:"Noch keine Aufgaben in dieser Auswahl."})}/></InsightCard></div></>;
}

export function RecordCalendar({date,locale}:{date:string;locale:Locale}) {
  const local=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Amsterdam"}).format(new Date(date));
  const [year,month,day]=local.split("-").map(Number),first=new Date(Date.UTC(year,month-1,1));
  const offset=(first.getUTCDay()+6)%7,days=new Date(Date.UTC(year,month,0)).getUTCDate();
  return <div className="ns-record-calendar"><strong>{new Intl.DateTimeFormat(locale,{month:"long",year:"numeric",timeZone:"UTC"}).format(first)}</strong><div>{weekdayLabels(locale,2).map(label=><b key={label}>{label}</b>)}{Array.from({length:offset},(_,index)=><span key={"blank"+index}/>)}{Array.from({length:days},(_,index)=><span key={index} data-selected={index+1===day} aria-label={index+1===day?local:undefined}>{index+1}</span>)}</div><p>{new Intl.DateTimeFormat(locale,{weekday:"long",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"}).format(new Date(date))}<br/>Europe/Amsterdam</p></div>;
}
