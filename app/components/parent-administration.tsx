"use client";

import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {useState,type ReactNode} from "react";
import {ArrowUpRight,Search} from "lucide-react";
import {adminGroups,permitted,adminTree,adminAncestors,adminSection,findAdminItem,navLabel,adminDescription,adminHref,type AdminNode} from "../navigation";
import {adminIcon,groupTone} from "./admin-icons";
import {UsersDirectory} from "./identity-admin";
import {EmptyState} from "./ui";
import {adminViews,type AdminViewKey} from "../admin-preview-data";
import {useSession} from "./session-workspace";
import {DashboardPageContent} from "./dashboard-pages";
import {ContentManager} from "./cms-content-manager";
import {MediaStudio} from "./cms-media-studio";
import {AnalyticsWorkspace} from "./analytics-workspace";
import {YachtFeedManagement} from "./yacht-feeds";
import "../cms.css";
import "../admin-center.css";
import { translate, type Locale, type Translation } from "../i18n";

/** `overview` is kept for compatibility; the hub below replaces the old list. */
export function ParentAdministration({parts,locale}:{parts:string[];locale:Locale;overview?:ReactNode}){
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
    {/* Deeper pages: the breadcrumb leads back to the groups, so only the section row(s) stay (client V6 §1). */}
    {(!item||subpages.length===0)&&<nav className="ns-parent-tabs" aria-label={tr({nl:"Beheergroepen",en:"Administration groups",de:"Verwaltungsgruppen"})}><Link scroll={false} href={href("")} aria-current={!selected?"page":undefined}>{tr({nl:"Alle onderdelen",en:"All sections",de:"Alle Bereiche"})}</Link>{groups.map(candidate=><Link scroll={false} key={candidate.en} href={href(suffix(candidate.items[0].path))} aria-current={group?.en===candidate.en?"page":undefined}>{navLabel(candidate, locale)}</Link>)}</nav>}
    {group&&<nav className="ns-parent-tabs ns-child-tabs" aria-label={tr({nl:"Beheeronderdelen",en:"Administration sections",de:"Verwaltungsbereiche"})}>{adminTree(group.items).map(candidate=><Link scroll={false} key={candidate.path} href={href(suffix(candidate.path))} aria-current={item?.path===candidate.path||ancestors.some(ancestor=>ancestor.path===candidate.path)?"page":undefined}>{navLabel(candidate, locale)}</Link>)}</nav>}
    {subpages.length>0&&<nav className="ns-parent-tabs ns-subpage-tabs" aria-label={tr({nl:"Subpagina’s",en:"Subpages",de:"Unterseiten"})}><Link scroll={false} href={href(suffix((parent??item)!.path))} aria-current={children.length?"page":undefined}>{tr({nl:"Overzicht",en:"Overview",de:"Übersicht"})}</Link>{subpages.map(candidate=><Link scroll={false} key={candidate.path} href={href(suffix(candidate.path))} aria-current={item?.path===candidate.path?"page":undefined}>{navLabel(candidate, locale)}</Link>)}</nav>}
    {!selected?<AdminHub locale={locale}/>:!item?<p role="alert">{tr({nl:"Dit onderdeel is niet beschikbaar in je huidige rol.",en:"This section is unavailable in your current role.",de:"Dieser Bereich ist in Ihrer aktuellen Rolle nicht verfügbar."})}</p>:<section className="ns-admin-child" aria-label={navLabel(item, locale)} key={selected}>
      {selectedResource==="users"?<UsersDirectory/>:selectedResource==="ops/integrations/feeds"?<YachtFeedManagement locale={locale}/>:selectedResource==="analytics"?<AnalyticsWorkspace locale={locale}/>:selectedResource==="content"?<ContentManager/>:selectedResource==="media"?<MediaStudio/>:Object.hasOwn(adminViews,key)?<DashboardPageContent page={key} locale={locale}/>:<p role="alert">{tr({nl:"Onderdeel niet gevonden.",en:"Section not found.",de:"Bereich nicht gefunden."})}</p>}
    </section>}
  </>;
}

