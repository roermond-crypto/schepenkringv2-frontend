"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage, mutation } from "../api-client";
import { trackAnalytics } from "../analytics-tracking";
import { filtersQuery, marketplacePath, type Filters, type ListingCard } from "../marketplace";
import { intlLocale, translator, type Locale } from "../i18n";
import { ListingCards } from "./marketplace-cards";

type SavedSearch = { id: string; name: string; filters: Filters; notify_enabled: boolean; last_notified_at: string | null; version: number; email_enabled?: boolean; email_locale?: string | null };
const emailConsent = { nl: "E-mail mij bij nieuwe boten en prijsverlagingen die bij deze zoekopdracht passen. Ik kan dit altijd uitzetten, ook via de afmeldlink in elke e-mail.", en: "Email me about new boats and price drops matching this search. I can switch this off at any time, including via the unsubscribe link in every email.", de: "Senden Sie mir E-Mails zu neuen Booten und Preissenkungen, die zu dieser Suche passen. Ich kann das jederzeit abschalten, auch über den Abmeldelink in jeder E-Mail.", fr: "M’envoyer un e-mail pour les nouveaux bateaux et baisses de prix correspondant à cette recherche. Je peux désactiver cela à tout moment, y compris via le lien de désinscription de chaque e-mail." };
type SearchAlert = {id: string; search_id: string; listing: ListingCard; created_at: string};
type Saved = {favorites: ListingCard[]; searches: SavedSearch[]};
const savedSearchHref = (filters: Filters, locale: Locale) => {
  const query = filtersQuery(filters);
  for (const [apiKey, urlKey] of Object.entries({ price_min: "min_amount", price_max: "max_amount", length_min_cm: "min_metres", length_max_cm: "max_metres" })) {
    const value = query.get(apiKey);
    if (value !== null) { query.delete(apiKey); query.set(urlKey, String(Number(value) / 100)); }
  }
  return marketplacePath(locale) + "?" + query;
};

