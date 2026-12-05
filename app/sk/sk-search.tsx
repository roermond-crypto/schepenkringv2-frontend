"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import type { Locale } from "../i18n";

const copy = {
  nl: { type: "Type boot", make: "Merk", budget: "Budget", place: "Ligplaats", length: "Lengte", any: "Alle", upTo: "tot", show: "Toon {n} boten", search: "Zoeken" },
  en: { type: "Boat type", make: "Make", budget: "Budget", place: "Location", length: "Length", any: "Any", upTo: "up to", show: "Show {n} boats", search: "Search" },
  de: { type: "Bootstyp", make: "Marke", budget: "Budget", place: "Liegeplatz", length: "Länge", any: "Alle", upTo: "bis", show: "{n} Boote anzeigen", search: "Suchen" },
  fr: { type: "Type de bateau", make: "Marque", budget: "Budget", place: "Emplacement", length: "Longueur", any: "Tous", upTo: "jusqu’à", show: "Voir {n} bateaux", search: "Rechercher" },
} as const;

/** Hero search: GET to the catalogue with the catalogue's own filter names. */
export function SkHomeSearch({ locale, total, types, makes, places }: { locale: Locale; total: number; types: { value: string; label: string; count?: number }[]; makes: string[]; places: string[] }) {
  const c = copy[locale];
  const [type, setType] = useState("");
  const euro = (value: number) => new Intl.NumberFormat(locale === "en" ? "en-GB" : locale + "-" + (locale === "nl" ? "NL" : locale.toUpperCase()), { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);
  const shown = type ? types.find(item => item.value === type)?.count ?? total : total;
  return <form action={`/${locale}/yachts`} role="search" aria-label={c.search}>
    <label><span>{c.type}</span><select name="vessel_type[]" value={type} onChange={event => setType(event.target.value)}><option value="">{c.any}</option>{types.map(item => <option key={item.value} value={item.value}>{item.label}{item.count != null ? ` (${item.count})` : ""}</option>)}</select></label>
    <label><span>{c.make}</span><select name="make" defaultValue=""><option value="">{c.any}</option>{makes.map(item => <option key={item}>{item}</option>)}</select></label>
    <label><span>{c.budget}</span><select name="max_amount" defaultValue=""><option value="">{c.any}</option>{[20_000, 40_000, 70_000, 100_000, 130_000, 250_000, 500_000].map(value => <option key={value} value={value}>{c.upTo} {euro(value)}</option>)}</select></label>
    <label><span>{c.length}</span><select name="max_metres" defaultValue=""><option value="">{c.any}</option>{[8, 10, 12, 14, 18].map(value => <option key={value} value={value}>{c.upTo} {value} m</option>)}</select></label>
    <label><span>{c.place}</span><select name="location" defaultValue=""><option value="">{c.any}</option>{places.map(item => <option key={item}>{item}</option>)}</select></label>
    <input type="hidden" name="currency" value="EUR" />
    <button className="sk-search-go" type="submit" aria-label={total ? c.show.replace("{n}", String(shown)) : c.search} title={total ? c.show.replace("{n}", String(shown)) : c.search}><Search size={24} aria-hidden="true" /></button>
  </form>;
}
