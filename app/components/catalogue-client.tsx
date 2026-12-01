"use client";
import { Select } from "./ui-select";
/** Small client pieces for the public catalogue: filter sheet, sort control and "back to the listings" memory. */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, SlidersHorizontal, X } from "lucide-react";
import { catalogueMemoryKey, marketplacePath } from "../marketplace";
import { translate, type Locale } from "../i18n";

/** Remembers the current catalogue URL (with filters) for the detail page's back link. */
export function RememberCatalogue({ locale }: { locale: Locale }) {
  const query = useSearchParams().toString();
  useEffect(() => {
    try { sessionStorage.setItem(catalogueMemoryKey(locale), marketplacePath(locale) + (query ? "?" + query : "")); } catch { /* Storage can be disabled. */ }
  }, [locale, query]);
  return null;
}

export function BackToCatalogue({ locale, className = "ym-back" }: { locale: Locale; className?: string }) {
  const [href, setHref] = useState(marketplacePath(locale));
  useEffect(() => {
    try { const saved = sessionStorage.getItem(catalogueMemoryKey(locale)); if (saved?.startsWith(marketplacePath(locale))) setHref(saved); } catch { /* Keep the plain catalogue link. */ }
  }, [locale]);
  return <Link className={className} href={href}><ArrowLeft size={16} aria-hidden="true" />{translate(locale, { nl: "Terug naar zoeken", en: "Back to search", de: "Zurück zur Suche", fr: "Retour à la recherche" })}</Link>;
}

/** Desktop: inline filter rail. Phone/tablet: a slide-over sheet opened from the toolbar. */
export function CatalogueFilters({ locale, active, children }: { locale: Locale; active: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", close);
    document.documentElement.classList.add("ym-sheet-open");
    return () => { document.removeEventListener("keydown", close); document.documentElement.classList.remove("ym-sheet-open"); };
  }, [open]);
  return <>
    <button type="button" className="ym-filter-trigger" aria-expanded={open} aria-controls="ym-filters" onClick={() => setOpen(true)}>
      <SlidersHorizontal size={17} aria-hidden="true" />{t("Filters", "Filters", "Filter", "Filtres")}{active > 0 && <span className="ym-filter-count">{active}</span>}
    </button>
    {open && <button type="button" className="ym-sheet-backdrop" aria-label={t("Filters sluiten", "Close filters", "Filter schließen", "Fermer les filtres")} onClick={() => setOpen(false)} />}
    <aside id="ym-filters" className={`ym-rail${open ? " is-open" : ""}`} aria-label={t("Filters", "Filters", "Filter", "Filtres")}>
      <div className="ym-sheet-head"><strong>{t("Filters", "Filters", "Filter", "Filtres")}</strong><button type="button" className="ym-icon-button" onClick={() => setOpen(false)} aria-label={t("Sluiten", "Close", "Schließen", "Fermer")}><X size={18} aria-hidden="true" /></button></div>
      {children}
    </aside>
  </>;
}

/** Sort control that applies immediately while keeping every other filter. */
export function SortSelect({ locale, value, options }: { locale: Locale; value: string; options: [string, string][] }) {
  const router = useRouter();
  const params = useSearchParams();
  const label = translate(locale, { nl: "Sorteren", en: "Sort", de: "Sortieren", fr: "Trier" });
  return <label className="ym-sort"><span>{label}</span><Select aria-label={label} value={value} onChange={event => {
    const next = new URLSearchParams(params.toString());
    next.delete("cursor");
    if (event.target.value === "newest") next.delete("sort"); else next.set("sort", event.target.value);
    router.push(marketplacePath(locale) + (next.size ? "?" + next : ""), { scroll: false });
  }}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</Select></label>;
}
