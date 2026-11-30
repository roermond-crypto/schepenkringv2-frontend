"use client";

import {ApiState,useApi} from "./api-state";
import {CountCards,InsightCard,ValueChart} from "./workspace-insights";
import type {Offer} from "./deal-workspace";
import type { Locale } from "../i18n";

export function SalesSummary({offers,locale}:{offers:Offer[];locale:Locale}) {
  const nl=locale==="nl";
  return <CountCards items={[
    {label:nl?"Biedingen in dossier":"Offers in this case",value:offers.length,hint:nl?"Alle gekoppelde biedingen":"All associated offers",icon:"records"},
    {label:nl?"Open biedingen":"Open offers",value:offers.filter(offer=>["proposed","submitted","countered"].includes(offer.status)&&(!offer.expires_at||Date.parse(offer.expires_at)>Date.now())).length,hint:nl?"Voorstel, ingediend of tegenbod":"Proposed, submitted or countered",icon:"money"},
    {label:nl?"Geaccepteerd":"Accepted",value:offers.filter(offer=>offer.status==="accepted").length,hint:nl?"Overeenstemming bereikt":"Agreement reached",icon:"complete"},
    {label:nl?"Tegenbiedingen":"Counteroffers",value:offers.filter(offer=>offer.status==="countered").length,hint:nl?"Onderhandeling loopt":"Negotiation in progress",icon:"tasks"},
  ]}/>;
}

type Revision={revision:number;action:string;amount_minor:number;currency:string;occurred_at:string};
export function OfferFacts({offer,locale}:{offer:Offer;locale:Locale}) {
  const nl=locale==="nl";
  return <section className="ns-card ns-form-card"><h2>{nl?"Gegevens van de bieding":"Offer information"}</h2><p className="ns-muted">{nl?"De vastgelegde gegevens van dit bod.":"The recorded details of this offer."}</p><dl className="ns-detail">{[
    [nl?"Geboden bedrag":"Offer amount",new Intl.NumberFormat(locale,{style:"currency",currency:offer.currency}).format(offer.amount_minor/100)],
    [nl?"Valuta":"Currency",offer.currency],
    [nl?"Geldig tot":"Valid until",offer.expires_at?new Date(offer.expires_at).toLocaleString(locale):"—"],
    [nl?"Versie":"Version",offer.version],
  ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>;
}
export function OfferHistory({offer,locale}:{offer:Offer;locale:Locale}) {
  const nl=locale==="nl",state=useApi<Revision[]>("/offers/"+encodeURIComponent(offer.id)+"/versions");
  const rows=state.result?.data.slice().sort((a,b)=>a.revision-b.revision);
  const currencies=new Set(rows?.map(row=>row.currency));
  return <aside className="ns-detail-aside"><InsightCard title={nl?"Dossierhistorie":"Case history"} description={nl?"Vastgelegde onderhandelingsstappen":"Recorded negotiation steps"}><ApiState error={state.error} retry={state.reload}>{rows&&<>{rows.length?<ol className="ns-timeline">{rows.slice().reverse().map(row=><li key={row.revision}><strong>{row.action.replaceAll("_"," ")}</strong>{new Intl.NumberFormat(locale,{style:"currency",currency:row.currency}).format(row.amount_minor/100)}<br/>{new Date(row.occurred_at).toLocaleString(locale)}</li>)}</ol>:<p className="ns-muted">{nl?"Nog geen revisies beschikbaar.":"No revisions available yet."}</p>}</>}</ApiState></InsightCard>{rows&&rows.length>0&&currencies.size===1&&<InsightCard title={nl?"Bodontwikkeling":"Offer development"} description={nl?"Bedrag per vastgelegde revisie":"Amount per recorded revision"}><ValueChart label={nl?"Onderhandelingshistorie":"Negotiation history"} items={rows.map(row=>({label:"v"+row.revision,value:row.amount_minor/100}))} format={value=>new Intl.NumberFormat(locale,{notation:"compact",maximumFractionDigits:1}).format(value)}/><p className="ns-muted">{rows[0].currency}</p></InsightCard>}</aside>;
}