export function SaveMarketplace({ filters, listingId, locale = "nl" }: { filters?: Filters; listingId?: string; locale?: Locale }) {
  const t = translator(locale);
  const [saved, setSaved] = useState<Saved>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const [favoriteState, setFavoriteState] = useState<boolean>();
  const [alerts, setAlerts] = useState<SearchAlert[]>();
  const [alertCursor, setAlertCursor] = useState<string | null>(null);
  // E-mail alerts only where the brand offers them (bootstrap feature saved_search_email_alerts); in-app alerts everywhere.
  const [emailAlerts, setEmailAlerts] = useState(false);
  useEffect(() => {
    if (listingId) return;
    api<{ features?: string[] }>("/bootstrap").then(({ data }) => setEmailAlerts(!!data.features?.includes("saved_search_email_alerts"))).catch(() => setEmailAlerts(false));
  }, [listingId]);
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
      const email = emailAlerts && data.get("email_enabled") === "on";
      await mutation("/saved-searches", "POST", {name, filters: filters ?? {}, notify_enabled: data.get("notify_enabled") === "on", ...(emailAlerts ? { email_enabled: email, email_locale: locale } : {})});
      form.reset(); setNotice(t({ nl: "Zoekopdracht opgeslagen.", en: "Search saved.", de: "Suche gespeichert.", fr: "Recherche enregistrée." }));
      if (saved) await refresh();
    });
  }
  function toggleFavorite() {
    return run(async () => {
      const favorite = favoriteState ?? (await api<ListingCard[]>("/favorites")).data.some(item => item.id === listingId);
      if (favorite && favoriteState === undefined) { setFavoriteState(true); setNotice(t({ nl: "Dit jacht staat al bij je favorieten.", en: "This yacht is already in your favourites.", de: "Diese Yacht ist bereits in Ihren Favoriten.", fr: "Ce yacht figure déjà dans vos favoris." })); return; }
      if (favorite) await mutation("/favorites/" + encodeURIComponent(listingId!), "DELETE", undefined);
      else { await mutation("/favorites", "POST", {listing_id: listingId}); trackAnalytics("favorite_added", { listing_public_id: listingId! }); }
      setFavoriteState(!favorite); setNotice(favorite ? t({ nl: "Verwijderd uit favorieten.", en: "Removed from favourites.", de: "Aus den Favoriten entfernt.", fr: "Retiré des favoris." }) : t({ nl: "Toegevoegd aan favorieten.", en: "Added to favourites.", de: "Zu den Favoriten hinzugefügt.", fr: "Ajouté aux favoris." }));
    });
  }
  return <section aria-label={t({ nl: "Mijn marktplaats", en: "My marketplace", de: "Mein Marktplatz", fr: "Mon espace" })}>
    {listingId ? <div className="yacht-market-actions"><button className="button button-outline" disabled={busy} type="button" onClick={() => void toggleFavorite()}>
      {favoriteState ? t({ nl: "Verwijder uit favorieten", en: "Remove from favourites", de: "Aus Favoriten entfernen", fr: "Retirer des favoris" }) : t({ nl: "Bewaar als favoriet", en: "Save as favourite", de: "Als Favorit speichern", fr: "Ajouter aux favoris" })}</button></div> : <>
      <form className="yacht-market-saved" onSubmit={saveSearch}>
        <label>{t({ nl: "Naam zoekopdracht", en: "Search name", de: "Name der Suche", fr: "Nom de la recherche" })}<input name="name" required maxLength={100} /></label>
        <label className="yacht-market-check"><input name="notify_enabled" type="checkbox" />{t({ nl: "Meldingen bij nieuwe matches", en: "Notify me about new matches", de: "Bei neuen Treffern benachrichtigen", fr: "M’avertir des nouveaux résultats" })}</label>
        {emailAlerts && <label className="yacht-market-check"><input name="email_enabled" type="checkbox" />{t(emailConsent)}</label>}
        <button className="button button-outline" disabled={busy}>{t({ nl: "Bewaar zoekopdracht", en: "Save search", de: "Suche speichern", fr: "Enregistrer la recherche" })}</button>
        <button className="button button-outline" disabled={busy} type="button" onClick={() => saved ? setSaved(undefined) : void run(refresh)} aria-expanded={!!saved}>
          {saved ? t({ nl: "Sluit bewaarde items", en: "Close saved items", de: "Gespeicherte Einträge schließen", fr: "Fermer les éléments enregistrés" }) : t({ nl: "Favorieten en zoekopdrachten", en: "Favourites and saved searches", de: "Favoriten und gespeicherte Suchen", fr: "Favoris et recherches enregistrées" })}
        </button>
      </form>
      {saved && <div>
        <h2>{t({ nl: "Favorieten", en: "Favourites", de: "Favoriten", fr: "Favoris" })}</h2>
        {saved.favorites.length ? <ListingCards listings={saved.favorites} locale={locale} /> : <p>{t({ nl: "Je hebt nog geen favorieten.", en: "You have no favourites yet.", de: "Sie haben noch keine Favoriten.", fr: "Vous n’avez pas encore de favoris." })}</p>}
        <h2>{t({ nl: "Bewaarde zoekopdrachten", en: "Saved searches", de: "Gespeicherte Suchen", fr: "Recherches enregistrées" })}</h2>
        {saved.searches.length ? <ul>{saved.searches.map(search => <li className="yacht-market-actions" key={search.id}>
          <Link href={savedSearchHref(search.filters, locale)}>{search.name}</Link>
          <label className="yacht-market-check"><input type="checkbox" checked={search.notify_enabled} disabled={busy} onChange={event => {
            const enabled = event.currentTarget.checked;
            void run(async () => {
              try {
                await mutation("/saved-searches/" + encodeURIComponent(search.id), "PATCH", {notify_enabled: enabled}, search.version);
              } catch (error) {
                if (error instanceof ApiError && error.status === 409) await refresh();
                throw error;
              }
              await refresh(); setNotice(enabled ? t({ nl: "Meldingen ingeschakeld.", en: "Notifications enabled.", de: "Benachrichtigungen aktiviert.", fr: "Notifications activées." }) : t({ nl: "Meldingen uitgeschakeld.", en: "Notifications disabled.", de: "Benachrichtigungen deaktiviert.", fr: "Notifications désactivées." }));
            });
          }} />{t({ nl: "Meldingen voor", en: "Notifications for", de: "Benachrichtigungen für", fr: "Notifications pour" })} {search.name}</label>
          {emailAlerts && <label className="yacht-market-check"><input type="checkbox" checked={!!search.email_enabled} disabled={busy} onChange={event => {
            const enabled = event.currentTarget.checked;
            void run(async () => {
              try { await mutation("/saved-searches/" + encodeURIComponent(search.id), "PATCH", {email_enabled: enabled, email_locale: search.email_locale ?? locale}, search.version); }
              catch (error) { if (error instanceof ApiError && error.status === 409) await refresh(); throw error; }
              await refresh(); setNotice(enabled ? t({ nl: "E-mailmeldingen ingeschakeld. Ze worden verstuurd zodra uw e-mailadres is bevestigd.", en: "Email alerts enabled. They are sent once your email address is verified.", de: "E-Mail-Benachrichtigungen aktiviert. Sie werden versendet, sobald Ihre E-Mail-Adresse bestätigt ist.", fr: "Alertes e-mail activées. Elles sont envoyées dès que votre adresse e-mail est vérifiée." }) : t({ nl: "E-mailmeldingen uitgeschakeld.", en: "Email alerts disabled.", de: "E-Mail-Benachrichtigungen deaktiviert.", fr: "Alertes e-mail désactivées." }));
            });
          }} />{t({ nl: "E-mailmeldingen voor", en: "Email alerts for", de: "E-Mail-Benachrichtigungen für", fr: "Alertes e-mail pour" })} {search.name}</label>}
          <span>{search.last_notified_at ? t({ nl: "Laatste melding: ", en: "Last notification: ", de: "Letzte Benachrichtigung: ", fr: "Dernière notification : " }) + new Intl.DateTimeFormat(intlLocale[locale], {dateStyle:"medium", timeStyle:"short"}).format(new Date(search.last_notified_at)) : t({ nl: "Nog geen meldingen verstuurd.", en: "No notifications sent yet.", de: "Noch keine Benachrichtigungen gesendet.", fr: "Aucune notification envoyée pour l’instant." })}</span>
          <details><summary>{t({ nl: "Naam wijzigen", en: "Rename", de: "Umbenennen", fr: "Renommer" })}</summary><form className="yacht-market-saved" onSubmit={event => {
            event.preventDefault();
            const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
            if (name) void run(async () => {
              await mutation("/saved-searches/" + encodeURIComponent(search.id), "PATCH", {name}, search.version);
              await refresh(); setNotice(t({ nl: "Zoekopdracht gewijzigd.", en: "Search updated.", de: "Suche geändert.", fr: "Recherche modifiée." }));
            });
          }}><label>{t({ nl: "Nieuwe naam", en: "New name", de: "Neuer Name", fr: "Nouveau nom" })}<input name="name" required maxLength={100} defaultValue={search.name} /></label>
            <button className="button button-outline" disabled={busy}>{t({ nl: "Opslaan", en: "Save", de: "Speichern", fr: "Enregistrer" })}</button>
          </form></details>
          <button className="button button-outline" disabled={busy} type="button" onClick={() => void run(async () => {
            await mutation("/saved-searches/" + encodeURIComponent(search.id), "DELETE", undefined);
            await refresh();
          })} aria-label={t({ nl: "Verwijder ", en: "Delete ", de: "Löschen: ", fr: "Supprimer " }) + search.name}>{t({ nl: "Verwijderen", en: "Delete", de: "Löschen", fr: "Supprimer" })}</button>
        </li>)}</ul> : <p>{t({ nl: "Je hebt nog geen bewaarde zoekopdrachten.", en: "You have no saved searches yet.", de: "Sie haben noch keine gespeicherten Suchen.", fr: "Vous n’avez pas encore de recherches enregistrées." })}</p>}
        <h2>{t({ nl: "Nieuwe matches", en: "New matches", de: "Neue Treffer", fr: "Nouveaux résultats" })}</h2>
        <button type="button" className="button button-outline" disabled={busy} onClick={() => void run(() => loadAlerts())}>{alerts ? t({ nl: "Meldingen vernieuwen", en: "Refresh notifications", de: "Benachrichtigungen aktualisieren", fr: "Actualiser les notifications" }) : t({ nl: "Meldingen bekijken", en: "View notifications", de: "Benachrichtigungen ansehen", fr: "Voir les notifications" })}</button>
        {alerts && (alerts.length ? <ul>{alerts.map(alert => <li key={alert.id}>
          <Link href={savedSearchHref(saved.searches.find(search => search.id === alert.search_id)?.filters ?? {}, locale)}>{saved.searches.find(search => search.id === alert.search_id)?.name ?? t({ nl: "Zoekopdracht", en: "Search", de: "Suche", fr: "Recherche" })}</Link>
          <ListingCards listings={[alert.listing]} locale={locale} />
        </li>)}</ul> : <p>{t({ nl: "Er zijn nog geen nieuwe matches.", en: "There are no new matches yet.", de: "Es gibt noch keine neuen Treffer.", fr: "Aucun nouveau résultat pour l’instant." })}</p>)}
        {alerts && alertCursor && <button type="button" className="button button-outline" disabled={busy} onClick={() => void run(() => loadAlerts(alertCursor))}>{t({ nl: "Meer meldingen laden", en: "Load more notifications", de: "Weitere Benachrichtigungen laden", fr: "Charger plus de notifications" })}</button>}
      </div>}
    </>}
    {busy && <p role="status">{t({ nl: "Bezig…", en: "Working…", de: "Wird bearbeitet…", fr: "En cours…" })}</p>}
    {notice && <p role="status">{notice}</p>}
    {failure != null && <p role="alert">{failure instanceof ApiError && failure.status === 401 ?
      <Link href={`/${locale}/auth`}>{t({ nl: "Log in om je favorieten en zoekopdrachten te bewaren.", en: "Log in to save your favourites and searches.", de: "Melden Sie sich an, um Favoriten und Suchen zu speichern.", fr: "Connectez-vous pour enregistrer vos favoris et recherches." })}</Link> :
      failure instanceof ApiError && failure.status === 403 ? t({ nl: "Je hebt in deze rol geen toegang tot deze actie.", en: "Your current role cannot perform this action.", de: "In Ihrer aktuellen Rolle haben Sie keinen Zugriff auf diese Aktion.", fr: "Votre rôle actuel ne permet pas cette action." }) :
      errorMessage(failure)}</p>}
  </section>;
}
