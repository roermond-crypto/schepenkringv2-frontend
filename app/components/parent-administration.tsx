"use client";

import Link from "next/link";
import {useSearchParams} from "next/navigation";
import type {ReactNode} from "react";
import {adminGroups,permitted,adminTree,adminAncestors,adminSection,findAdminItem,navLabel} from "../navigation";
import {adminViews,type AdminViewKey} from "../admin-preview-data";
import {useSession} from "./session-workspace";
import {DashboardPageContent} from "./dashboard-pages";
import {ContentManager} from "./cms-content-manager";
import {MediaStudio} from "./cms-media-studio";
import {AnalyticsWorkspace} from "./analytics-workspace";
import {YachtFeedManagement} from "./yacht-feeds";
import "../cms.css";
import { translate, type Locale, type Translation } from "../i18n";

export function ParentAdministration({parts,locale,overview}:{parts:string[];locale:Locale;overview:ReactNode}){
  const {account}=useSession(),query=useSearchParams(),tr=(text:Translation)=>translate(locale,text);
  const requested=parts.slice(1).join("/");
  const aliases:Record<string,string>={marketing:"content",integrations:"ops/integrations",errors:"ops/incidents",observability:"ops/webhooks"};
  const selected=aliases[requested]??requested;
  const groups=adminGroups.map(group=>({...group,items:group.items.filter(item=>permitted(account.capabilities,item))})).filter(group=>group.items.length);
  const suffix=adminSection;
  const items=groups.flatMap(group=>group.items);
  const item=findAdminItem(selected,account.capabilities);
  const group=groups.find(group=>group.items.some(candidate=>candidate.path===item?.path));
  const ancestors=item?adminAncestors(item,items):[];
  const parent=ancestors.at(-1);
  const children=item?items.filter(candidate=>candidate.parent===item.path):[];
  const subpages=children.length?children:parent?items.filter(candidate=>candidate.parent===parent.path):[];
  function href(section:string){const params=new URLSearchParams(query);params.delete("section");if(section==="video-studio")return `/${locale}/dashboard/video-studio`+(params.size?"?"+params:"");if(section)params.set("section",section);return `/${locale}/dashboard/admin`+(params.size?"?"+params:"");}
  const selectedResource=item?suffix(item.path):selected;
  const key=(selectedResource==="office"?"office":selectedResource==="system"?"admin/ops":Object.hasOwn(adminViews,"admin/"+selected)?"admin/"+selected:Object.keys(adminViews).filter(candidate=>selected.startsWith(candidate.replace(/^admin\//,"")+"/")).sort((a,b)=>b.length-a.length)[0]??"admin/"+selectedResource) as AdminViewKey;
  return <>
    <nav className="ns-parent-tabs" aria-label={tr({nl:"Beheergroepen",en:"Administration groups",de:"Verwaltungsgruppen"})}><Link scroll={false} href={href("")} aria-current={!selected?"page":undefined}>{tr({nl:"Alle onderdelen",en:"All sections",de:"Alle Bereiche"})}</Link>{groups.map(candidate=><Link scroll={false} key={candidate.en} href={href(suffix(candidate.items[0].path))} aria-current={group?.en===candidate.en?"page":undefined}>{navLabel(candidate, locale)}</Link>)}</nav>
    {group&&<nav className="ns-parent-tabs ns-child-tabs" aria-label={tr({nl:"Beheeronderdelen",en:"Administration sections",de:"Verwaltungsbereiche"})}>{adminTree(group.items).map(candidate=><Link scroll={false} key={candidate.path} href={href(suffix(candidate.path))} aria-current={item?.path===candidate.path||ancestors.some(ancestor=>ancestor.path===candidate.path)?"page":undefined}>{navLabel(candidate, locale)}</Link>)}</nav>}
    {subpages.length>0&&<nav className="ns-parent-tabs ns-subpage-tabs" aria-label={tr({nl:"Subpagina’s",en:"Subpages",de:"Unterseiten"})}><Link scroll={false} href={href(suffix((parent??item)!.path))} aria-current={children.length?"page":undefined}>{tr({nl:"Overzicht",en:"Overview",de:"Übersicht"})}</Link>{subpages.map(candidate=><Link scroll={false} key={candidate.path} href={href(suffix(candidate.path))} aria-current={item?.path===candidate.path?"page":undefined}>{navLabel(candidate, locale)}</Link>)}</nav>}
    {!selected?overview:!item?<p role="alert">{tr({nl:"Dit onderdeel is niet beschikbaar in je huidige rol.",en:"This section is unavailable in your current role.",de:"Dieser Bereich ist in Ihrer aktuellen Rolle nicht verfügbar."})}</p>:<section className="ns-admin-child" aria-label={navLabel(item, locale)} key={selected}>
      {selectedResource==="ops/integrations/feeds"?<YachtFeedManagement locale={locale}/>:selectedResource==="analytics"?<AnalyticsWorkspace locale={locale}/>:selectedResource==="content"?<ContentManager/>:selectedResource==="media"?<MediaStudio/>:Object.hasOwn(adminViews,key)?<DashboardPageContent page={key} locale={locale}/>:<p role="alert">{tr({nl:"Onderdeel niet gevonden.",en:"Section not found.",de:"Bereich nicht gefunden."})}</p>}
    </section>}
  </>;
}
