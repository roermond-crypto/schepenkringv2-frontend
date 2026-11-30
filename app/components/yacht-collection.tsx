import Link from "next/link";
import {FilterPanel} from "./filter-panel";
import { ListingCards } from "./marketplace-cards";
import { YachtAnalytics } from "./yacht-analytics";
import { SaveMarketplace } from "./marketplace-account";
import { filtersQuery, listingFilters, marketplacePath, vesselName, type Facets, type ListingCard, type SearchParams } from "../marketplace";
import { translate, type Locale } from "../i18n";
import { publicYachtData } from "../marketplace-public";
import "../yacht-market.css";
import { pwaBrandName } from "../navigation-brand";
import { Anchor, ShieldCheck } from "lucide-react";

export async function generateMetadata({ searchParams, locale = "nl" }: { searchParams: Promise<SearchParams>; locale?: Locale }) {
  const filtered = Object.values(await searchParams).some(value => !!value && (!Array.isArray(value) || value.length > 0));
  return {
    title: translate(locale, { nl: "Jachten te koop", en: "Yachts for sale", de: "Yachten zum Verkauf" }),
    description: translate(locale, { nl: `Bekijk het actuele jachtaanbod van ${pwaBrandName}.`, en: `Browse the current yachts for sale at ${pwaBrandName}.`, de: `Entdecken Sie das aktuelle Yachtangebot von ${pwaBrandName}.` }),
    alternates: { canonical: marketplacePath(locale), languages: { nl: marketplacePath("nl"), en: marketplacePath("en"), de: marketplacePath("de"), "x-default": marketplacePath("nl") } },
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function YachtsPage({ searchParams, locale = "nl" }: { searchParams: Promise<SearchParams>; locale?: Locale }) {
  const t = (nl: string, en: string, de: string) => translate(locale, { nl, en, de });
  const marketplace = marketplacePath(locale);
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
    const display = (option: string) => key === "vessel_type" ? vesselName(option, locale) : option;
    return <label>{title}<select name={key === "vessel_type" ? "vessel_type[]" : key} defaultValue={value || ""}>
      <option value="">{t("Alles", "All", "Alle")}</option>
      {value && !options.some(option => option.value === value) && <option value={value}>{display(value)}</option>}
      {options.map(option => <option key={option.value} value={option.value}>{display(option.value)} ({option.count})</option>)}
    </select></label>;
  };
  const bounds = (key: string, label: string, step = "1") => <label key={key}>{label}<input name={key} type="number" min={0} step={step} defaultValue={field(key)} /></label>;
  return <main id="inhoud" className="reference-home reference-interior">
    <section className="reference-width yacht-market">
      <header className="market-hero">
        <div><p className="eyebrow">{pwaBrandName} · {t("De jachtcollectie", "The yacht collection", "Die Yachtkollektion")}</p><h1>{t("Een nieuw hoofdstuk.", "A new chapter.", "Ein neues Kapitel.")}<br /><em>{t("Op het water.", "On the water.", "Auf dem Wasser.")}</em></h1>
        <p>{t("Vind jouw volgende jacht. Ontdek het aanbod, vergelijk de details en neem direct contact op.", "Find your next yacht. Explore the collection, compare the details and get in touch directly.", "Finden Sie Ihre nächste Yacht. Entdecken Sie das Angebot, vergleichen Sie die Details und nehmen Sie direkt Kontakt auf.")}</p>
        <div className="market-assurance"><ShieldCheck size={19} aria-hidden="true" /> {t("Vrij te bekijken, persoonlijk begeleid", "Free to browse, personally guided", "Frei zugänglich, persönlich begleitet")}</div></div>
        <img src="/images/hero-sailing.webp" alt={t("Zeiljacht op open water", "Sailing yacht on open water", "Segelyacht auf offenem Wasser")} width={800} height={600} />
      </header>
      <div className="market-layout"><aside className="market-filter-panel">
      <FilterPanel locale={locale} title={t("Vind jouw jacht", "Find your yacht", "Finden Sie Ihre Yacht")}><form className="yacht-market-filters" action={marketplace}>
        <label>{t("Zoeken", "Search", "Suchen")}<input name="q" type="search" minLength={2} maxLength={80} defaultValue={field("q")} placeholder={t("Bijvoorbeeld: Smelne", "For example: Smelne", "Zum Beispiel: Smelne")} /></label>
        {select("vessel_type", t("Type", "Type", "Typ"))}{select("make", t("Merk", "Make", "Marke"))}{select("location", t("Regio", "Region", "Region"))}
        <label>{t("Sorteren", "Sort", "Sortieren")}<select name="sort" defaultValue={field("sort") || "newest"}>
          <option value="newest">{t("Nieuwste eerst", "Newest first", "Neueste zuerst")}</option><option value="price_asc">{t("Prijs laag–hoog", "Price low–high", "Preis aufsteigend")}</option><option value="price_desc">{t("Prijs hoog–laag", "Price high–low", "Preis absteigend")}</option>
          <option value="year_desc">{t("Bouwjaar", "Build year", "Baujahr")}</option><option value="length_desc">{t("Lengte", "Length", "Länge")}</option>
        </select></label>
        <label>{t("Valuta", "Currency", "Währung")}<select name="currency" defaultValue={field("currency")}>
          <option value="">{t("Alle valuta", "All currencies", "Alle Währungen")}</option>
          {Array.from(new Set(["EUR", "GBP", "USD", "CHF", ...(values?.price.map(x => x.currency) ?? [])])).map(currency => <option key={currency}>{currency}</option>)}
        </select></label>
        <details className="yacht-market-more" open={["year_min","year_max","length_min_cm","length_max_cm","price_min","price_max","include_sold"].some(key => !!filters[key])}>
          <summary>{t("Meer filters", "More filters", "Weitere Filter")}</summary><div className="yacht-market-filters">
          {bounds("year_min", t("Bouwjaar vanaf", "Build year from", "Baujahr ab"))}{bounds("year_max", t("Bouwjaar tot", "Build year to", "Baujahr bis"))}
          {bounds("min_metres", t("Lengte vanaf (m)", "Length from (m)", "Länge ab (m)"), "0.01")}{bounds("max_metres", t("Lengte tot (m)", "Length to (m)", "Länge bis (m)"), "0.01")}
          {bounds("min_amount", t("Prijs vanaf", "Price from", "Preis ab"), "0.01")}{bounds("max_amount", t("Prijs tot", "Price to", "Preis bis"), "0.01")}
          <label className="yacht-market-check"><input name="include_sold" type="checkbox" value="1" defaultChecked={field("include_sold") === "1"} /> {t("Ook verkochte jachten tonen", "Also show sold yachts", "Auch verkaufte Yachten anzeigen")}</label></div>
        </details>
        <div className="yacht-market-actions"><button className="button button-primary">{t("Zoeken", "Search", "Suchen")}</button><Link href={marketplace} className="text-link">{t("Wis filters", "Clear filters", "Filter zurücksetzen")}</Link></div>
      </form></FilterPanel>
      <div className="market-seller-note"><Anchor size={25} aria-hidden="true" /><h3>{t("Jouw jacht verkopen?", "Selling your yacht?", "Ihre Yacht verkaufen?")}</h3><p>{t("Begin met een paar gegevens. Wij helpen je met de volgende stap.", "Start with a few details. We will help you with the next step.", "Beginnen Sie mit ein paar Angaben. Wir helfen Ihnen beim nächsten Schritt.")}</p><Link href={`/${locale}/signup/seller`} className="text-link">{t("Start je verkoop", "Start selling", "Verkauf starten")}</Link></div>
      </aside><div className="market-results">
      <div className="market-results-heading"><div><p className="eyebrow">{t("Ontdek het aanbod", "Explore the collection", "Angebot entdecken")}</p><h2>{t("Jachten te koop", "Yachts for sale", "Yachten zum Verkauf")}</h2></div><span>{cards ? `${cards.length} ${cards.length === 1 ? t("jacht", "yacht", "Yacht") : t("jachten", "yachts", "Yachten")} ${t("op deze pagina", "on this page", "auf dieser Seite")}` : t("Actueel aanbod", "Current listings", "Aktuelles Angebot")}</span></div>
      {cards ? <><details className="market-save"><summary>{t("Favorieten en zoekopdracht bewaren", "Save favourites and searches", "Favoriten und Suche speichern")}</summary><SaveMarketplace filters={filters} locale={locale} /></details>
        {cards.length ? <ListingCards listings={cards} locale={locale} /> : <div className="market-state"><YachtAnalytics count={0} /><Anchor size={36} aria-hidden="true" /><h3>{t("Even een andere koers", "Time for a different course", "Zeit für einen neuen Kurs")}</h3><p>{t("Geen jachten gevonden. Pas je filters aan of bekijk later opnieuw het aanbod.", "No yachts found. Adjust your filters or check back later.", "Keine Yachten gefunden. Passen Sie Ihre Filter an oder schauen Sie später wieder vorbei.")}</p><Link href={marketplace} className="button button-outline">{t("Bekijk alle jachten", "View all yachts", "Alle Yachten ansehen")}</Link></div>}
        <nav className="yacht-market-actions" aria-label={t("Pagina’s", "Pages", "Seiten")}>
          {list.payload?.meta?.prev_cursor && <Link className="button button-outline" href={pageLink(list.payload.meta.prev_cursor)}>{t("Vorige", "Previous", "Zurück")}</Link>}
          {list.payload?.meta?.next_cursor && <Link className="button button-outline" href={pageLink(list.payload.meta.next_cursor)}>{t("Volgende", "Next", "Weiter")}</Link>}
        </nav></> : <div role="alert" className="market-state"><h3>{t("We kunnen het aanbod niet laden", "We cannot load the listings", "Das Angebot kann nicht geladen werden")}</h3><p>{list.status === 422 ? t("Controleer de filters. Kies een valuta bij een prijsfilter of als je op prijs sorteert.", "Check the filters. Choose a currency when filtering or sorting by price.", "Prüfen Sie die Filter. Wählen Sie eine Währung, wenn Sie nach Preis filtern oder sortieren.") : t("Het aanbod is tijdelijk niet beschikbaar.", "The listings are temporarily unavailable.", "Das Angebot ist vorübergehend nicht verfügbar.")}</p>
          <Link className="text-link" href={marketplace}>{t("Opnieuw bekijken", "Try again", "Erneut ansehen")}</Link></div>}
      </div></div>
    </section>
  </main>;
}
