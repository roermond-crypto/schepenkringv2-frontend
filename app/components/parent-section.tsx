"use client";

import Link from "next/link";
import {usePathname,useRouter,useSearchParams} from "next/navigation";
import {useEffect,useMemo,type ReactNode} from "react";
import {isModuleRoute} from "../navigation";
import { translate, type Locale } from "../i18n";

/** Preserve administration tabs and migrate old resource tabs to full page URLs. */
export function parentSectionHref(href:string,locale="nl"):string {
  if(!href.startsWith("/")||href.startsWith("//"))return href;
  const url=new URL(href,"http://section.local");
  const match=url.pathname.match(/^\/(nl|en|de|fr)\/dashboard\/(yachts|sales|planning|admin)(?:\/(.*))?$/);
  const legacy=url.pathname.match(/^\/admin\/(content|media|forms(?:\/reviews)?|contracts|finance|roles-permissions|workflows(?:\/reviews)?|email-templates)$/);
  const office=url.pathname.match(/^\/(nl|en|de|fr)\/dashboard\/office$/);
  if(!match&&!legacy&&!office)return href;
  const language=match?.[1]??office?.[1]??locale,module=match?.[2]??"admin",suffix=match?.[3]??legacy?.[1]??(office?"office":"");
  if(module!=="admin"){
    const section=url.searchParams.get("section");
    if(!suffix&&section&&isModuleRoute([module,...section.split("/")])){
      url.pathname=`/${language}/dashboard/${module}/${section}`;
    }
    url.searchParams.delete("section");
    return url.pathname+(url.searchParams.size?"?"+url.searchParams.toString():"")+url.hash;
  }
  if(isModuleRoute(["admin",...suffix.split("/")]) && suffix.includes("/")) {
    url.searchParams.delete("section");
    return url.pathname+(url.searchParams.size?"?"+url.searchParams.toString():"")+url.hash;
  }
  if(!suffix && url.searchParams.get("section")?.includes("/") && isModuleRoute(["admin",...url.searchParams.get("section")!.split("/")])) {
    url.pathname=`/${language}/dashboard/admin/${url.searchParams.get("section")}`;
    url.searchParams.delete("section");
    return url.pathname+(url.searchParams.size?"?"+url.searchParams.toString():"")+url.hash;
  }
  if(suffix)url.searchParams.set("section",suffix);
  url.pathname=`/${language}/dashboard/${module}`;
  return url.pathname+(url.searchParams.size?"?"+url.searchParams.toString():"")+url.hash;
}

export function sectionParts(parts:string[],query:URLSearchParams):string[]{
  const section=query.get("section");
  if(parts.length>1&&parts[0]!=="admin")return parts;
  if(!section)return parts[0]==="office"?["admin","office"]:parts;
  if(section.length>180||!/^[-a-zA-Z0-9/]+$/.test(section))return [parts[0]];
  return [parts[0],...section.split("/").filter(Boolean)];
}

export function useSectionRouter(){
  const router=useRouter(),pathname=usePathname(),locale=pathname.startsWith("/en/")?"en":"nl";
  return useMemo(()=>({...router,
    push:(href:string,options?:Parameters<typeof router.push>[1])=>router.push(parentSectionHref(href,locale),{scroll:false,...options}),
    replace:(href:string,options?:Parameters<typeof router.replace>[1])=>router.replace(parentSectionHref(href,locale),{scroll:false,...options}),
  }),[router,locale]);
}

export function ParentSection({children,locale}:{children:ReactNode;locale:Locale}){
  const pathname=usePathname(),query=useSearchParams(),router=useRouter();
  const href=pathname+(query.size?"?"+query.toString():""),parent=parentSectionHref(href,locale);
  useEffect(()=>{
    if(parent!==href)router.replace(parent+window.location.hash,{scroll:false});
  },[href,parent,router]);
  if(parent!==href)return <p role="status">{translate(locale,{nl:"Onderdeel openen…",en:"Opening section…",de:"Bereich wird geöffnet…",fr:"Ouverture…"})}</p>;
  return <div className="ns-parent-section" onClickCapture={event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const anchor=event.target instanceof Element?event.target.closest<HTMLAnchorElement>("a[href]"):null;
    if(!anchor||anchor.target==="_blank"||anchor.hasAttribute("download"))return;
    const href=anchor.getAttribute("href")??"",target=parentSectionHref(href,locale);
    if(target!==href){event.preventDefault();event.stopPropagation();router.push(target,{scroll:false});}
  }}>{children}</div>;
}

