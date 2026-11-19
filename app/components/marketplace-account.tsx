"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, ApiError, errorMessage, mutation } from "../api-client";
import { filtersQuery, marketplace, type Filters, type ListingCard } from "../marketplace";
import { ListingCards } from "./marketplace-cards";

type SavedSearch = { id: string; name: string; filters: Filters; notify_enabled: boolean; version: number };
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
  function saveSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name")).trim();
    if (!name) return;
    void run(async () => {
      await mutation("/saved-searches", "POST", {name, filters: filters ?? {}, notify_enabled: false});
      form.reset(); setNotice("Zoekopdracht opgeslagen.");
      if (saved) await refresh();
    });
  }
  function toggleFavorite() {
    return run(async () => {
      const favorite = favoriteState ?? (await api<ListingCard[]>("/favorites")).data.some(item => item.id === listingId);
      if (favorite && favoriteState === undefined) { setFavoriteState(true); setNotice("Dit jacht staat al bij je favorieten."); return; }
      if (favorite) await mutation("/favorites/" + encodeURIComponent(listingId!), "DELETE", undefined);
      else await mutation("/favorites", "POST", {listing_id: listingId});
      setFavoriteState(!favorite); setNotice(favorite ? "Verwijderd uit favorieten." : "Toegevoegd aan favorieten.");
    });
  }
  return <section aria-label="Mijn marktplaats">
    {listingId ? <div className="yacht-market-actions"><button className="button button-outline" disabled={busy} type="button" onClick={() => void toggleFavorite()}>
      {favoriteState ? "Verwijder uit favorieten" : "Bewaar als favoriet"}</button></div> : <>
      <form className="yacht-market-saved" onSubmit={saveSearch}>
        <label>Naam zoekopdracht<input name="name" required maxLength={100} /></label>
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
