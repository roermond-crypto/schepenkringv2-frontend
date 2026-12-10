"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "../i18n";

const copy = {
  nl: { type: "Type boot", make: "Merk", budget: "Budget", place: "Ligplaats", office: "Vestiging", length: "Lengte", any: "Alle", upTo: "tot", show: "Toon {n} boten", search: "Zoeken" },
  en: { type: "Boat type", make: "Make", budget: "Budget", place: "Location", office: "Office", length: "Length", any: "Any", upTo: "up to", show: "Show {n} boats", search: "Search" },
  de: { type: "Bootstyp", make: "Marke", budget: "Budget", place: "Liegeplatz", office: "Standort", length: "Länge", any: "Alle", upTo: "bis", show: "{n} Boote anzeigen", search: "Suchen" },
  fr: { type: "Type de bateau", make: "Marque", budget: "Budget", place: "Emplacement", office: "Agence", length: "Longueur", any: "Tous", upTo: "jusqu’à", show: "Voir {n} bateaux", search: "Rechercher" },
} as const;

type Option = { value: string; label: string; count?: number };

/**
 * Hero search: GET to the catalogue with the catalogue's own filter names. The button count is the API's own total for the
 * chosen filters (GET /public/listings/filters, same filters as the list), so it always matches the results page.
 * Office replaces the free-text harbour location once the API offers public offices.
 */
export function SkHomeSearch({ locale, total, types, makes, places, offices = [] }: { locale: Locale; total: number; types: Option[]; makes: string[]; places: string[]; offices?: Option[] }) {
  const c = copy[locale];
  const [type, setType] = useState("");
  const [shown, setShown] = useState<number | undefined>(total || undefined);
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<number>(undefined);
  const euro = (value: number) => new Intl.NumberFormat(locale === "en" ? "en-GB" : locale + "-" + (locale === "nl" ? "NL" : locale.toUpperCase()), { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);
  function recount() {
    const values = new FormData(form.current ?? undefined);
    const params = new URLSearchParams();
    const get = (key: string) => String(values.get(key) ?? "");
    if (get("vessel_type[]")) params.append("vessel_type[]", get("vessel_type[]"));
    if (get("make")) params.set("make", get("make"));
    if (get("office")) params.set("office", get("office"));
    if (get("location")) params.set("location", get("location"));
    if (get("max_amount")) { params.set("price_max", String(Number(get("max_amount")) * 100)); params.set("currency", "EUR"); }
    if (get("max_metres")) params.set("length_max_cm", String(Number(get("max_metres")) * 100));
    window.clearTimeout(timer.current);
    if (!params.size) { setShown(total || undefined); return; }
    setShown(undefined);
    timer.current = window.setTimeout(() => {
      fetch("/api/v1/public/listings/filters?" + params, { headers: { Accept: "application/json" } })
        .then(response => response.ok ? response.json() : undefined).then(body => setShown(typeof body?.data?.total === "number" ? body.data.total : undefined)).catch(() => setShown(undefined));
    }, 250);
  }
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const label = shown != null ? c.show.replace("{n}", String(shown)) : c.search;
  return <form ref={form} action={`/${locale}/yachts`} role="search" aria-label={c.search} onChange={recount}>
    <label><span>{c.type}</span><select name="vessel_type[]" value={type} onChange={event => setType(event.target.value)}><option value="">{c.any}</option>{types.map(item => <option key={item.value} value={item.value}>{item.label}{item.count != null ? ` (${item.count})` : ""}</option>)}</select></label>
    <label><span>{c.make}</span><select name="make" defaultValue=""><option value="">{c.any}</option>{makes.map(item => <option key={item}>{item}</option>)}</select></label>
    <label><span>{c.budget}</span><select name="max_amount" defaultValue=""><option value="">{c.any}</option>{[20_000, 40_000, 70_000, 100_000, 130_000, 250_000, 500_000].map(value => <option key={value} value={value}>{c.upTo} {euro(value)}</option>)}</select></label>
    <label><span>{c.length}</span><select name="max_metres" defaultValue=""><option value="">{c.any}</option>{[8, 10, 12, 14, 18].map(value => <option key={value} value={value}>{c.upTo} {value} m</option>)}</select></label>
    {offices.length ? <label><span>{c.office}</span><select name="office" defaultValue=""><option value="">{c.any}</option>{offices.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      : <label><span>{c.place}</span><select name="location" defaultValue=""><option value="">{c.any}</option>{places.map(item => <option key={item}>{item}</option>)}</select></label>}
    <input type="hidden" name="currency" value="EUR" />
    <button className="sk-search-go" type="submit" aria-label={label} title={label}><Search size={24} aria-hidden="true" /></button>
  </form>;
}
