"use client";

import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {adminLabel,adminViews,type AdminViewKey} from "../admin-preview-data";
import {useEffect,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {adminGroups,adminAncestors,adminSection,findAdminItem,adminHref,isModuleRoute,navLabel} from "../navigation";
import { translator, type Locale } from "../i18n";

export function PageActions({children}:{children:ReactNode}) {
  const [target,setTarget]=useState<HTMLElement|null>(null);
  useEffect(()=>{setTarget(document.getElementById("ns-page-actions"));},[]);
  return target?createPortal(children,target):<div className="workspace-actions">{children}</div>;
}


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
  const t=translator(locale);
  const label=section==="/admin/content"?t({nl:"Inhoud",en:"Content",de:"Inhalte",fr:"Contenu"}):section==="/admin/media"?t({nl:"Media Studio",en:"Media Studio",de:"Medienstudio",fr:"Studio média"}):Object.hasOwn(adminViews,key)?adminLabel(key,locale):section.split("/").at(-1)??"";
  const items:Crumb[]=[{label:t({nl:"Overzicht",en:"Overview",de:"Übersicht",fr:"Aperçu"}),href:base}];
  // Personal pages (own account, invoices, documents) belong to the customer, not to the administration centre.
  if(!["account","invoices","documents"].includes(section))items.push({label:t({nl:"Beheercentrum",en:"Administration",de:"Verwaltungszentrum",fr:"Centre d’administration"}),href:base+"/admin"});
  items.push({label});
  return <Breadcrumbs items={items}/>;
}

