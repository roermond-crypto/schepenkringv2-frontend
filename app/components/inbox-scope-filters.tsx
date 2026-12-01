"use client";

import { Select } from "./ui-select";
import { useId, useState, type FormEvent } from "react";
import { useApi, ApiState } from "./api-state";
import { useSession } from "./session-workspace";
import { translator, type Locale } from "../i18n";

/** Advanced inbox filters (mailbox, yacht, broker) shown inside the inbox "More" menu. */
export function InboxScopeFilters({ locale, value, onChange }: { locale: Locale; value: string; onChange: (value: string) => void }) {
  const { platformAdmin, account, scopeQuery } = useSession();
  const t = translator(locale);
  const optionsId = useId();
  const [cursor, setCursor] = useState<string | null>(null);
  const listingParams = new URLSearchParams(scopeQuery);
  listingParams.set("limit", "25");
  if (cursor) listingParams.set("cursor", cursor);
  const listings = useApi<{ id: string; yacht_id: string; title: string }[]>("/listings?" + listingParams);
  const cases = useApi<{ broker_id: string | number | null }[]>(account.capabilities.includes("cases.view") ? "/cases?limit=25" + (scopeQuery ? "&" + new URLSearchParams(scopeQuery) : "") : null);
  const mailboxes = useApi<{ id: string; address: string }[]>(platformAdmin ? "/mailboxes" : null);
  const params = new URLSearchParams(value);
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    new FormData(event.currentTarget).forEach((item, key) => { if (String(item).trim()) next.set(key, String(item).trim()); });
    onChange(next.toString());
  }
  return <form className="inbox-scope-form" key={value} onSubmit={apply}>
    {platformAdmin ? <ApiState error={mailboxes.error} retry={mailboxes.reload}>{mailboxes.result && <label><span>{t({ nl: "Mailbox", en: "Mailbox", de: "Postfach", fr: "Boîte mail" })}</span><Select name="mailbox_id" defaultValue={params.get("mailbox_id") || ""}><option value="">{t({ nl: "Alle mailboxen", en: "All mailboxes", de: "Alle Postfächer", fr: "Toutes les boîtes mail" })}</option>{mailboxes.result.data.map(row => <option key={row.id} value={row.id}>{row.address}</option>)}</Select></label>}</ApiState>
      : <label><span>{t({ nl: "Mailboxreferentie", en: "Mailbox reference", de: "Postfach-Referenz", fr: "Référence de la boîte mail" })}</span><input name="mailbox_id" defaultValue={params.get("mailbox_id") || ""} pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label>}
    <label><span>{t({ nl: "Jacht", en: "Yacht", de: "Yacht", fr: "Yacht" })}</span>
      <ApiState error={listings.error} retry={listings.reload}>
        <Select name="yacht_id" defaultValue={params.get("yacht_id") || ""}>
          <option value="">{t({ nl: "Alle jachten", en: "All yachts", de: "Alle Yachten", fr: "Tous les yachts" })}</option>
          {params.get("yacht_id") && !listings.result?.data.some(row => row.yacht_id === params.get("yacht_id")) && <option value={params.get("yacht_id")!}>{params.get("yacht_id")}</option>}
          {listings.result?.data.map(row => <option key={row.id} value={row.yacht_id}>{row.title}</option>)}
        </Select>
      </ApiState></label>
    {(listings.result?.meta?.prev_cursor || listings.result?.meta?.next_cursor) && <div className="inbox-scope-pager">
      <button type="button" className="inbox-link-button" disabled={!listings.result?.meta?.prev_cursor} onClick={() => setCursor(listings.result?.meta?.prev_cursor || null)}>{t({ nl: "Vorige jachten", en: "Previous yachts", de: "Vorherige Yachten", fr: "Yachts précédents" })}</button>
      <button type="button" className="inbox-link-button" disabled={!listings.result?.meta?.next_cursor} onClick={() => setCursor(listings.result?.meta?.next_cursor || null)}>{t({ nl: "Meer jachten", en: "More yachts", de: "Weitere Yachten", fr: "Plus de yachts" })}</button>
    </div>}
    <label><span>{t({ nl: "Makelaar (nummer)", en: "Broker (number)", de: "Makler (Nummer)", fr: "Courtier (numéro)" })}</span><input name="broker_id" list={optionsId + "-brokers"} defaultValue={params.get("broker_id") || ""} type="number" min="1" step="1" /></label>
    <datalist id={optionsId + "-brokers"}>{[...new Set(cases.result?.data.map(row => row.broker_id).filter(Boolean))].map(id => <option key={id} value={String(id)} />)}</datalist>
    <p className="inbox-scope-hint">{t({ nl: "Je ziet alleen gesprekken waarvoor je toegang hebt.", en: "Results include only conversations you can access.", de: "Sie sehen nur Gespräche, auf die Sie Zugriff haben.", fr: "Seules les conversations auxquelles vous avez accès apparaissent." })}</p>
    <div className="inbox-scope-actions"><button type="button" className="inbox-btn" onClick={() => onChange("")}>{t({ nl: "Wissen", en: "Clear", de: "Zurücksetzen", fr: "Effacer" })}</button><button className="inbox-btn inbox-btn-primary">{t({ nl: "Toepassen", en: "Apply", de: "Anwenden", fr: "Appliquer" })}</button></div>
  </form>;
}
