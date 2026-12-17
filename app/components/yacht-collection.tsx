import { Select } from "./ui-select";
import Link from "next/link";
import { Suspense } from "react";
import { ListingCards } from "./marketplace-cards";
import { YachtAnalytics } from "./yacht-analytics";
import { SaveMarketplace } from "./marketplace-account";
import { CatalogueFilters, RememberCatalogue, SortSelect } from "./catalogue-client";
import { filtersQuery, listingFilters, marketplacePath, materialName, money, vesselName, type Facets, type ListingCard, type SearchParams } from "../marketplace";
import { translate, type Locale } from "../i18n";
import { publicYachtData } from "../marketplace-public";
import "../yacht-market.css";
import { pwaBrandName } from "../navigation-brand";
import { Anchor, ArrowRight, Compass, Search, ShieldCheck, X } from "lucide-react";

type FacetsWithRanges = Facets & { total?: number; build_year?: { min: number; max: number }; loa_cm?: { min: number; max: number }; price: { currency: string; min?: number; max?: number; count?: number }[] };

export async function generateMetadata({ searchParams, locale = "nl" }: { searchParams: Promise<SearchParams>; locale?: Locale }) {
  const filtered = Object.values(await searchParams).some(value => !!value && (!Array.isArray(value) || value.length > 0));
  return {
    title: translate(locale, { nl: "Jachten te koop", en: "Yachts for sale", de: "Yachten zum Verkauf", fr: "Yachts à vendre" }),
    description: translate(locale, { nl: `Bekijk het actuele jachtaanbod van ${pwaBrandName}.`, en: `Browse the current yachts for sale at ${pwaBrandName}.`, de: `Entdecken Sie das aktuelle Yachtangebot von ${pwaBrandName}.`, fr: `Découvrez les yachts actuellement à vendre chez ${pwaBrandName}.` }),
    alternates: { canonical: marketplacePath(locale), languages: { nl: marketplacePath("nl"), en: marketplacePath("en"), de: marketplacePath("de"), fr: marketplacePath("fr"), "x-default": marketplacePath("nl") } },
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function YachtsPage({ searchParams, locale = "nl" }: { searchParams: Promise<SearchParams>; locale?: Locale }) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const marketplace = marketplacePath(locale);
  const input = await searchParams;
  const facets = await publicYachtData<FacetsWithRanges>("/filters");
  const values = facets.payload?.data;
  const filters = listingFilters(input);
  // Price filters and price sorting need one currency; use the only/first offered currency when none is chosen.
  const needsCurrency = filters.price_min != null || filters.price_max != null || String(filters.sort ?? "").startsWith("price");
  if (needsCurrency && !filters.currency && values?.price[0]?.currency) filters.currency = values.price[0].currency;
  const params = filtersQuery(filters);
  if (typeof input.cursor === "string") params.set("cursor", input.cursor);
  const list = await publicYachtData<ListingCard[]>("?" + params);
  const cards = list.payload?.data;
  const nextCursor = list.payload?.meta?.next_cursor, prevCursor = list.payload?.meta?.prev_cursor;
  const field = (key: string) => typeof input[key] === "string" ? input[key] as string : "";
  const hrefWith = (changes: Record<string, string | null>) => {
    const copy = new URLSearchParams();
    for (const [key, value] of Object.entries(input)) {
      if (key === "cursor") continue;
      if (Array.isArray(value)) value.forEach(item => copy.append(key, item));
      else if (value) copy.set(key, value);
    }
    for (const [key, value] of Object.entries(changes)) { if (value === null) copy.delete(key); else copy.set(key, value); }
    return marketplace + (copy.size ? "?" + copy : "");
  };
  const selectedType = (filters.vessel_type as string[] | undefined)?.[0] ?? "";
  const officeName = (slug: string) => values?.office?.find(option => option.value === slug)?.name ?? slug;
  const select = (key: "make" | "location" | "vessel_type" | "office" | "hull_material", title: string) => {
    const value = key === "vessel_type" ? selectedType : field(key);
    const options = values?.[key] ?? [];
    const display = (option: string) => key === "vessel_type" ? vesselName(option, locale) : key === "office" ? officeName(option) : key === "hull_material" ? materialName(option, locale) : option;
    return <label className="ym-field">{title}<Select name={key === "vessel_type" ? "vessel_type[]" : key} defaultValue={value || ""}>
      <option value="">{t("Alle", "All", "Alle", "Tous")}</option>
      {value && !options.some(option => option.value === value) && <option value={value}>{display(value)}</option>}
      {options.map(option => <option key={option.value} value={option.value}>{display(option.value)} ({option.count})</option>)}
    </Select></label>;
  };
  const range = (from: string, to: string, label: string, unit: string, step = "1", placeholders: [string, string] = ["", ""]) => <fieldset className="ym-range"><legend>{label}{unit && <span> ({unit})</span>}</legend>
    <input name={from} type="number" min={0} step={step} defaultValue={field(from)} placeholder={placeholders[0] || t("Min", "Min", "Min", "Min")} aria-label={`${label} ${t("vanaf", "from", "ab", "de")}`} />
    <span aria-hidden="true">–</span>
    <input name={to} type="number" min={0} step={step} defaultValue={field(to)} placeholder={placeholders[1] || t("Max", "Max", "Max", "Max")} aria-label={`${label} ${t("tot", "to", "bis", "à")}`} />
  </fieldset>;
  const currency = field("currency") || values?.price[0]?.currency || "EUR";
  const chips: { label: string; href: string }[] = [];
  if (field("q")) chips.push({ label: `“${field("q")}”`, href: hrefWith({ q: null }) });
  if (selectedType) chips.push({ label: vesselName(selectedType, locale), href: hrefWith({ "vessel_type[]": null }) });
  if (field("make")) chips.push({ label: field("make"), href: hrefWith({ make: null }) });
  if (field("location")) chips.push({ label: field("location"), href: hrefWith({ location: null }) });
  if (field("office")) chips.push({ label: officeName(field("office")), href: hrefWith({ office: null }) });
  if (field("hull_material")) chips.push({ label: materialName(field("hull_material"), locale), href: hrefWith({ hull_material: null }) });
  if (field("model")) chips.push({ label: field("model"), href: hrefWith({ model: null }) });
  if (field("min_amount") || field("max_amount")) chips.push({ label: `${field("min_amount") ? money(Number(field("min_amount")) * 100, currency, locale) : "0"} – ${field("max_amount") ? money(Number(field("max_amount")) * 100, currency, locale) : "∞"}`, href: hrefWith({ min_amount: null, max_amount: null }) });
  if (field("year_min") || field("year_max")) chips.push({ label: `${t("Bouwjaar", "Year", "Baujahr", "Année")} ${field("year_min") || "…"}–${field("year_max") || "…"}`, href: hrefWith({ year_min: null, year_max: null }) });
  if (field("min_metres") || field("max_metres")) chips.push({ label: `${field("min_metres") || "0"}–${field("max_metres") || "∞"} m`, href: hrefWith({ min_metres: null, max_metres: null }) });
  if (field("include_sold") === "1") chips.push({ label: t("Inclusief verkocht", "Including sold", "Inklusive verkauft", "Vendus inclus"), href: hrefWith({ include_sold: null }) });
  const sortOptions: [string, string][] = [["newest", t("Nieuwste eerst", "Newest first", "Neueste zuerst", "Plus récents")], ["price_asc", t("Prijs laag–hoog", "Price low–high", "Preis aufsteigend", "Prix croissant")], ["price_desc", t("Prijs hoog–laag", "Price high–low", "Preis absteigend", "Prix décroissant")], ["year_desc", t("Bouwjaar (nieuwste)", "Build year (newest)", "Baujahr (neueste)", "Année (plus récente)")], ["length_desc", t("Lengte (grootste)", "Length (longest)", "Länge (größte)", "Longueur (plus grande)")]];
  // meta.total is the full filtered result size; older APIs only give the page, shown as "N+".
  const matched = list.payload?.meta?.total;
  const count = matched ?? cards?.length ?? 0;
  const exact = matched != null || !nextCursor;
  const countText = `${count}${exact ? "" : "+"} ${count === 1 && exact ? t("jacht", "yacht", "Yacht", "yacht") : t("jachten", "yachts", "Yachten", "yachts")}`;
  const total = values?.total;
  return <main id="inhoud" className="ym-page">
    <Suspense fallback={null}><RememberCatalogue locale={locale} /></Suspense>
    <header className="ym-hero">
      <div className="ym-hero-media" aria-hidden="true"><img src="/images/hero-sailing.webp" alt="" width={1600} height={900} /></div>
      <div className="ym-shell ym-hero-inner">
        <p className="ym-kicker"><Compass size={15} aria-hidden="true" />{pwaBrandName} · {t("De jachtcollectie", "The yacht collection", "Die Yachtkollektion", "La collection")}</p>
        <h1 className="ym-display">{t("Vind jouw volgende", "Find your next", "Finden Sie Ihre nächste", "Trouvez votre prochain")} <em>{t("jacht.", "yacht.", "Yacht.", "yacht.")}</em></h1>
        <p className="ym-hero-lead">{t("Zorgvuldig gecontroleerde advertenties, begeleid door gecertificeerde makelaars. Vrij te bekijken, zonder account.", "Carefully checked listings, guided by certified brokers. Free to browse, no account needed.", "Sorgfältig geprüfte Inserate, begleitet von zertifizierten Maklern. Frei zugänglich, ohne Konto.", "Des annonces soigneusement vérifiées, accompagnées par des courtiers certifiés. Consultation libre, sans compte.")}</p>
        <form key={"hero:" + JSON.stringify(filters)} className="ym-hero-search" action={marketplace} role="search">
          <label className="ym-hero-field ym-hero-field-wide"><span>{t("Merk of model", "Make or model", "Marke oder Modell", "Marque ou modèle")}</span><input name="q" type="search" minLength={2} maxLength={80} defaultValue={field("q")} placeholder={t("Bijvoorbeeld Sealord", "e.g. Sealord", "z. B. Sealord", "p. ex. Sealord")} /></label>
          <label className="ym-hero-field"><span>{t("Type", "Type", "Typ", "Type")}</span><Select name="vessel_type[]" defaultValue={selectedType}><option value="">{t("Alle types", "All types", "Alle Typen", "Tous les types")}</option>{(values?.vessel_type ?? []).map(option => <option key={option.value} value={option.value}>{vesselName(option.value, locale)}</option>)}</Select></label>
          <label className="ym-hero-field"><span>{t("Max. prijs", "Max. price", "Max. Preis", "Prix max.")}</span><input name="max_amount" type="number" min={0} step="1000" inputMode="numeric" defaultValue={field("max_amount")} placeholder={currency} /></label>
          <label className="ym-hero-field"><span>{t("Locatie", "Location", "Standort", "Emplacement")}</span><Select name="location" defaultValue={field("location")}><option value="">{t("Overal", "Anywhere", "Überall", "Partout")}</option>{(values?.location ?? []).map(option => <option key={option.value} value={option.value}>{option.value}</option>)}</Select></label>
          <button type="submit" className="ym-btn ym-btn-primary"><Search size={16} aria-hidden="true" />{t("Zoeken", "Search", "Suchen", "Rechercher")}</button>
        </form>
        {(values?.vessel_type?.length ?? 0) > 0 && <nav className="ym-type-chips" aria-label={t("Snel filteren op type", "Quick filter by type", "Schnellfilter nach Typ", "Filtre rapide par type")}>
          <Link href={hrefWith({ "vessel_type[]": null })} aria-current={!selectedType ? "true" : undefined}>{t("Alles", "All", "Alle", "Tous")}{total != null && <span>{total}</span>}</Link>
          {values!.vessel_type.map(option => <Link key={option.value} href={hrefWith({ "vessel_type[]": option.value })} aria-current={selectedType === option.value ? "true" : undefined}>{vesselName(option.value, locale)}<span>{option.count}</span></Link>)}
        </nav>}
      </div>
    </header>

    <section className="ym-shell yacht-market ym-catalogue">
      <CatalogueFilters locale={locale} active={chips.length}>
        <form key={"filters:" + JSON.stringify(filters)} className="ym-filter-form" action={marketplace}>
          <label className="ym-field">{t("Zoeken", "Search", "Suchen", "Rechercher")}<input name="q" type="search" minLength={2} maxLength={80} defaultValue={field("q")} placeholder={t("Merk of model", "Make or model", "Marke oder Modell", "Marque ou modèle")} /></label>
          {select("vessel_type", t("Type", "Type", "Typ", "Type"))}
          {select("make", t("Merk", "Make", "Marke", "Marque"))}
          {select("location", t("Locatie", "Location", "Standort", "Emplacement"))}
          {(values?.office?.length ?? 0) > 0 && select("office", t("Vestiging", "Office", "Standort (Büro)", "Agence"))}
          {(values?.hull_material?.length ?? 0) > 0 && select("hull_material", t("Rompmateriaal", "Hull material", "Rumpfmaterial", "Matériau de coque"))}
          {range("min_amount", "max_amount", t("Prijs", "Price", "Preis", "Prix"), currency, "1000")}
          <label className="ym-field">{t("Valuta", "Currency", "Währung", "Devise")}<Select name="currency" defaultValue={field("currency")}>
            <option value="">{t("Alle valuta", "All currencies", "Alle Währungen", "Toutes devises")}</option>
            {Array.from(new Set(["EUR", "GBP", "USD", "CHF", ...(values?.price.map(x => x.currency) ?? [])])).map(code => <option key={code}>{code}</option>)}
          </Select></label>
          {range("year_min", "year_max", t("Bouwjaar", "Build year", "Baujahr", "Année"), "", "1", [String(values?.build_year?.min ?? ""), String(values?.build_year?.max ?? "")])}
          {range("min_metres", "max_metres", t("Lengte", "Length", "Länge", "Longueur"), "m", "0.1", [values?.loa_cm ? String(Math.floor(values.loa_cm.min / 100)) : "", values?.loa_cm ? String(Math.ceil(values.loa_cm.max / 100)) : ""])}
          <label className="ym-check"><input name="include_sold" type="checkbox" value="1" defaultChecked={field("include_sold") === "1"} /> {t("Ook verkochte jachten tonen", "Also show sold yachts", "Auch verkaufte Yachten anzeigen", "Afficher aussi les yachts vendus")}</label>
          {field("sort") && <input type="hidden" name="sort" value={field("sort")} />}
          <div className="ym-filter-actions"><button className="ym-btn ym-btn-primary">{t("Toon resultaten", "Show results", "Ergebnisse anzeigen", "Voir les résultats")}</button><Link href={marketplace} className="ym-link">{t("Wis filters", "Clear filters", "Filter zurücksetzen", "Effacer les filtres")}</Link></div>
        </form>
        <div className="ym-seller-note"><Anchor size={22} aria-hidden="true" /><h2>{t("Jouw jacht verkopen?", "Selling your yacht?", "Ihre Yacht verkaufen?", "Vous vendez votre yacht ?")}</h2><p>{t("Begin met een paar gegevens. Wij helpen je met de volgende stap.", "Start with a few details. We will help you with the next step.", "Beginnen Sie mit ein paar Angaben. Wir helfen Ihnen beim nächsten Schritt.", "Commencez par quelques informations. Nous vous aidons pour la suite.")}</p><Link href={`/${locale}/signup/seller`} className="ym-link">{t("Start je verkoop", "Start selling", "Verkauf starten", "Commencer la vente")} <ArrowRight size={14} aria-hidden="true" /></Link></div>
      </CatalogueFilters>

      <div className="ym-results">
        <div className="ym-toolbar">
          <div><h2 className="ym-results-title">{t("Jachten te koop", "Yachts for sale", "Yachten zum Verkauf", "Yachts à vendre")}</h2>{cards && <p className="ym-results-count" role="status">{countText}{matched == null && (prevCursor || nextCursor) ? ` ${t("op deze pagina", "on this page", "auf dieser Seite", "sur cette page")}` : ""}</p>}</div>
          <Suspense fallback={null}><SortSelect locale={locale} value={field("sort") || "newest"} options={sortOptions} /></Suspense>
        </div>
        {chips.length > 0 && <div className="ym-chips" aria-label={t("Actieve filters", "Active filters", "Aktive Filter", "Filtres actifs")}>
          {chips.map(chip => <Link key={chip.label} href={chip.href} className="ym-chip" aria-label={`${t("Verwijder filter", "Remove filter", "Filter entfernen", "Retirer le filtre")}: ${chip.label}`}>{chip.label}<X size={13} aria-hidden="true" /></Link>)}
          <Link href={marketplace} className="ym-link ym-chips-clear">{t("Alles wissen", "Clear all", "Alle löschen", "Tout effacer")}</Link>
        </div>}
        {cards ? <>
          {cards.length ? <ListingCards listings={cards} locale={locale} /> : <div className="ym-empty"><YachtAnalytics count={0} /><span className="ym-empty-icon"><Anchor size={26} aria-hidden="true" /></span><h3>{t("Geen jachten gevonden", "No yachts found", "Keine Yachten gefunden", "Aucun yacht trouvé")}</h3><p>{t("Er zijn geen jachten die aan al je filters voldoen. Verruim je zoekopdracht of bekijk het volledige aanbod.", "No yachts match all of your filters. Widen your search or view the full collection.", "Keine Yacht entspricht allen Filtern. Erweitern Sie Ihre Suche oder sehen Sie das gesamte Angebot.", "Aucun yacht ne correspond à tous vos filtres. Élargissez votre recherche ou consultez toute la collection.")}</p><Link href={marketplace} className="ym-btn ym-btn-primary">{t("Bekijk alle jachten", "View all yachts", "Alle Yachten ansehen", "Voir tous les yachts")}</Link></div>}
          {(prevCursor || nextCursor) && <nav className="ym-pager" aria-label={t("Pagina’s", "Pages", "Seiten", "Pages")}>
            {prevCursor ? <Link className="ym-btn ym-btn-ghost" href={hrefWith({ cursor: prevCursor })}>{t("Vorige", "Previous", "Zurück", "Précédent")}</Link> : <span />}
            {nextCursor && <Link className="ym-btn ym-btn-ghost" href={hrefWith({ cursor: nextCursor })}>{t("Volgende", "Next", "Weiter", "Suivant")}</Link>}
          </nav>}
          <details className="ym-save"><summary>{t("Favorieten en zoekopdracht bewaren", "Save favourites and searches", "Favoriten und Suche speichern", "Enregistrer favoris et recherches")}</summary><SaveMarketplace filters={filters} locale={locale} /></details>
        </> : <div role="alert" className="ym-empty"><h3>{t("We kunnen het aanbod niet laden", "We cannot load the listings", "Das Angebot kann nicht geladen werden", "Impossible de charger les annonces")}</h3><p>{list.status === 422 ? t("Controleer de filters. Kies een valuta bij een prijsfilter of als je op prijs sorteert.", "Check the filters. Choose a currency when filtering or sorting by price.", "Prüfen Sie die Filter. Wählen Sie eine Währung, wenn Sie nach Preis filtern oder sortieren.", "Vérifiez les filtres. Choisissez une devise pour filtrer ou trier par prix.") : t("Het aanbod is tijdelijk niet beschikbaar.", "The listings are temporarily unavailable.", "Das Angebot ist vorübergehend nicht verfügbar.", "Les annonces sont temporairement indisponibles.")}</p>
          <Link className="ym-btn ym-btn-ghost" href={marketplace}>{t("Opnieuw proberen", "Try again", "Erneut versuchen", "Réessayer")}</Link></div>}
        <p className="ym-assurance"><ShieldCheck size={16} aria-hidden="true" />{t("Elke advertentie wordt gecontroleerd door een Schepenkring-makelaar voordat ze online komt.", "Every listing is checked by a Schepenkring broker before it goes live.", "Jedes Inserat wird vor der Veröffentlichung von einem Schepenkring-Makler geprüft.", "Chaque annonce est vérifiée par un courtier Schepenkring avant sa mise en ligne.")}</p>
      </div>
    </section>
  </main>;
}
