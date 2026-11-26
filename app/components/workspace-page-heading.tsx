"use client";

import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {adminLabel,adminViews,type AdminViewKey} from "../admin-preview-data";
import {useEffect,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {adminGroups,adminAncestors,adminSection,findAdminItem,adminHref,isModuleRoute} from "../navigation";

export function PageActions({children}:{children:ReactNode}) {
  const [target,setTarget]=useState<HTMLElement|null>(null);
  useEffect(()=>{setTarget(document.getElementById("ns-page-actions"));},[]);
  return target?createPortal(children,target):<div className="workspace-actions">{children}</div>;
}

type Locale="nl"|"en";
type Crumb={label:string;href?:string};
function Breadcrumbs({items}:{items:Crumb[]}) {
  return <nav className="ns-crumbs" aria-label="Breadcrumb">{items.map((item,index)=><span className="ns-crumb" key={index}>{index>0&&<span aria-hidden="true">/</span>}{item.href?<Link href={item.href}>{item.label}</Link>:<span aria-current="page">{item.label}</span>}</span>)}</nav>;
}

export function LegacyPageBreadcrumbs({locale}:{locale:Locale}) {
  const pathname=usePathname(),base=`/${locale}/dashboard`;
  const section=pathname.startsWith(base+"/")?pathname.slice(base.length+1):pathname;
  if(section.startsWith("admin/")&&isModuleRoute(section.split("/")))return null;
  if(!section.startsWith("admin/")&&!section.startsWith("/admin/")&&!["account","office","documents","invoices"].includes(section))return null;
  const key=section.replace(/^\//,"") as AdminViewKey;
  const label=section==="/admin/content"?(locale==="nl"?"Inhoud":"Content"):section==="/admin/media"?"Media Studio":Object.hasOwn(adminViews,key)?adminLabel(key,locale):section.split("/").at(-1)??"";
  const items:Crumb[]=[{label:locale==="nl"?"Overzicht":"Overview",href:base}];
  if(section!=="account")items.push({label:locale==="nl"?"Beheercentrum":"Administration",href:base+"/admin"});
  items.push({label});
  return <Breadcrumbs items={items}/>;
}

export function ModulePageHeading({sections,locale,capabilities=[]}:{sections:string[];locale:Locale;capabilities?:string[]}) {
  const query=useSearchParams(),nl=locale==="nl",base=`/${locale}/dashboard`;
  const t=(en:string,nlText:string)=>nl?nlText:en;
  const [module,resource,id,action]=sections;
  const names:Record<string,string>={yachts:t("Yachts","Jachten"),sales:t("Sales","Verkoop"),planning:"Planning",messages:t("Messages","Berichten"),admin:t("Administration","Beheercentrum"),account:t("Security","Beveiliging")};
  const kickers:Record<string,string>={yachts:t("Yacht management","Jachtbeheer"),sales:t("Sales","Verkoop"),planning:t("Appointments & tasks","Agenda & taken"),messages:"Unified inbox",admin:t("Platform settings","Platforminstellingen"),account:t("My account","Mijn account")};
  let title=names[module],description="";
  const items:Crumb[]=[{label:t("Overview","Overzicht"),href:base},{label:title,href:sections.length>1?base+"/"+module:undefined}];
  if(module==="yachts") {
    description=t("Your yacht dossiers, specifications and publications.","Je jachtdossiers, specificaties en publicaties.");
    if(resource==="new")title=t("New yacht","Nieuw jacht");
    else if(resource==="harbors")title=t("Harbors","Jachthavens");
    else if(resource){
      items.push({label:t("Yacht dossier","Jachtdossier"),href:id?base+"/yachts/"+resource:undefined});
      title=id==="edit"?t("Edit yacht","Jacht bewerken"):id==="media"?t("Yacht photos","Jachtfoto’s"):id==="feeds"?t("Publication feeds","Publicatiefeeds"):t("Yacht dossier","Jachtdossier");
      if(id)items.push({label:title});
    }
    if(["new","harbors"].includes(resource))items.push({label:title});
  } else if(module==="sales") {
    description=t("From the first offer to completed handover.","Van eerste bod tot complete overdracht.");
    if(resource){
      const dossiers=resource==="dossiers",label=dossiers?t("Sales dossiers","Verkoopdossiers"):t("Offers","Biedingen");
      const scope=!dossiers&&query.get("case")?"?case="+encodeURIComponent(query.get("case")!):"";
      items.push({label,href:id?base+"/sales/"+resource+scope:undefined});title=label;
      if(id){title=id==="new"?t("New offer","Nieuw bod"):dossiers?t("Sales dossier","Verkoopdossier"):action==="edit"?t("Manage offer","Bod beheren"):t("Offer details","Bod bekijken");
        if(action)items.push({label:t("Offer","Bod"),href:base+"/sales/bids/"+id+scope});items.push({label:title});}
    }
  } else if(module==="planning") {
    description=t("Appointments and tasks in one place.","Afspraken en taken in één overzicht.");
    if(resource){const tasks=resource==="tasks",label=tasks?t("Tasks","Taken"):t("Appointments","Afspraken");const list=tasks?base+"/planning/tasks"+(query.get("location")?"?location="+encodeURIComponent(query.get("location")!):""):base+"/planning";items.push({label,href:id?list:undefined});title=label;
      if(id){title=tasks?id==="new"?t("New task","Nieuwe taak"):action==="edit"?t("Edit task","Taak bewerken"):t("Task details","Taakdetails"):id==="new"?t("New appointment","Nieuwe afspraak"):action==="edit"?t("Edit appointment","Afspraak bewerken"):t("Appointment details","Afspraakdetails");items.push({label:title});}}
  } else if(module==="admin") {
    description=t("All management tools in one place.","Alle beheertools op één logische plek.");
    const selected=sections.slice(1).join("/");
    const item=findAdminItem(selected,capabilities);
    if(item){
      const visible=adminGroups.flatMap(group=>group.items).filter(candidate=>candidate.capability.split("|").some(key=>capabilities.includes(key)));
      const ancestors=adminAncestors(item,visible);
      const params=new URLSearchParams(query);params.delete("section");params.delete("saved");
      const scope=params.size?"?"+params:"";
      const suffix=selected.slice(adminSection(item.path).length).split("/").filter(Boolean);
      for(const ancestor of ancestors)items.push({label:nl?ancestor.nl:ancestor.en,href:adminHref(ancestor.path,locale,scope)});
      title=nl?item.nl:item.en;
      items.push({label:title,href:suffix.length?adminHref(item.path,locale,scope):undefined});
      if(suffix.length){
        const creating=suffix.at(-1)==="new",editing=suffix.at(-1)==="edit";
        if(editing){
          const record=selected.split("/").slice(0,-1).join("/");
          items.push({label:t("Details","Details"),href:adminHref("admin/"+record,locale,scope)});
        }
        title=creating?t("Create","Aanmaken"):editing?t("Edit","Bewerken"):t("Details","Details");
        items.push({label:title});
      }
    }
  }
  else if(module==="messages")description=t("All conversations and enquiries in one inbox.","Alle gesprekken en aanvragen in één inbox.");
  return <><Breadcrumbs items={items}/><header className="ns-page-head"><div><p className="ns-kicker">{kickers[module]}</p><h1>{title}</h1>{description&&<p className="ns-muted">{description}</p>}</div><div id="ns-page-actions" className="ns-head-actions"/></header></>;
}
