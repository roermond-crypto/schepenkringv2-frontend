"use client";

import type {ReactNode} from "react";
import type { Locale } from "../i18n";

export type TableColumn<T> = {key: string; label: string; render: (row: T) => ReactNode};

export function DataTable<T>({label, columns, rows, rowKey, empty}: {
  label: string; columns: TableColumn<T>[]; rows: T[]; rowKey: (row: T) => string; empty: string;
}) {
  return rows.length ? <div className="ns-table" role="region" aria-label={label} tabIndex={0}>
    <table><caption className="workspace-visually-hidden">{label}</caption><thead><tr>{columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={rowKey(row)}>{columns.map(column => <td key={column.key}>{column.render(row)}</td>)}</tr>)}</tbody>
    </table>
  </div> : <p role="status">{empty}</p>;
}

export function Pagination({page, pages, total, onChange, locale}: {page: number; pages: number; total: number; onChange: (page: number) => void; locale: Locale}) {
  const nl = locale === "nl";
  return <nav className="ns-form-actions" aria-label={nl ? "Paginering" : "Pagination"}>
    <button type="button" disabled={page <= 1} onClick={() => onChange(page-1)}>{nl ? "Vorige" : "Previous"}</button>
    <span role="status">{nl ? "Pagina" : "Page"} {page} / {Math.max(1,pages)} · {total} {nl ? "resultaten" : "results"}</span>
    <button type="button" disabled={page >= pages} onClick={() => onChange(page+1)}>{nl ? "Volgende" : "Next"}</button>
  </nav>;
}