export function ParentRecordTabs({parts,locale,capabilities}:{parts:string[];locale:Locale;capabilities:string[]}){
  const query=useSearchParams(),nl=locale==="nl",[module,resource,id]=parts;
  const base=`/${locale}/dashboard/${module}`;
  const tabs:{label:string;suffix:string}[]=[];
  const add=(label:string,suffix="")=>tabs.push({label,suffix});
  if(module==="yachts"){
    // Create actions live in the page header (PageActions), not in the tab rows.
    add(translate(locale,{nl:"Alle jachten",en:"All yachts",de:"Alle Yachten",fr:"Tous les yachts"}));
    if(resource&&!["new","harbors"].includes(resource)){
      add(translate(locale,{nl:"Details",en:"Details",de:"Details",fr:"Détails"}),resource);if(capabilities.includes("yachts.update"))add(translate(locale,{nl:"Bewerken",en:"Edit",de:"Bearbeiten",fr:"Modifier"}),resource+"/edit");
      add(translate(locale,{nl:"Foto’s",en:"Photos",de:"Fotos",fr:"Photos"}),resource+"/media");add("Feeds",resource+"/feeds");
    }
    add(translate(locale,{nl:"Jachthavens",en:"Harbors",de:"Yachthäfen",fr:"Ports"}),"harbors");
  }else if(module==="sales"){
    add(translate(locale,{nl:"Biedingen",en:"Offers",de:"Angebote",fr:"Offres"}),"bids");add(translate(locale,{nl:"Verkoopdossiers",en:"Sales dossiers",de:"Verkaufsvorgänge",fr:"Dossiers de vente"}),"dossiers");
    if(id&&id!=="new"){add(translate(locale,{nl:"Details",en:"Details",de:"Details",fr:"Détails"}),resource+"/"+id);if(resource==="bids")add(translate(locale,{nl:"Bewerken",en:"Edit",de:"Bearbeiten",fr:"Modifier"}),resource+"/"+id+"/edit");}
  }else if(module==="planning"){
    add(translate(locale,{nl:"Afspraken",en:"Appointments",de:"Termine",fr:"Rendez-vous"}));add(translate(locale,{nl:"Taken",en:"Tasks",de:"Aufgaben",fr:"Tâches"}),"tasks");
    if(id&&id!=="new"){add(translate(locale,{nl:"Details",en:"Details",de:"Details",fr:"Détails"}),resource+"/"+id);add(translate(locale,{nl:"Bewerken",en:"Edit",de:"Bearbeiten",fr:"Modifier"}),resource+"/"+id+"/edit");}
  }
  if(!tabs.length)return null;
  const selected=parts.slice(1).join("/")||(module==="sales"?"bids":"");
  const childTab=(suffix:string)=>module==="yachts"?!["","harbors"].includes(suffix):suffix.includes("/");
  const parentSelected=module==="yachts"?(resource==="harbors"?"harbors":""):module==="sales"?(resource==="dossiers"?"dossiers":"bids"):(resource==="tasks"?"tasks":"");
  function links(child:boolean){return tabs.filter(tab=>childTab(tab.suffix)===child).map(tab=>{
    const params=new URLSearchParams(query);params.delete("section");params.delete("saved");
    const path=base+(tab.suffix?"/"+tab.suffix:"");
    return <Link scroll={false} key={tab.suffix} href={path+(params.size?"?"+params:"")} aria-label={tab.label+(translate(locale,{nl:" tabblad",en:" tab",de:" Tab",fr:" onglet"}))} aria-current={(child?selected===tab.suffix:parentSelected===tab.suffix)?"page":undefined}>{tab.label}</Link>;
  });}
  return <><nav className="ns-parent-tabs" aria-label={translate(locale,{nl:"Sectietabbladen",en:"Section tabs",de:"Bereichs-Tabs",fr:"Onglets de section"})}>{links(false)}</nav>{tabs.some(tab=>childTab(tab.suffix))&&<nav className="ns-parent-tabs ns-subpage-tabs" aria-label={translate(locale,{nl:"Recordpagina’s",en:"Record pages",de:"Datensatzseiten",fr:"Pages de la fiche"})}>{links(true)}</nav>}</>;
}
