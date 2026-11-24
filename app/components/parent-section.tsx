"use client";

import Link from "next/link";
import {usePathname,useRouter,useSearchParams} from "next/navigation";
import {useEffect,useMemo,type ReactNode} from "react";

/** Keep module navigation on the parent URL; the query identifies its active tab. */
export function parentSectionHref(href:string,locale="nl"):string {
  if(!href.startsWith("/")||href.startsWith("//"))return href;
  const url=new URL(href,"http://section.local");
  const match=url.pathname.match(/^\/(nl|en)\/dashboard\/(yachts|sales|planning|admin)(?:\/(.*))?$/);
  const legacy=url.pathname.match(/^\/admin\/(content|media|forms(?:\/reviews)?|contracts|finance|roles-permissions|workflows(?:\/reviews)?|email-templates)$/);
  const office=url.pathname.match(/^\/(nl|en)\/dashboard\/office$/);
  if(!match&&!legacy&&!office)return href;
  const language=match?.[1]??office?.[1]??locale,module=match?.[2]??"admin",suffix=match?.[3]??legacy?.[1]??(office?"office":"");
  if(suffix)url.searchParams.set("section",suffix);
  url.pathname=`/${language}/dashboard/${module}`;
  return url.pathname+(url.searchParams.size?"?"+url.searchParams.toString():"")+url.hash;
}

export function sectionParts(parts:string[],query:URLSearchParams):string[]{
  const section=query.get("section");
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

export function ParentSection({children,locale}:{children:ReactNode;locale:"nl"|"en"}){
  const pathname=usePathname(),query=useSearchParams(),router=useRouter();
  const href=pathname+(query.size?"?"+query.toString():""),parent=parentSectionHref(href,locale);
  useEffect(()=>{
    if(parent!==href)router.replace(parent,{scroll:false});
  },[href,parent,router]);
  if(parent!==href)return <p role="status">{locale==="nl"?"Onderdeel openen…":"Opening section…"}</p>;
  return <div className="ns-parent-section" onClickCapture={event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const anchor=event.target instanceof Element?event.target.closest<HTMLAnchorElement>("a[href]"):null;
    if(!anchor||anchor.target==="_blank"||anchor.hasAttribute("download"))return;
    const href=anchor.getAttribute("href")??"",target=parentSectionHref(href,locale);
    if(target!==href){event.preventDefault();event.stopPropagation();router.push(target,{scroll:false});}
  }}>{children}</div>;
}

export function ParentRecordTabs({parts,locale,capabilities}:{parts:string[];locale:"nl"|"en";capabilities:string[]}){
  const query=useSearchParams(),nl=locale==="nl",[module,resource,id]=parts;
  const base=`/${locale}/dashboard/${module}`;
  const tabs:{label:string;suffix:string}[]=[];
  const add=(label:string,suffix="")=>tabs.push({label,suffix});
  if(module==="yachts"){
    add(nl?"Alle jachten":"All yachts");if(capabilities.includes("yachts.create"))add(nl?"Nieuw jacht":"New yacht","new");
    if(resource&&!["new","harbors"].includes(resource)){
      add(nl?"Details":"Details",resource);if(capabilities.includes("yachts.update"))add(nl?"Bewerken":"Edit",resource+"/edit");
      add(nl?"Foto’s":"Photos",resource+"/media");add("Feeds",resource+"/feeds");
    }
    add(nl?"Jachthavens":"Harbors","harbors");
  }else if(module==="sales"){
    add(nl?"Biedingen":"Offers","bids");add(nl?"Verkoopdossiers":"Sales dossiers","dossiers");
    if(resource==="bids"&&capabilities.includes("offers.submit")&&query.get("case"))add(nl?"Nieuw bod":"New offer","bids/new");
    if(id&&id!=="new"){add(nl?"Details":"Details",resource+"/"+id);if(resource==="bids")add(nl?"Bewerken":"Edit",resource+"/"+id+"/edit");}
  }else if(module==="planning"){
    add(nl?"Afspraken":"Appointments");add(nl?"Taken":"Tasks","tasks");
    if(capabilities.includes("appointments.schedule"))add(nl?"Nieuwe afspraak":"New appointment","appointments/new");
    if(capabilities.includes("operational_tasks.manage"))add(nl?"Nieuwe taak":"New task","tasks/new");
    if(id&&id!=="new"){add(nl?"Details":"Details",resource+"/"+id);add(nl?"Bewerken":"Edit",resource+"/"+id+"/edit");}
  }
  if(!tabs.length)return null;
  const selected=parts.slice(1).join("/")||(module==="sales"?"bids":"");
  return <nav className="ns-parent-tabs" aria-label={nl?"Sectietabbladen":"Section tabs"}>{tabs.map(tab=>{
    const params=new URLSearchParams(query);params.delete("section");params.delete("saved");
    if(tab.suffix)params.set("section",tab.suffix);
    return <Link scroll={false} key={tab.suffix} href={base+(params.size?"?"+params:"")} aria-label={tab.label+(nl?" tabblad":" tab")} aria-current={selected===tab.suffix?"page":undefined}>{tab.label}</Link>;
  })}</nav>;
}
