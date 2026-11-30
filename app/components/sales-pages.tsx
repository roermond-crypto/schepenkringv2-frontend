"use client";

import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {DataTable,Pagination} from "./data-table";
import {AdminStatus, AdminEmpty } from "./admin-module";
import { useSearchParams } from "next/navigation";
import { useSectionRouter as useRouter } from "./parent-section";
import { useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { cents, OfferCard, type Deal, type Offer } from "./deal-workspace";
import { useUnsavedChanges } from "./unsaved-changes";
import { FieldErrors } from "./task-pages";
import { refreshDashboard } from "./dashboard-refresh";
import { SalesSummary, OfferHistory, OfferFacts } from "./sales-insights";
import { InsightCard } from "./workspace-insights";
import { PageActions } from "./workspace-page-heading";
import { ArrowLeft, Plus, Pencil } from "lucide-react";
import type { Locale } from "../i18n";
import { term } from "../i18n-terms";


export function SalesBids({parts,locale}: {parts:string[];locale:Locale}) {
  const {account,scopeQuery}=useSession();const params=useSearchParams();const router=useRouter();const nl=locale==="nl";
  const [cursor,setCursor]=useState<string|null>(null),[stage,setStage]=useState("");
  const query=new URLSearchParams(scopeQuery);query.set("limit","25");if(cursor)query.set("cursor",cursor);if(stage)query.set("stage",stage);
  if(["location","organization"].includes(account.active_context.scope_type)&&account.active_context.scope_id)query.set(account.active_context.scope_type+"_id",account.active_context.scope_id);
  const cases=useApi<Deal[]>("/cases?"+query);
  const caseId=params.get("case");
  const record=useApi<Deal>(caseId?"/cases/"+encodeURIComponent(caseId):null);
  const offers=useApi<Offer[]>(caseId&&account.capabilities.includes("offers.view")?"/cases/"+encodeURIComponent(caseId)+"/offers":null);
  const base=`/${locale}/dashboard/sales/bids`;
  const scope=caseId?"?case="+encodeURIComponent(caseId):"";
  const [search,setSearch]=useState(""),[status,setStatus]=useState(""),[sort,setSort]=useState("newest");
  const [failure,setFailure]=useState<unknown>(),[busy,setBusy]=useState(false);
  const [page,setPage]=useState(1);
  const selected=offers.result?.data.find(offer=>offer.id===parts[0]);
  const detail=parts[0]&&parts[0]!=="new";
  if(!account.capabilities.includes("offers.view"))return <p role="alert">{nl?"Geen toegang tot biedingen.":"No offer access in this context."}</p>;
  const rows=offers.result?.data.filter(offer=>(!status||offer.status===status)&&[offer.id,offer.status,offer.amount_minor/100].join(" ").toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==="amount"?b.amount_minor-a.amount_minor:(b.created_at ?? b.id).localeCompare(a.created_at ?? a.id));
  const total=rows?.length ?? 0, pages=Math.max(1,Math.ceil(total/20)),currentPage=Math.min(page,pages);
  return <>
    {params.get("saved")==="1" && <p className="ns-notice" role="status">{nl?"Bod opgeslagen.":"Offer saved."}</p>}
    {!caseId&&<section className="ns-card"><h2>{nl?"Kies een verkoopdossier":"Choose a sales dossier"}</h2><p className="ns-muted">{nl?"Biedingen blijven gekoppeld aan hun jacht, koper, verkoper en makelaar.":"Offers remain linked to their yacht, buyer, seller and broker."}</p><FilterPanel><div className="workspace-actions"><label>{nl?"Fase":"Stage"}<select value={stage} onChange={e=>{setStage(e.target.value);setCursor(null);}}><option value="">{nl?"Alle fasen":"All stages"}</option>{["new","qualified","viewed","offer_pending","negotiating","agreed","completed","closed_lost"].map(value=><option key={value} value={value}>{term(locale,"caseStage",value)}</option>)}</select></label></div></FilterPanel><ApiState error={cases.error} retry={cases.reload}>{cases.result&&<><ul className="ns-list">{cases.result.data.map(item=><li key={item.id}><Link href={base+(parts.length?"/"+parts.join("/"):"")+"?case="+item.id} aria-current={caseId===item.id?"true":undefined}>{nl?"Dossier":"Case"} {item.id.slice(-8)} · {term(locale,"caseStage",item.stage)}</Link></li>)}</ul>{!cases.result.data.length&&<AdminEmpty>{nl?"Geen dossiers gevonden.":"No cases found."}</AdminEmpty>}{(cases.result.meta?.prev_cursor||cases.result.meta?.next_cursor)&&<div className="workspace-actions"><button disabled={!cases.result.meta?.prev_cursor} onClick={()=>setCursor(cases.result?.meta?.prev_cursor??null)}>{nl?"Vorige":"Previous"}</button><button disabled={!cases.result.meta?.next_cursor} onClick={()=>setCursor(cases.result?.meta?.next_cursor??null)}>{nl?"Volgende":"Next"}</button></div>}</>}</ApiState></section>}
    {caseId&&<ApiState error={record.error??offers.error} retry={()=>{record.reload();offers.reload();}}>{record.result&&offers.result&&<>
      <SalesSummary offers={offers.result.data} locale={locale}/><PageActions><Link className="ns-button" href={base+scope}><ArrowLeft size={17}/>{nl?"Alle biedingen":"All offers"}</Link><Link className="ns-button" href={base}>{nl?"Ander dossier":"Change case"}</Link><Link className="ns-button" href={`/${locale}/dashboard/sales/dossiers/${caseId}`}>{nl?"Open dossier":"Open dossier"}</Link>{account.capabilities.includes("offers.submit")&&!parts.length&&<Link className="ns-button ns-primary" href={base+"/new"+scope}><Plus size={17}/>{nl?"Nieuw bod":"New offer"}</Link>}</PageActions><div className={(detail&&selected)||parts[0]==="new"?"ns-detail-layout":""}><div>
      {parts[0]==="new"?account.capabilities.includes("offers.submit")?<OfferForm locale={locale} deal={record.result.data} saved={offer=>router.push(base+"/"+offer.id+scope+"&saved=1")}/>:<p role="alert">{nl?"Geen toestemming om een bod te doen.":"No permission to submit offers."}</p>:detail?selected?parts[1]==="edit"?<div className="ns-panel-stack"><OfferFacts offer={selected} locale={locale}/><OfferForm key={selected.id+":"+selected.version} locale={locale} deal={record.result.data} offer={selected} saved={offer=>router.push(base+"/"+offer.id+scope+"&saved=1")}/></div>:<section className="ns-card"><h2>{nl?"Bod":"Offer"} {selected.id.slice(-8)}</h2><OfferCard offer={selected} actions={[]} locale={locale} busy={busy} invalid={setFailure} respond={()=>{}}/><PageActions><Link className="ns-button ns-primary" href={base+"/"+selected.id+"/edit"+scope}><Pencil size={17}/>{nl?"Bod beheren":"Manage offer"}</Link></PageActions><FieldErrors failure={failure}/></section>:<p role="alert">{nl?"Bod niet gevonden in dit dossier.":"Offer not found in this dossier."}</p>:<section className="ns-card"><FilterPanel><div className="workspace-actions" style={{marginBottom:20}}><label>{nl?"Zoek biedingen":"Search offers"}<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></label><label>Status<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="">{nl?"Alle statussen":"All statuses"}</option>{["proposed","submitted","countered","accepted","rejected","withdrawn","expired"].map(value=><option key={value}>{value}</option>)}</select></label><label>{nl?"Sorteren":"Sort"}<select value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option value="newest">{nl?"Nieuwste":"Newest"}</option><option value="amount">{nl?"Bedrag":"Amount"}</option></select></label></div></FilterPanel><DataTable label={nl?"Biedingen":"Offers"} rows={(rows??[]).slice((currentPage-1)*20,currentPage*20)} rowKey={offer=>offer.id} empty={nl?"Geen biedingen gevonden.":"No offers found."} columns={[
        {key:"id",label:nl?"Bod":"Offer",render:offer=><Link href={base+"/"+offer.id+scope}>{offer.id.slice(-8)}</Link>},
        {key:"amount",label:nl?"Bedrag":"Amount",render:offer=>new Intl.NumberFormat(locale,{style:"currency",currency:offer.currency}).format(offer.amount_minor/100)},
        {key:"status",label:"Status",render:offer=><AdminStatus value={offer.status}/>},
        {key:"expires",label:nl?"Geldig tot":"Valid until",render:offer=>offer.expires_at?new Date(offer.expires_at).toLocaleString(locale):"—"},
      ]}/><Pagination locale={locale} page={currentPage} pages={pages} total={total} onChange={setPage}/></section>}
    </div>{parts[0]==="new"&&<aside className="ns-detail-aside"><InsightCard title={nl?"Verkoopdossier":"Sales dossier"} description={nl?"Dit bod blijft aan het gekozen dossier gekoppeld.":"This offer remains linked to the selected case."}><dl className="ns-summary-list"><div><dt>{nl?"Dossier":"Case"}</dt><dd>{record.result.data.id.slice(-8)}</dd></div><div><dt>{nl?"Verkoopfase":"Sales stage"}</dt><dd>{term(locale,"caseStage",record.result.data.stage)}</dd></div></dl></InsightCard></aside>}{detail&&selected&&<OfferHistory key={selected.version} offer={selected} locale={locale}/>}</div></>}</ApiState>}
    {!caseId&&detail&&<p role="alert">{nl?"Selecteer het bijbehorende verkoopdossier om de biedingen te openen.":"Select the associated sales dossier to open its offers."}</p>}
  </>;
}
function OfferForm({locale,deal,offer,saved}: {locale:Locale;deal:Deal;offer?:Offer;saved:(offer:Offer)=>void}) {
  const {account,platformAdmin}=useSession();const nl=locale==="nl";
  const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[failure,setFailure]=useState<unknown>();
  const attempt=useRef<{signature:string;key:string}|null>(null);useUnsavedChanges(dirty,nl);
  const buyer=String(deal.buyer_id)===String(account.id);
  const seller=!buyer&&(platformAdmin||[deal.seller_id,deal.broker_id].some(id=>id!==null&&String(id)===String(account.id))||account.capabilities.includes("offers.accept")||account.capabilities.includes("cases.advance"));
  const open=offer&&["proposed","submitted","countered"].includes(offer.status)&&(!offer.expires_at||new Date(offer.expires_at).getTime()>Date.now());
  const actions=!open?[]:offer.status==="proposed"?seller?["confirm","reject"]:[]:buyer?offer.status==="countered"?["accept","reject","counter","withdraw"]:["withdraw"]:seller&&offer.status!=="countered"?["accept","reject","counter"]:[];
  const [action,setAction]=useState(actions[0]??"");
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(busy)return;setFailure(undefined);
    try {
      const form=new FormData(event.currentTarget);
      const body=offer?{action,expected_version:offer.version,...(action==="counter"?{amount_minor:cents(form.get("amount"))}:{})}:{amount_minor:cents(form.get("amount")),currency:"EUR",expected_case_version:deal.version,conditions:{subject_to_survey:form.get("survey")==="on"},...(form.get("expires_at")?{expires_at:new Date(String(form.get("expires_at"))).toISOString()}:{})};
      const signature=JSON.stringify([body,offer?.id,deal.id]);if(attempt.current?.signature!==signature)attempt.current={signature,key:crypto.randomUUID()};setBusy(true);
      const {data}=await api<Offer>(offer?"/offers/"+offer.id+"/respond":"/cases/"+deal.id+"/offers",{method:"POST",body,version:offer?undefined:deal.version,idempotencyKey:attempt.current.key});setDirty(false);refreshDashboard();saved(data);
    }catch(error){setFailure(error);if(error instanceof ApiError&&error.status<500)attempt.current=null;setBusy(false);}
  }
  if(offer&&!actions.length)return <section className="ns-card"><h2>{nl?"Bod beheren":"Manage offer"}</h2><p>{nl?"Voor dit bod zijn in de huidige rol en status geen wijzigingen beschikbaar.":"No changes are available for this offer in the current role and status."}</p></section>;
  return <section className="ns-card ns-form-card"><h2>{offer?(nl?"Opvolging en besluit":"Follow-up and decision"):(nl?"Bodgegevens":"Offer details")}</h2>{offer&&<p className="ns-muted">{nl?"Een tegenbod bewaart de onderhandelingshistorie. Een ingediend bod wordt niet overschreven.":"A counteroffer preserves negotiation history. Submitted offers are not overwritten."}</p>}<form onSubmit={submit} onChange={()=>setDirty(true)}><fieldset disabled={busy} style={{border:0,padding:0}}><div className="ns-form-grid">{offer&&<label>{nl?"Actie":"Action"}<select value={action} onChange={e=>setAction(e.target.value)}>{actions.map(value=><option key={value}>{value}</option>)}</select></label>}{(!offer||action==="counter")&&<label>{nl?"Bedrag (EUR)":"Amount (EUR)"}<input name="amount" type="number" min="1" max="999999999.99" step="0.01" defaultValue={offer?offer.amount_minor/100:""} required/></label>}{!offer&&<><label>{nl?"Geldig tot":"Valid until"}<input name="expires_at" type="datetime-local"/></label><label><input name="survey" type="checkbox"/>{nl?"Onder voorbehoud van keuring":"Subject to survey"}</label></>}</div><FieldErrors failure={failure}/><div className="ns-form-actions"><Link className="ns-button" href={`/${locale}/dashboard/sales/bids${offer?"/"+offer.id:""}?case=${encodeURIComponent(deal.id)}`}>{nl?"Annuleren":"Cancel"}</Link><button type="submit" disabled={busy}>{busy?(nl?"Opslaan…":"Saving…"):(nl?"Bevestigen":"Confirm")}</button></div></fieldset></form></section>;
}