/** Administration Center landing: a searchable card grid grouped by area. */
function AdminHub({locale}:{locale:Locale}){
  const {account,scopeQuery}=useSession();
  const [search,setSearch]=useState("");
  const tr=(text:Translation)=>translate(locale,text);
  const needle=search.trim().toLowerCase();
  const all=adminGroups.map(group=>({...group,items:group.items.filter(item=>permitted(account.capabilities,item))})).filter(group=>group.items.length);
  const matches=(item:AdminNode):boolean=>!needle||[navLabel(item,locale),item.en,item.nl,adminDescription(item,locale)].join(" ").toLowerCase().includes(needle)||item.children.some(matches);
  const groups=all.map(group=>({...group,nodes:adminTree(group.items).filter(matches)})).filter(group=>group.nodes.length);
  const tools=all.reduce((sum,group)=>sum+group.items.length,0);
  return <div className="ag-hub">
    <header className="ag-hub-hero">
      <div>
        <p>{tr({nl:"Gebruikers en rechten, formulieren en workflows, inhoud, financiën en AI — gegroepeerd en doorzoekbaar.",en:"Users and permissions, forms and workflows, content, finance and AI — grouped and searchable.",de:"Benutzer und Berechtigungen, Formulare und Workflows, Inhalte, Finanzen und KI — gruppiert und durchsuchbar.",fr:"Utilisateurs et droits, formulaires et workflows, contenu, finances et IA — regroupés et consultables."})}</p>
        <label className="ag-hub-search" style={{marginTop:12}}><Search size={17} aria-hidden="true"/><input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder={tr({nl:"Zoek een beheeronderdeel…",en:"Search administration…",de:"Verwaltungsbereich suchen…",fr:"Rechercher dans l’administration…"})} aria-label={tr({nl:"Zoek een beheeronderdeel",en:"Search administration",de:"Verwaltungsbereich suchen",fr:"Rechercher dans l’administration"})}/></label>
      </div>
      <div className="ag-hub-stats" aria-hidden="true">
        <div className="ag-hub-stat"><b>{all.length}</b><span>{tr({nl:"Groepen",en:"Groups",de:"Gruppen",fr:"Groupes"})}</span></div>
        <div className="ag-hub-stat"><b>{tools}</b><span>{tr({nl:"Onderdelen",en:"Tools",de:"Bereiche",fr:"Outils"})}</span></div>
      </div>
    </header>
    {groups.map(group=>{const tone=groupTone[group.en]??"accent";return <section className="ag-group" key={group.en} aria-labelledby={"ag-"+group.en.replace(/\W+/g,"-")}>
      <div className="ag-group-head"><span className={`ag-group-dot ui-chip-${tone}`} style={{background:"currentColor"}} aria-hidden="true"/><h3 id={"ag-"+group.en.replace(/\W+/g,"-")}>{navLabel(group,locale)}</h3><span className="ag-count">{group.nodes.length}</span></div>
      <div className="ag-tiles">{group.nodes.map(node=>{const Icon=adminIcon(node.path);return <article className="ag-tile ui-rise" key={node.path}>
        <Link className="ag-tile-link" href={adminHref(node.path,locale,scopeQuery)} aria-label={navLabel(node,locale)}/>
        <span className={`ag-tile-icon ui-chip-${tone}`} aria-hidden="true"><Icon size={19}/></span>
        <div className="ag-tile-body"><strong>{navLabel(node,locale)}</strong><p>{adminDescription(node,locale)}</p>
          {node.children.length>0&&<div className="ag-tile-children">{node.children.map(child=><Link key={child.path} href={adminHref(child.path,locale,scopeQuery)}>{navLabel(child,locale)}</Link>)}</div>}
        </div>
        <ArrowUpRight className="ag-tile-arrow" size={17} aria-hidden="true"/>
      </article>;})}</div>
    </section>;})}
    {!groups.length&&<EmptyState icon={<Search size={22}/>} title={tr({nl:"Niets gevonden",en:"Nothing found",de:"Nichts gefunden",fr:"Aucun résultat"})}>{tr({nl:"Probeer een andere zoekterm.",en:"Try a different search term.",de:"Versuchen Sie einen anderen Suchbegriff.",fr:"Essayez un autre terme de recherche."})}</EmptyState>}
  </div>;
}
