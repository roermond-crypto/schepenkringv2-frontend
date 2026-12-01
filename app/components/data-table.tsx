"use client";

import type {ReactNode} from "react";
import { translate, type Locale as UiLocale, type Locale } from "../i18n";
import { EmptyState } from "./ui";

export type TableColumn<T> = {key: string; label: string; render: (row: T) => ReactNode};

export function DataTable<T>({label, columns, rows, rowKey, empty}: {
  label: string; columns: TableColumn<T>[]; rows: T[]; rowKey: (row: T) => string; empty: string;
}) {
  return rows.length ? <div className="ns-table" role="region" aria-label={label} tabIndex={0}>
    <table><caption className="workspace-visually-hidden">{label}</caption><thead><tr>{columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={rowKey(row)}>{columns.map(column => <td key={column.key}>{column.render(row)}</td>)}</tr>)}</tbody>
    </table>
  </div> : <EmptyState title={empty} />;
}

export function Pagination({page, pages, total, onChange, locale}: {page: number; pages: number; total: number; onChange: (page: number) => void; locale: Locale}) {
  return <nav className="ns-form-actions" aria-label={translate(locale as UiLocale, {nl: "Paginering", en: "Pagination", de: "Seitennavigation", fr: "Pagination"})}>
    <button type="button" disabled={page <= 1} onClick={() => onChange(page-1)}>{translate(locale as UiLocale, {nl: "Vorige", en: "Previous", de: "Zurück", fr: "Précédent"})}</button>
    <span role="status">{translate(locale as UiLocale, {nl: "Pagina", en: "Page", de: "Seite", fr: "Page"})} {page} / {Math.max(1,pages)} · {total} {translate(locale as UiLocale, {nl: "resultaten", en: "results", de: "Ergebnisse", fr: "résultats"})}</span>
    <button type="button" disabled={page >= pages} onClick={() => onChange(page+1)}>{translate(locale as UiLocale, {nl: "Volgende", en: "Next", de: "Weiter", fr: "Suivant"})}</button>
  </nav>;
}
