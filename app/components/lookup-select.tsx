"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Select } from "./ui-select";
import { ApiState, useApi } from "./api-state";
import { useLocale } from "./locale-context";
import { translate } from "../i18n";
import "../lookup-select.css";

export type LookupOption = { value: string; label: string };

/**
 * Server-side searchable, paginated choice list for API lookups (forms, templates, users, locations, records).
 * Only one page is loaded at a time; typing searches the whole collection on the server and the pager walks
 * every page, so choices beyond the first page stay reachable. The current value stays selectable even when it
 * is not on the loaded page.
 */
export function LookupSelect<T>({
  label, path, params = {}, searchParam = "search", perPage = 25, value, onChange, toOption,
  placeholder, required = false, disabled = false, selectedLabel, hint, name,
}: {
  label: ReactNode;
  path: string | null;
  /** Fixed query parameters (status, scope, type …). A leading "?" scope string may be passed as `params`. */
  params?: Record<string, string> | string;
  /** Name of the API's search parameter; `null` hides the search box. */
  searchParam?: string | null;
  perPage?: number;
  value: string;
  onChange: (value: string, row?: T) => void;
  toOption: (row: T) => LookupOption | null;
  placeholder: string;
  required?: boolean;
  disabled?: boolean;
  /** Label for a selected value that is not on the loaded page. */
  selectedLabel?: string;
  hint?: ReactNode;
  /** Form field name, so the choice is part of the surrounding form's FormData. */
  name?: string;
}) {
  const locale = useLocale();
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = window.setTimeout(() => { setQuery(search.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  const url = new URLSearchParams(params);
  url.set("per_page", String(perPage));
  url.set("page", String(page));
  if (searchParam && query) url.set(searchParam, query);
  const state = useApi<T[]>(path ? path + "?" + url : null);
  const rows = Array.isArray(state.result?.data) ? state.result.data : [];
  const options = rows.flatMap(row => { const option = toOption(row); return option ? [{ ...option, row }] : []; });
  const last = state.result?.meta?.last_page ?? 1;
  const current = value && !options.some(option => option.value === value)
    ? { value, label: selectedLabel ?? `${t("Huidige keuze", "Current selection", "Aktuelle Auswahl", "Sélection actuelle")} · ${value}` }
    : undefined;
  return <fieldset className="lookup-select" disabled={disabled}>
    <legend>{label}</legend>
    {searchParam && <input type="search" value={search} maxLength={100} onChange={event => setSearch(event.target.value)}
      onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); setQuery(search.trim()); setPage(1); } }}
      aria-label={t("Zoeken", "Search", "Suchen", "Rechercher")}
      placeholder={t("Zoek op naam…", "Search by name…", "Nach Namen suchen…", "Rechercher par nom…")} />}
    <Select name={name} value={value} required={required} aria-label={typeof label === "string" ? label : placeholder}
      onChange={event => onChange(event.target.value, options.find(option => option.value === event.target.value)?.row)}>
      <option value="">{placeholder}</option>
      {current && <option value={current.value}>{current.label}</option>}
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </Select>
    {state.result && options.length === 0 && <small role="status">{query
      ? t("Geen resultaten voor deze zoekopdracht.", "No results for this search.", "Keine Ergebnisse für diese Suche.", "Aucun résultat pour cette recherche.")
      : t("Geen keuzes op deze pagina.", "No choices on this page.", "Keine Auswahl auf dieser Seite.", "Aucun choix sur cette page.")}</small>}
    {last > 1 && <div className="lookup-select-pager">
      <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Vorige", "Previous", "Zurück", "Précédent")}</button>
      <span>{t("Pagina", "Page", "Seite", "Page")} {page} / {last}</span>
      <button type="button" disabled={page >= last} onClick={() => setPage(page + 1)}>{t("Volgende", "Next", "Weiter", "Suivant")}</button>
    </div>}
    {hint && <small>{hint}</small>}
    {state.error != null && <ApiState error={state.error} retry={state.reload} />}
  </fieldset>;
}
