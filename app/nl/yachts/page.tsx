import Link from "next/link";
import { ListingCards } from "../../components/marketplace-cards";
import { SaveMarketplace } from "../../components/marketplace-account";
import { filtersQuery, listingFilters, marketplace, vesselName, type Facets, type ListingCard, type SearchParams } from "../../marketplace";
import { publicYachtData } from "../../marketplace-public";
import "../yacht-market.css";

export const metadata = { title: "Jachten te koop", description: "Bekijk het actuele jachtaanbod van NauticSecure.", alternates: { canonical: marketplace } };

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
      <p className="eyebrow">NauticSecure · Jachten</p><h1>Vind jouw volgende jacht</h1>
      <p>Bekijk het actuele aanbod en vergelijk jachten op uitvoering, afmetingen en prijs.</p>
      <form className="yacht-market-filters" action={marketplace}>
        <label>Zoeken<input name="q" type="search" maxLength={100} defaultValue={field("q")} placeholder="Bijvoorbeeld: Smelne" /></label>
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
      </form>
      {cards ? <><SaveMarketplace filters={filters} />
        {cards.length ? <ListingCards listings={cards} /> : <p>Geen jachten gevonden. Pas je filters aan of bekijk later opnieuw het aanbod.</p>}
        <nav className="yacht-market-actions" aria-label="Pagina’s">
          {list.payload?.meta?.prev_cursor && <Link className="button button-outline" href={pageLink(list.payload.meta.prev_cursor)}>Vorige</Link>}
          {list.payload?.meta?.next_cursor && <Link className="button button-outline" href={pageLink(list.payload.meta.next_cursor)}>Volgende</Link>}
        </nav></> : <div role="alert"><p>{list.status === 422 ? "Controleer de filters. Kies een valuta bij een prijsfilter of als je op prijs sorteert." : "Het aanbod is tijdelijk niet beschikbaar."}</p>
          <Link className="text-link" href={marketplace}>Opnieuw bekijken</Link></div>}
    </section>
  </main>;
}
