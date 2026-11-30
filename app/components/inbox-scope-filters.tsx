"use client";

import { useId, useState, type FormEvent } from "react";
import { useApi, ApiState } from "./api-state";
import { useSession } from "./session-workspace";
import type { Locale } from "../i18n";

export function InboxScopeFilters({ locale, value, onChange }: { locale: Locale; value: string; onChange: (value: string) => void }) {
  const { platformAdmin, account, scopeQuery } = useSession();
  const optionsId = useId();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const listingParams = new URLSearchParams(scopeQuery);
  listingParams.set("limit", "25");
  if (cursor) listingParams.set("cursor", cursor);
  const listings = useApi<{ id: string; yacht_id: string; title: string }[]>(open ? "/listings?" + listingParams : null);
  const cases = useApi<{ broker_id: string | number | null }[]>(open && account.capabilities.includes("cases.view") ? "/cases?limit=25" + (scopeQuery ? "&" + new URLSearchParams(scopeQuery) : "") : null);
  const mailboxes = useApi<{ id: string; address: string }[]>(open && platformAdmin ? "/mailboxes" : null);
  const params = new URLSearchParams(value);
  const nl = locale === "nl";
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    new FormData(event.currentTarget).forEach((value, key) => { if (String(value).trim()) next.set(key, String(value).trim()); });
    onChange(next.toString());
  }
  return <details className="inbox-scope-filters" open={open} onToggle={event => setOpen(event.currentTarget.open)}><summary>{nl ? "Mailbox, jacht en makelaar" : "Mailbox, yacht and broker"}{params.size ? ` (${params.size})` : ""}</summary>
    <form className="deal-form" key={value} onSubmit={apply}>
      {platformAdmin ? <ApiState error={mailboxes.error} retry={mailboxes.reload}>{mailboxes.result && <label>Mailbox<select name="mailbox_id" defaultValue={params.get("mailbox_id") || ""}><option value="">{nl ? "Alle mailboxen" : "All mailboxes"}</option>{mailboxes.result.data.map(row => <option key={row.id} value={row.id}>{row.address}</option>)}</select></label>}</ApiState> : <label>{nl ? "Mailboxreferentie" : "Mailbox reference"}<input name="mailbox_id" defaultValue={params.get("mailbox_id") || ""} pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label>}
      <label>{nl ? "Jacht" : "Yacht"}<input name="yacht_id" list={optionsId + "-yachts"} defaultValue={params.get("yacht_id") || ""} pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label>
      <datalist id={optionsId + "-yachts"}>{listings.result?.data.map(row => <option key={row.id} value={row.yacht_id}>{row.title}</option>)}</datalist>
      <ApiState error={listings.error} retry={listings.reload}>{listings.result && <div className="workspace-actions"><button type="button" disabled={!listings.result.meta?.prev_cursor} onClick={() => setCursor(listings.result?.meta?.prev_cursor || null)}>{nl ? "Vorige jachten" : "Previous yachts"}</button><button type="button" disabled={!listings.result.meta?.next_cursor} onClick={() => setCursor(listings.result?.meta?.next_cursor || null)}>{nl ? "Volgende jachten" : "Next yachts"}</button></div>}</ApiState>
      <label>{nl ? "Makelaarnummer" : "Broker number"}<input name="broker_id" list={optionsId + "-brokers"} defaultValue={params.get("broker_id") || ""} type="number" min="1" step="1" /></label>
      <datalist id={optionsId + "-brokers"}>{[...new Set(cases.result?.data.map(row => row.broker_id).filter(Boolean))].map(id => <option key={id} value={String(id)} />)}</datalist>
      <p>{nl ? "Gebruik de referentie uit het jacht of dossier. Je ziet alleen gesprekken waarvoor je toegang hebt." : "Use the reference from the yacht or case. Results include only conversations you can access."}</p>
      <div className="workspace-actions"><button>{nl ? "Filters toepassen" : "Apply filters"}</button><button type="button" onClick={() => onChange("")}>{nl ? "Wissen" : "Clear"}</button></div>
    </form>
  </details>;
}
