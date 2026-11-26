import Link from "next/link";
import {FilterPanel} from "../../components/filter-panel";
import { ListingCards } from "../../components/marketplace-cards";
import { YachtAnalytics } from "../../components/yacht-analytics";
import { SaveMarketplace } from "../../components/marketplace-account";
import { filtersQuery, listingFilters, marketplace, vesselName, type Facets, type ListingCard, type SearchParams } from "../../marketplace";
import { publicYachtData } from "../../marketplace-public";
import "../yacht-market.css";
import { pwaBrandName } from "../../navigation-brand";
import { Anchor, ShieldCheck } from "lucide-react";

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const filtered = Object.values(await searchParams).some(value => !!value && (!Array.isArray(value) || value.length > 0));
  return { title: "Jachten te koop", description: `Bekijk het actuele jachtaanbod van ${pwaBrandName}.`, alternates: { canonical: marketplace }, ...(filtered ? { robots: { index: false, follow: true } } : {}) };
}

export default async function YachtsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const input = await searchParams;
  const filters = listingFilters(input);
  const params = filtersQuery(filters);
  if (typeof input.cursor === "string") params.set("cursor", input.cursor);
  const [list, facets] = await Promise.all([
    publicYachtData<ListingCard[]>("?" + params),
    publicYachtData<Facets>("/filters"),
  ]);
  const values = facets.payload?.data;
  const cards = list.payload?.data;
  const field = (key: string) => typeof input[key] === "string" ? input[key] : "";
  const pageLink = (cursor: string) => {
    const copy = new URLSearchParams();
    for (const [key, value] of Object.entries(input)) {
      if (Array.isArray(value)) value.forEach(item => copy.append(key, item));
      else if (value) copy.set(key, value);
    }
    copy.set("cursor", cursor);
    return marketplace + "?" + copy;
  };
  const select = (key: "make" | "location" | "vessel_type", title: string) => {
    const value = key === "vessel_type" ? (filters.vessel_type as string[] | undefined)?.[0] : field(key);
    const options = values?.[key] ?? [];
    const display = (option: string) => key === "vessel_type" ? vesselName(option) : option;
    return <label>{title}<select name={key === "vessel_type" ? "vessel_type[]" : key} defaultValue={value || ""}>
      <option value="">Alles</option>
      {value && !options.some(option => option.value === value) && <option value={value}>{display(value)}</option>}
      {options.map(option => <option key={option.value} value={option.value}>{display(option.value)} ({option.count})</option>)}
    </select></label>;
  };
  const bounds = (key: string, label: string, step = "1") => <label key={key}>{label}<input name={key} type="number" min={0} step={step} defaultValue={field(key)} /></label>;
  return <main id="inhoud" className="reference-home reference-interior">
    <section className="reference-width yacht-market">
      <header className="market-hero">
        <div><p className="eyebrow">{pwaBrandName} · De jachtcollectie</p><h1>Een nieuw hoofdstuk.<br /><em>Op het water.</em></h1>
        <p>Vind jouw volgende jacht. Ontdek het aanbod, vergelijk de details en neem direct contact op.</p>
        <div className="market-assurance"><ShieldCheck size={19} aria-hidden="true" /> Vrij te bekijken, persoonlijk begeleid</div></div>
        <img src="/images/hero-sailing.webp" alt="Zeiljacht op open water" width={800} height={600} />
      </header>
      <div className="market-layout"><aside className="market-filter-panel">
      <FilterPanel locale="nl" title="Vind jouw jacht"><form className="yacht-market-filters" action={marketplace}>
        <label>Zoeken<input name="q" type="search" minLength={2} maxLength={80} defaultValue={field("q")} placeholder="Bijvoorbeeld: Smelne" /></label>
        {select("vessel_type", "Type")}{select("make", "Merk")}{select("location", "Regio")}
        <label>Sorteren<select name="sort" defaultValue={field("sort") || "newest"}>
          <option value="newest">Nieuwste eerst</option><option value="price_asc">Prijs laag–hoog</option><option value="price_desc">Prijs hoog–laag</option>
          <option value="year_desc">Bouwjaar</option><option value="length_desc">Lengte</option>
        </select></label>
        <label>Valuta<select name="currency" defaultValue={field("currency")}>
          <option value="">Alle valuta</option>
          {Array.from(new Set(["EUR", "GBP", "USD", "CHF", ...(values?.price.map(x => x.currency) ?? [])])).map(currency => <option key={currency}>{currency}</option>)}
        </select></label>
        <details className="yacht-market-more" open={["year_min","year_max","length_min_cm","length_max_cm","price_min","price_max","include_sold"].some(key => !!filters[key])}>
          <summary>Meer filters</summary><div className="yacht-market-filters">
          {bounds("year_min", "Bouwjaar vanaf")}{bounds("year_max", "Bouwjaar tot")}
          {bounds("min_metres", "Lengte vanaf (m)", "0.01")}{bounds("max_metres", "Lengte tot (m)", "0.01")}
          {bounds("min_amount", "Prijs vanaf", "0.01")}{bounds("max_amount", "Prijs tot", "0.01")}
          <label className="yacht-market-check"><input name="include_sold" type="checkbox" value="1" defaultChecked={field("include_sold") === "1"} /> Ook verkochte jachten tonen</label></div>
        </details>
        <div className="yacht-market-actions"><button className="button button-primary">Zoeken</button><Link href={marketplace} className="text-link">Wis filters</Link></div>
      </form></FilterPanel>
      <div className="market-seller-note"><Anchor size={25} aria-hidden="true" /><h3>Jouw jacht verkopen?</h3><p>Begin met een paar gegevens. Wij helpen je met de volgende stap.</p><Link href="/nl/signup/seller" className="text-link">Start je verkoop</Link></div>
      </aside><div className="market-results">
      <div className="market-results-heading"><div><p className="eyebrow">Ontdek het aanbod</p><h2>Jachten te koop</h2></div><span>{cards ? `${cards.length} ${cards.length === 1 ? "jacht" : "jachten"} op deze pagina` : "Actueel aanbod"}</span></div>
      {cards ? <><details className="market-save"><summary>Favorieten en zoekopdracht bewaren</summary><SaveMarketplace filters={filters} /></details>
        {cards.length ? <ListingCards listings={cards} /> : <div className="market-state"><YachtAnalytics count={0} /><Anchor size={36} aria-hidden="true" /><h3>Even een andere koers</h3><p>Geen jachten gevonden. Pas je filters aan of bekijk later opnieuw het aanbod.</p><Link href={marketplace} className="button button-outline">Bekijk alle jachten</Link></div>}
        <nav className="yacht-market-actions" aria-label="Pagina’s">
          {list.payload?.meta?.prev_cursor && <Link className="button button-outline" href={pageLink(list.payload.meta.prev_cursor)}>Vorige</Link>}
          {list.payload?.meta?.next_cursor && <Link className="button button-outline" href={pageLink(list.payload.meta.next_cursor)}>Volgende</Link>}
        </nav></> : <div role="alert" className="market-state"><h3>We kunnen het aanbod niet laden</h3><p>{list.status === 422 ? "Controleer de filters. Kies een valuta bij een prijsfilter of als je op prijs sorteert." : "Het aanbod is tijdelijk niet beschikbaar."}</p>
          <Link className="text-link" href={marketplace}>Opnieuw bekijken</Link></div>}
      </div></div>
    </section>
  </main>;
}