export function ModulePageHeading({sections,locale,capabilities=[]}:{sections:string[];locale:Locale;capabilities?:string[]}) {
  const query=useSearchParams(),base=`/${locale}/dashboard`;
  const tr=translator(locale);
  // English first, then Dutch, then German (kept positional to stay compact).
  const t=(en:string,nl:string,de:string,fr?:string)=>tr({nl,en,de,...(fr?{fr}:{})});
  const [module,resource,id,action]=sections;
  const names:Record<string,string>={yachts:t("Yachts","Jachten","Yachten"),sales:t("Sales","Verkoop","Verkauf"),planning:t("Planning","Planning","Planung"),messages:t("Messages","Berichten","Nachrichten"),admin:t("Administration","Beheercentrum","Verwaltungszentrum"),account:t("Security","Beveiliging","Sicherheit")};
  const kickers:Record<string,string>={yachts:t("Yacht management","Jachtbeheer","Yachtverwaltung"),sales:t("Sales","Verkoop","Verkauf"),planning:t("Appointments & tasks","Agenda & taken","Termine & Aufgaben"),messages:t("Unified inbox","Centrale inbox","Zentraler Posteingang"),admin:t("Platform settings","Platforminstellingen","Plattformeinstellungen"),account:t("My account","Mijn account","Mein Konto")};
  let title=names[module],description="";
  const items:Crumb[]=[{label:t("Overview","Overzicht","Übersicht"),href:base},{label:title,href:sections.length>1?base+"/"+module:undefined}];
  if(module==="yachts") {
    description=t("Your yacht dossiers, specifications and publications.","Je jachtdossiers, specificaties en publicaties.","Ihre Yachtdossiers, Spezifikationen und Veröffentlichungen.");
    if(resource==="new")title=capabilities.includes("yachts.create")?t("New yacht","Nieuw jacht","Neue Yacht","Nouveau yacht"):names.yachts; // no create title for roles that cannot create
    else if(resource==="harbors")title=t("Harbors","Jachthavens","Yachthäfen");
    else if(resource){
      items.push({label:t("Yacht dossier","Jachtdossier","Yachtdossier"),href:id?base+"/yachts/"+resource:undefined});
      title=id==="edit"?t("Edit yacht","Jacht bewerken","Yacht bearbeiten"):id==="media"?t("Yacht photos","Jachtfoto’s","Yachtfotos"):id==="feeds"?t("Publication feeds","Publicatiefeeds","Veröffentlichungsfeeds"):t("Yacht dossier","Jachtdossier","Yachtdossier");
      if(id)items.push({label:title});
    }
    if(["new","harbors"].includes(resource))items.push({label:title});
  } else if(module==="sales") {
    description=t("From the first offer to completed handover.","Van eerste bod tot complete overdracht.","Vom ersten Angebot bis zur vollständigen Übergabe.");
    if(resource){
      const dossiers=resource==="dossiers",label=dossiers?t("Sales dossiers","Verkoopdossiers","Verkaufsdossiers"):t("Offers","Biedingen","Angebote");
      const scope=!dossiers&&query.get("case")?"?case="+encodeURIComponent(query.get("case")!):"";
      items.push({label,href:id?base+"/sales/"+resource+scope:undefined});title=label;
      if(id){title=id==="new"?t("New offer","Nieuw bod","Neues Angebot"):dossiers?t("Sales dossier","Verkoopdossier","Verkaufsdossier"):action==="edit"?t("Manage offer","Bod beheren","Angebot verwalten"):t("Offer details","Bod bekijken","Angebotsdetails");
        if(action)items.push({label:t("Offer","Bod","Angebot"),href:base+"/sales/bids/"+id+scope});items.push({label:title});}
    }
  } else if(module==="planning") {
    description=t("Appointments and tasks in one place.","Afspraken en taken in één overzicht.","Termine und Aufgaben an einem Ort.");
    if(resource){const tasks=resource==="tasks",label=tasks?t("Tasks","Taken","Aufgaben"):t("Appointments","Afspraken","Termine");const list=tasks?base+"/planning/tasks"+(query.get("location")?"?location="+encodeURIComponent(query.get("location")!):""):base+"/planning";items.push({label,href:id?list:undefined});title=label;
      if(id){title=tasks?id==="new"?t("New task","Nieuwe taak","Neue Aufgabe"):action==="edit"?t("Edit task","Taak bewerken","Aufgabe bearbeiten"):t("Task details","Taakdetails","Aufgabendetails"):id==="new"?t("New appointment","Nieuwe afspraak","Neuer Termin"):action==="edit"?t("Edit appointment","Afspraak bewerken","Termin bearbeiten"):t("Appointment details","Afspraakdetails","Termindetails");items.push({label:title});}}
  } else if(module==="admin") {
    description=t("All management tools in one place.","Alle beheertools op één logische plek.","Alle Verwaltungswerkzeuge an einem Ort.");
    const selected=sections.slice(1).join("/");
    const item=findAdminItem(selected,capabilities);
    if(item){
      const visible=adminGroups.flatMap(group=>group.items).filter(candidate=>candidate.capability.split("|").some(key=>capabilities.includes(key)));
      const ancestors=adminAncestors(item,visible);
      const params=new URLSearchParams(query);params.delete("section");params.delete("saved");
      const scope=params.size?"?"+params:"";
      const suffix=selected.slice(adminSection(item.path).length).split("/").filter(Boolean);
      for(const ancestor of ancestors)items.push({label:navLabel(ancestor,locale),href:adminHref(ancestor.path,locale,scope)});
      title=navLabel(item,locale);
      items.push({label:title,href:suffix.length?adminHref(item.path,locale,scope):undefined});
      if(suffix.length){
        const creating=suffix.at(-1)==="new",editing=suffix.at(-1)==="edit";
        if(editing){
          const record=selected.split("/").slice(0,-1).join("/");
          items.push({label:t("Details","Details","Details","Détails"),href:adminHref("admin/"+record,locale,scope)});
        }
        title=creating?t("Create","Aanmaken","Erstellen","Créer"):editing?t("Edit","Bewerken","Bearbeiten","Modifier"):t("Details","Details","Details","Détails");
        items.push({label:title});
      }
    }
  }
  else if(module==="messages")description=t("All conversations and enquiries in one inbox.","Alle gesprekken en aanvragen in één inbox.","Alle Gespräche und Anfragen in einem Posteingang.");
  if(module==="admin")description=""; // the Administration Center tabs already explain the section (client V6 §1)
  // Top-level module pages: the header tab already says where you are, so no breadcrumb, kicker or tagline (client V5 §1/§2).
  // Messages: the inbox panel carries its own title; keep one heading only (client V5 §2).
  if(module==="messages"&&sections.length===1)return <h1 style={{position:"absolute",width:1,height:1,overflow:"hidden",clip:"rect(0 0 0 0)",whiteSpace:"nowrap",margin:0}}>{title}</h1>;
  if(sections.length===1)return <header className="ns-page-head ns-page-head-compact"><div><h1>{title}</h1></div><div id="ns-page-actions" className="ns-head-actions"/></header>;
  return <><Breadcrumbs items={items}/><header className="ns-page-head"><div><p className="ns-kicker">{kickers[module]}</p><h1>{title}</h1>{description&&<p className="ns-muted">{description}</p>}</div><div id="ns-page-actions" className="ns-head-actions"/></header></>;
}
