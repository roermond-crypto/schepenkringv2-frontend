"use client";
import Link from "next/link";
import { useState } from "react";
import { draftExamples } from "../marketplace-drafts";
import { ListingPresentation } from "./listing-presentation";
import { money } from "../marketplace";

export function MarketplaceDraftWorkspace() {
  const [selected, setSelected] = useState(draftExamples[0].id);
  const [years, setYears] = useState<Record<string, string>>({});
  const [stage, setStage] = useState<Record<string, "draft" | "preview" | "review" | "approved">>({});
  const draft = draftExamples.find(item => item.id === selected)!;
  const year = years[draft.id] ?? String(draft.listing.yacht.build_year ?? "");
  const validYear = /^\d{4}$/.test(year) && Number(year) >= 1800 && Number(year) <= new Date().getFullYear();
  const state = stage[draft.id] ?? "draft";
  const data = { ...draft.listing, yacht: { ...draft.listing.yacht, build_year: validYear ? Number(year) : null } };
  const path = validYear ? draft.publicPath?.replace(/\/[0-9]{4}\//, `/${year}/`) ?? `/nl/yachts/linssen/grand-sturdy-35/${year}/river-light-demo-year05` : null;
  const update = (value: typeof state) => setStage(previous => ({ ...previous, [draft.id]: value }));
  return <main id="inhoud" className="reference-width yacht-market">
    <p className="eyebrow">Ontwikkelomgeving · Advertentievoorbeelden</p><h1>Vijf jachten, klaar voor review.</h1>
    <p className="market-draft-banner">Alle gegevens zijn synthetisch. Deze voorbeelden worden alleen in het geheugen van deze pagina bewerkt. Ze worden niet opgeslagen, gepubliceerd of naar externe marktplaatsen verstuurd. Herladen wist je wijzigingen.</p>
    <div className="yacht-market-grid">{draftExamples.map(item => <button type="button" className={`yacht-market-card ${item.id === selected ? "market-draft-selected" : ""}`} aria-pressed={item.id === selected} key={item.id} onClick={() => setSelected(item.id)}>
      <img src={item.listing.images[0].url} alt="Illustratieve testfoto" width={600} height={400} /><span className="journey-content"><span className="eyebrow">{item.scenario}</span><strong>{item.listing.title}</strong><span>{money(item.listing.asking_price_minor, "EUR")}</span></span>
    </button>)}</div>
    <section aria-label="Concept beoordelen"><h2>{draft.scenario}</h2><p>{draft.office} · {draft.broker}</p>
      <div className="yacht-market-filters"><label>Geverifieerd bouwjaar<input type="number" min={1800} max={new Date().getFullYear()} value={year} onChange={event => { setYears(previous => ({ ...previous, [draft.id]: event.target.value })); update("draft"); }} /></label></div>
      <p role="status">Voorbeeldstatus: {({draft:"Concept",preview:"Voorbeeld bekeken",review:"Ter beoordeling",approved:"Goedgekeurd (simulatie)"})[state]}</p>
      <div className="yacht-market-actions"><button className="button button-outline" type="button" onClick={() => update("preview")}>Voorbeeld bekijken</button><button className="button button-outline" type="button" disabled={state !== "preview" || !validYear} onClick={() => update("review")}>Test beoordeling</button><button className="button button-outline" type="button" disabled={state !== "review"} onClick={() => update("approved")}>Test goedkeuring</button></div>
      {!validYear && <p>Het bouwjaar is nog niet geverifieerd. Er wordt geen publicatie-URL voorgesteld.</p>}
      {path && <p>Voorbeeld van de URL (geen openbare advertentie): <code style={{overflowWrap:"anywhere"}}>{path}</code></p>}
      {state !== "draft" && <ListingPresentation data={data} preview />}
    </section><p><Link className="text-link" href="/nl/dashboard/yachts">Open bestaande Yacht Management</Link></p>
  </main>;
}
