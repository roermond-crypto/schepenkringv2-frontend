"use client";

import Link from "next/link";
import {useSearchParams} from "next/navigation";
import type {ReactNode} from "react";
import {adminGroups,permitted} from "../navigation";
import {adminViews,type AdminViewKey} from "../admin-preview-data";
import {useSession} from "./session-workspace";
import {DashboardPageContent} from "./dashboard-pages";
import {ContentManager} from "./cms-content-manager";
import {MediaStudio} from "./cms-media-studio";
import "../cms.css";

export function ParentAdministration({parts,locale,overview}:{parts:string[];locale:"nl"|"en";overview:ReactNode}){
  const {account}=useSession(),query=useSearchParams(),nl=locale==="nl";
  const requested=parts.slice(1).join("/");
  const aliases:Record<string,string>={marketing:"content",integrations:"ops/integrations",errors:"ops/incidents",observability:"ops/webhooks",system:"ops"};
  const selected=aliases[requested]??requested;
  const groups=adminGroups.map(group=>({...group,items:group.items.filter(item=>permitted(account.capabilities,item))})).filter(group=>group.items.length);
  const suffix=(path:string)=>path==="office"?"office":path.replace(/^\/?admin\//,"");
  const items=groups.flatMap(group=>group.items);
  const item=items.find(item=>suffix(item.path)===selected)??items.filter(item=>selected.startsWith(suffix(item.path)+"/")).sort((a,b)=>suffix(b.path).length-suffix(a.path).length)[0];
  const group=groups.find(group=>group.items.some(candidate=>candidate.path===item?.path));
  function href(section:string){const params=new URLSearchParams(query);params.delete("section");if(section)params.set("section",section);return `/${locale}/dashboard/admin`+(params.size?"?"+params:"");}
  const key=(selected==="office"?"office":"admin/"+selected) as AdminViewKey;
  return <>
    <nav className="ns-parent-tabs" aria-label={nl?"Beheergroepen":"Administration groups"}><Link scroll={false} href={href("")} aria-current={!selected?"page":undefined}>{nl?"Alle onderdelen":"All sections"}</Link>{groups.map(candidate=><Link scroll={false} key={candidate.en} href={href(suffix(candidate.items[0].path))} aria-current={group?.en===candidate.en?"page":undefined}>{nl?candidate.nl:candidate.en}</Link>)}</nav>
    {group&&<nav className="ns-parent-tabs ns-child-tabs" aria-label={nl?"Beheeronderdelen":"Administration sections"}>{group.items.map(candidate=><Link scroll={false} key={candidate.path} href={href(suffix(candidate.path))} aria-current={item?.path===candidate.path?"page":undefined}>{nl?candidate.nl:candidate.en}</Link>)}</nav>}
    {!selected?overview:!item?<p role="alert">{nl?"Dit onderdeel is niet beschikbaar in je huidige rol.":"This section is unavailable in your current role."}</p>:<section className="ns-admin-child" aria-label={nl?item.nl:item.en} key={selected}>
      {selected==="content"?<ContentManager/>:selected==="media"?<MediaStudio/>:Object.hasOwn(adminViews,key)?<DashboardPageContent page={key} locale={locale}/>:<p role="alert">{nl?"Onderdeel niet gevonden.":"Section not found."}</p>}
    </section>}
  </>;
}
