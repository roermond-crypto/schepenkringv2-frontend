"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, ApiError, errorMessage, mutation } from "../api-client";
import { trackAnalytics } from "../analytics-tracking";
import { filtersQuery, marketplace, type Filters, type ListingCard } from "../marketplace";
import { ListingCards } from "./marketplace-cards";

type SavedSearch = { id: string; name: string; filters: Filters; notify_enabled: boolean; last_notified_at: string | null; version: number };
type SearchAlert = {id: string; search_id: string; listing: ListingCard; created_at: string};
type Saved = {favorites: ListingCard[]; searches: SavedSearch[]};
const savedSearchHref = (filters: Filters) => {
  const query = filtersQuery(filters);
  for (const [apiKey, urlKey] of Object.entries({ price_min: "min_amount", price_max: "max_amount", length_min_cm: "min_metres", length_max_cm: "max_metres" })) {
    const value = query.get(apiKey);
    if (value !== null) { query.delete(apiKey); query.set(urlKey, String(Number(value) / 100)); }
  }
  return marketplace + "?" + query;
};

export function SaveMarketplace({ filters, listingId }: { filters?: Filters; listingId?: string }) {
  const [saved, setSaved] = useState<Saved>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const [favoriteState, setFavoriteState] = useState<boolean>();
  const [alerts, setAlerts] = useState<SearchAlert[]>();
  const [alertCursor, setAlertCursor] = useState<string | null>(null);
  async function run(action: () => Promise<void>) {
    setFailure(undefined); setNotice(""); setBusy(true);
    try { await action(); }
    catch (error) { setFailure(error); }
    finally { setBusy(false); }
  }
  async function refresh() {
    const [favorites, searches] = await Promise.all([api<ListingCard[]>("/favorites"), api<SavedSearch[]>("/saved-searches")]);
    setSaved({favorites: favorites.data, searches: searches.data});
  }
  async function loadAlerts(cursor?: string) {
    const result = await api<SearchAlert[]>("/saved-search-alerts" + (cursor ? "?cursor=" + encodeURIComponent(cursor) : ""));
    setAlerts(current => cursor ? [...(current ?? []), ...result.data.filter(row => !current?.some(existing => existing.id === row.id))] : result.data);
    setAlertCursor(result.meta?.next_cursor ?? null);
  }
  function saveSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    if (!name) return;
    void run(async () => {
      await mutation("/saved-searches", "POST", {name, filters: filters ?? {}, notify_enabled: data.get("notify_enabled") === "on"});
      form.reset(); setNotice("Zoekopdracht opgeslagen.");
      if (saved) await refresh();
    });
  }
  function toggleFavorite() {
    return run(async () => {
      const favorite = favoriteState ?? (await api<ListingCard[]>("/favorites")).data.some(item => item.id === listingId);
      if (favorite && favoriteState === undefined) { setFavoriteState(true); setNotice("Dit jacht staat al bij je favorieten."); return; }
      if (favorite) await mutation("/favorites/" + encodeURIComponent(listingId!), "DELETE", undefined);
      else { await mutation("/favorites", "POST", {listing_id: listingId}); trackAnalytics("favorite_added", { listing_public_id: listingId! }); }
      setFavoriteState(!favorite); setNotice(favorite ? "Verwijderd uit favorieten." : "Toegevoegd aan favorieten.");
    });
  }
  return <section aria-label="Mijn marktplaats">
    {listingId ? <div className="yacht-market-actions"><button className="button button-outline" disabled={busy} type="button" onClick={() => void toggleFavorite()}>
      {favoriteState ? "Verwijder uit favorieten" : "Bewaar als favoriet"}</button></div> : <>
      <form className="yacht-market-saved" onSubmit={saveSearch}>
        <label>Naam zoekopdracht<input name="name" required maxLength={100} /></label>
        <label className="yacht-market-check"><input name="notify_enabled" type="checkbox" />Meldingen bij nieuwe matches</label>
        <button className="button button-outline" disabled={busy}>Bewaar zoekopdracht</button>
        <button className="button button-outline" disabled={busy} type="button" onClick={() => saved ? setSaved(undefined) : void run(refresh)} aria-expanded={!!saved}>
          {saved ? "Sluit bewaarde items" : "Favorieten en zoekopdrachten"}
        </button>
      </form>
      {saved && <div>
        <h2>Favorieten</h2>
        {saved.favorites.length ? <ListingCards listings={saved.favorites} /> : <p>Je hebt nog geen favorieten.</p>}
        <h2>Bewaarde zoekopdrachten</h2>
        {saved.searches.length ? <ul>{saved.searches.map(search => <li className="yacht-market-actions" key={search.id}>
          <Link href={savedSearchHref(search.filters)}>{search.name}</Link>
          <label className="yacht-market-check"><input type="checkbox" checked={search.notify_enabled} disabled={busy} onChange={event => {
            const enabled = event.currentTarget.checked;
            void run(async () => {
              try {
                await mutation("/saved-searches/" + encodeURIComponent(search.id), "PATCH", {notify_enabled: enabled}, search.version);
              } catch (error) {
                if (error instanceof ApiError && error.status === 409) await refresh();
                throw error;
              }
              await refresh(); setNotice(enabled ? "Meldingen ingeschakeld." : "Meldingen uitgeschakeld.");
            });
          }} />Meldingen voor {search.name}</label>
          <span>{search.last_notified_at ? "Laatste melding: " + new Intl.DateTimeFormat("nl-NL", {dateStyle:"medium", timeStyle:"short"}).format(new Date(search.last_notified_at)) : "Nog geen meldingen verstuurd."}</span>
          <details><summary>Naam wijzigen</summary><form className="yacht-market-saved" onSubmit={event => {
            event.preventDefault();
            const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
            if (name) void run(async () => {
              await mutation("/saved-searches/" + encodeURIComponent(search.id), "PATCH", {name}, search.version);
              await refresh(); setNotice("Zoekopdracht gewijzigd.");
            });
          }}><label>Nieuwe naam<input name="name" required maxLength={100} defaultValue={search.name} /></label>
            <button className="button button-outline" disabled={busy}>Opslaan</button>
          </form></details>
          <button className="button button-outline" disabled={busy} type="button" onClick={() => void run(async () => {
            await mutation("/saved-searches/" + encodeURIComponent(search.id), "DELETE", undefined);
            await refresh();
          })} aria-label={"Verwijder " + search.name}>Verwijderen</button>
        </li>)}</ul> : <p>Je hebt nog geen bewaarde zoekopdrachten.</p>}
        <h2>Nieuwe matches</h2>
        <button type="button" className="button button-outline" disabled={busy} onClick={() => void run(() => loadAlerts())}>{alerts ? "Meldingen vernieuwen" : "Meldingen bekijken"}</button>
        {alerts && (alerts.length ? <ul>{alerts.map(alert => <li key={alert.id}>
          <Link href={savedSearchHref(saved.searches.find(search => search.id === alert.search_id)?.filters ?? {})}>{saved.searches.find(search => search.id === alert.search_id)?.name ?? "Zoekopdracht"}</Link>
          <ListingCards listings={[alert.listing]} />
        </li>)}</ul> : <p>Er zijn nog geen nieuwe matches.</p>)}
        {alerts && alertCursor && <button type="button" className="button button-outline" disabled={busy} onClick={() => void run(() => loadAlerts(alertCursor))}>Meer meldingen laden</button>}
      </div>}
    </>}
    {busy && <p role="status">Bezig…</p>}
    {notice && <p role="status">{notice}</p>}
    {failure != null && <p role="alert">{failure instanceof ApiError && failure.status === 401 ?
      <Link href="/nl/auth">Log in om je favorieten en zoekopdrachten te bewaren.</Link> :
      failure instanceof ApiError && failure.status === 403 ? "Je hebt in deze rol geen toegang tot deze actie." :
      errorMessage(failure)}</p>}
  </section>;
}
