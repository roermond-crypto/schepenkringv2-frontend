"use client";

import { Select } from "./ui-select";
import { ModalAction } from "./modal-action";
import { useEffect, useRef, useState } from "react";
import { api, errorMessage, mutation } from "../api-client";
import "../location-picker.css";
import type { Locale } from "../i18n";


export type AddressAnswer = Record<string, string | number | boolean>;
type Prediction = { place_id: string; label: string };
type Resolution = { place_id: string; address: Record<string, string | null> };
type Marina = { location_id: string; name: string; city: string | null; country_iso2: string | null; attachable?: boolean };
type Candidate = Omit<Marina, "location_id"> & { place_id: string; linked_location_id: string | null; geo?: { latitude: number; longitude: number } | null };
type MarinaResults = { locations: Marina[]; directory?: Marina[]; google: Candidate[]; google_status: string };
type ScopeLocation = { id: string; name: string };
type PickerProps = { title: string; locale: Locale } & (
  | { kind: "address"; value: AddressAnswer | null; onConfirm: (value: AddressAnswer | null) => void; onPendingChange: (pending: boolean) => void }
  | { kind: "marina"; locations: ScopeLocation[]; value: string; onConfirm: (id: string) => void; allowSuggestions?: boolean; emptyLocationLabel?: string; onDescription?: (description: string) => void }
);

const copy = {
  en: { searchAddress: "Search for an address", searchMarina: "Search for a marina", loading: "Searching…", resolving: "Loading address…",
    offline: "Search is unavailable. You can still enter the address manually.", marinaOffline: "Search is unavailable. Choose an existing harbour or enter one manually.",
    empty: "No matches found.", confirm: "Confirm address", cancel: "Discard edits", manual: "Address details (manual entry available)",
    selected: "Suggested address. Check the details before confirming.", confirmed: "Address confirmed for this form.",
    numberless: "This address has no house number", harbour: "Choose an existing harbour", none: "Select a harbour",
    candidate: "Suggest for review", linked: "Already linked", submitted: "Suggestion sent for review.", clarify: "Suggestions cannot be used for bookings until approved.",
    fields: ["Recipient or company", "Street", "House number", "Unit or addition", "Address line 2 / PO box", "Postal code", "City", "State or region", "Country code (ISO, e.g. NL)"] },
  nl: { searchAddress: "Adres zoeken", searchMarina: "Jachthaven zoeken", loading: "Zoeken…", resolving: "Adres laden…",
    offline: "Zoeken is niet beschikbaar. U kunt het adres handmatig invoeren.", marinaOffline: "Zoeken is niet beschikbaar. Kies een bestaande haven of voer er handmatig een in.",
    empty: "Geen resultaten.", confirm: "Adres bevestigen", cancel: "Wijzigingen negeren", manual: "Adresgegevens (ook handmatig in te voeren)",
    selected: "Voorgesteld adres. Controleer de gegevens voordat u het bevestigt.", confirmed: "Adres bevestigd voor dit formulier.",
    numberless: "Dit adres heeft geen huisnummer", harbour: "Kies een bestaande haven", none: "Kies een haven",
    candidate: "Ter beoordeling voorstellen", linked: "Al gekoppeld", submitted: "Voorstel ingediend ter beoordeling.", clarify: "Voorgestelde havens zijn pas na goedkeuring beschikbaar voor boekingen.",
    fields: ["Ontvanger of bedrijf", "Straat", "Huisnummer", "Toevoeging", "Adresregel 2 / postbus", "Postcode", "Plaats", "Provincie of regio", "Landcode (ISO, bijv. NL)"] },
  de: { searchAddress: "Adresse suchen", searchMarina: "Yachthafen suchen", loading: "Suche läuft…", resolving: "Adresse wird geladen…",
    offline: "Die Suche ist nicht verfügbar. Sie können die Adresse manuell eingeben.", marinaOffline: "Die Suche ist nicht verfügbar. Wählen Sie einen vorhandenen Hafen oder geben Sie einen manuell ein.",
    empty: "Keine Treffer.", confirm: "Adresse bestätigen", cancel: "Änderungen verwerfen", manual: "Adressdaten (auch manuell eingeben)",
    selected: "Adressvorschlag. Prüfen Sie die Angaben vor der Bestätigung.", confirmed: "Adresse für dieses Formular bestätigt.",
    numberless: "Diese Adresse hat keine Hausnummer", harbour: "Vorhandenen Hafen auswählen", none: "Hafen auswählen",
    candidate: "Zur Prüfung vorschlagen", linked: "Bereits verknüpft", submitted: "Vorschlag zur Prüfung eingereicht.", clarify: "Vorgeschlagene Häfen sind erst nach der Freigabe buchbar.",
    fields: ["Empfänger oder Firma", "Straße", "Hausnummer", "Zusatz", "Adresszeile 2 / Postfach", "Postleitzahl", "Ort", "Bundesland oder Region", "Ländercode (ISO, z. B. NL)"] },
  fr: { searchAddress: "Rechercher une adresse", searchMarina: "Rechercher un port", loading: "Recherche…", resolving: "Chargement de l’adresse…",
    offline: "La recherche n’est pas disponible. Vous pouvez saisir l’adresse manuellement.", marinaOffline: "La recherche n’est pas disponible. Choisissez un port existant ou saisissez-en un manuellement.",
    empty: "Aucun résultat.", confirm: "Confirmer l’adresse", cancel: "Annuler les modifications", manual: "Détails de l’adresse (saisie manuelle possible)",
    selected: "Adresse suggérée. Vérifiez les détails avant de confirmer.", confirmed: "Adresse confirmée pour ce formulaire.",
    numberless: "Cette adresse n’a pas de numéro", harbour: "Choisir un port existant", none: "Sélectionner un port",
    candidate: "Proposer pour vérification", linked: "Déjà lié", submitted: "Proposition envoyée pour vérification.", clarify: "Les ports proposés ne sont réservables qu’après approbation.",
    fields: ["Destinataire ou société", "Rue", "Numéro", "Complément", "Adresse ligne 2 / boîte postale", "Code postal", "Ville", "Région", "Code pays (ISO, p. ex. NL)"] },
};

/** French for the inline picker texts, keyed by the English text. */
const pickerFr: Record<string, string> = {
  "Country filter (ISO code, optional)": "Filtre pays (code ISO, facultatif)", "Public marina directory · no booking access": "Annuaire public des ports · pas de réservation",
  "Confirm place description": "Confirmer la description du lieu", "Other / enter a marina manually": "Autre / saisir un port manuellement",
  "Marina name": "Nom du port", City: "Ville", "Country code": "Code pays", Note: "Remarque",
};

const fields = ["recipient_or_company", "street", "house_number", "addition", "address_line2", "postal_code", "city", "administrative_area", "country"];

export function AddressMarinaPicker(props: PickerProps) {
  const { kind, title, locale } = props;
  const t = copy[locale];
  const text = (en: string, nl: string, de: string) => locale === "nl" ? nl : locale === "de" ? de : locale === "fr" ? pickerFr[en] ?? en : en;
  const [query, setQuery] = useState("");
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [marinas, setMarinas] = useState<MarinaResults>();
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "resolving" | "offline">("idle");
  const [edit, setEdit] = useState<AddressAnswer | null>(null);
  const [submitted, setSubmitted] = useState<string[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestionError, setSuggestionError] = useState("");
  const [manual, setManual] = useState({ name: "", city: "", country_iso2: "", note: "" });
  const [manualSent, setManualSent] = useState(false);
  const [country, setCountry] = useState("");
  const token = useRef<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const work = useRef<{ abort: AbortController; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const address = kind === "address" ? edit ?? props.value : null;
  const own = kind === "marina" ? marinas?.locations.filter(({ location_id, attachable }) => attachable !== false && props.locations.some(({ id }) => id === location_id)) ?? [] : [];

  function stopLookup() {
    work.current?.abort.abort();
    clearTimeout(work.current?.timer);
    work.current = null;
  }

  useEffect(() => stopLookup, []);

  function clearLookup() {
    stopLookup();
    token.current = null;
    setQuery("");
    setPredictions([]);
    setMarinas(undefined);
    setStatus("idle");
  }

  function searchChanged(next: string) {
    setQuery(next);
    const input = next.trim();
    if (input === query.trim()) return;
    stopLookup();
    setPredictions([]);
    setMarinas(undefined);
    setSuggestionError("");
    if (input.length < 3) {
      token.current = null;
      setStatus("idle");
      return;
    }
    const countryFilter = typeof address?.country === "string" && /^[A-Z]{2}$/.test(address.country) ? address.country : (/^[A-Z]{2}$/.test(country) ? country : undefined);
    const abort = new AbortController();
    setStatus("loading");
    work.current = { abort, timer: setTimeout(async () => {
      try {
        if (kind === "address") {
          token.current ??= crypto.randomUUID();
          const { data } = await api<Prediction[]>("/places/autocomplete", {
            method: "POST", signal: abort.signal, body: { input, country_iso2: countryFilter, kind, session_token: token.current, locale },
          });
          if (!abort.signal.aborted) setPredictions(data);
        } else {
          const { data } = await api<MarinaResults>("/marinas/search", { method: "POST", signal: abort.signal, body: { query: input, country_iso2: countryFilter } });
          if (!abort.signal.aborted) setMarinas(data);
        }
        if (!abort.signal.aborted) setStatus("ready");
      } catch {
        if (!abort.signal.aborted) setStatus("offline");
      }
    }, 300) };
  }

  async function resolve(placeId: string) {
    if (props.kind !== "address" || !token.current || !predictions.some(item => item.place_id === placeId) || status !== "ready") return;
    const session_token = token.current;
    clearLookup();
    const abort = new AbortController();
    work.current = { abort };
    setStatus("resolving");
    props.onPendingChange(true);
    try {
      const { data } = await api<Resolution>("/places/resolve", { method: "POST", signal: abort.signal, body: { place_id: placeId, session_token, kind, locale } });
      if (abort.signal.aborted) return;
      const parts = Object.fromEntries(fields.flatMap((key) => data.address[key] ? [[key, data.address[key]]] : []));
      setEdit({ ...parts, place_id: data.place_id, source: "google_selected" });
      setStatus("idle");
    } catch {
      if (!abort.signal.aborted) {
        setStatus("offline");
        props.onPendingChange(edit !== null);
      }
    }
  }

  function editAddress(key: string, value: string | boolean) {
    if (props.kind !== "address") return;
    if (status !== "offline") clearLookup();
    const next = { ...(address ?? {}) };
    delete next.latitude;
    delete next.longitude;
    delete next.location_precision;
    delete next.display_label;
    delete next.formatted;
    if (value) next[key] = value;
    else delete next[key];
    if (key === "no_house_number" && value) delete next.house_number;
    if (key === "house_number" && value) delete next.no_house_number;
    next.source = next.place_id ? "user_edited" : "manual";
    setEdit(next);
    props.onPendingChange(true);
  }

  function finishAddress(save: boolean) {
    if (props.kind !== "address") return;
    if (save && edit) {
      const next: AddressAnswer = {};
      for (const [key, value] of Object.entries(edit)) {
        const part = typeof value === "string" ? value.trim() : value;
        if (part !== "") next[key] = part;
      }
      props.onConfirm(fields.some((key) => next[key]) ? next : null);
    }
    setEdit(null);
    clearLookup();
    props.onPendingChange(false);
  }

  async function suggest(candidate: Candidate) {
    setSuggestionError("");
    setSuggesting(true);
    try {
      await mutation("/marinas/suggestions", "POST", { place_id: candidate.place_id });
      setSubmitted((current) => [...current, candidate.place_id]);
    } catch (error) {
      setSuggestionError(errorMessage(error));
    } finally {
      setSuggesting(false);
    }
  }

  async function requestManual() {
    if (!manual.name.trim() || suggesting) return;
    setSuggesting(true); setSuggestionError("");
    try {
      await mutation("/marinas/suggestions", "POST", Object.fromEntries(Object.entries(manual).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value)));
      setManualSent(true);
    } catch (error) { setSuggestionError(errorMessage(error)); }
    finally { setSuggesting(false); }
  }

  return <fieldset className="address-marina-picker" onKeyDown={(event) => {
    if (event.key === "Escape" && (query || status === "resolving")) {
      event.preventDefault();
      clearLookup();
      if (props.kind === "address") props.onPendingChange(edit !== null);
      search.current?.focus();
    }
  }}>
    <legend>{title}</legend>
    {kind === "marina" && <label>{text("Country filter (ISO code, optional)", "Landfilter (ISO-code, optioneel)", "Landfilter (ISO-Code, optional)")}
      <input value={country} maxLength={2} pattern="[A-Z]{2}" onChange={event => { clearLookup(); setCountry(event.target.value.toUpperCase().replace(/[^A-Z]/g, "")); }} />
    </label>}
    <label>{kind === "address" ? t.searchAddress : t.searchMarina}
      <input ref={search} type="search" value={query} maxLength={120} autoComplete="off" onChange={(event) => {
        if (status === "resolving" && props.kind === "address") props.onPendingChange(edit !== null);
        searchChanged(event.target.value);
      }} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
    </label>
    <div role="status">
      {status === "loading" ? t.loading : status === "resolving" ? t.resolving
        : status === "offline" || (marinas && marinas.google_status !== "ok") ? (kind === "address" ? t.offline : t.marinaOffline)
        : status === "ready" && !predictions.length && !own.length && !marinas?.directory?.length && !marinas?.google.length ? t.empty : ""}
    </div>
    {kind === "address" && predictions.length > 0 && <div className="location-google-results">
      <ul>{predictions.map(({ place_id, label }) => <li key={place_id}><button type="button" onClick={() => void resolve(place_id)}>{label}</button></li>)}</ul>
      <small className="location-google-credit" translate="no">Google Maps</small>
    </div>}
    {props.kind === "address" && <>
      <fieldset className={edit?.source === "google_selected" ? "location-google-results" : undefined}>
        <legend>{t.manual}</legend>
        {edit?.source === "google_selected" && <p role="status">{t.selected} <small className="location-google-credit" translate="no">Google Maps</small></p>}
        {fields.map((key, index) => <label key={key}>{t.fields[index]}
          <input maxLength={key === "country" ? 2 : 500} disabled={key === "house_number" && address?.no_house_number === true}
            value={String(address?.[key] ?? "")} onChange={(event) => editAddress(key, key === "country" ? event.target.value.toUpperCase() : event.target.value)} />
        </label>)}
        <label className="workspace-checkbox"><input type="checkbox" checked={address?.no_house_number === true} onChange={(event) => editAddress("no_house_number", event.target.checked)} />{t.numberless}</label>
      </fieldset>
      {edit && <div className="workspace-actions">
        <button type="button" disabled={status === "resolving" || (Boolean(edit.country) && !/^[A-Z]{2}$/.test(String(edit.country)))} onClick={() => finishAddress(true)}>{t.confirm}</button>
        <button type="button" onClick={() => finishAddress(false)}>{t.cancel}</button>
      </div>}
      {!edit && props.value?.source && <small role="status">{t.confirmed}</small>}
    </>}
    {props.kind === "marina" && <>
      {own.length > 0 && <ul>{own.map(({ location_id, name, city, country_iso2 }) => <li key={location_id}>
        <button type="button" onClick={() => { props.onConfirm(location_id); clearLookup(); }}>{[name, city, country_iso2].filter(Boolean).join(" · ")}</button>
      </li>)}</ul>}
      <label>{t.harbour}<Select value={props.value} onChange={(event) => { props.onConfirm(event.target.value); clearLookup(); }}>
        <option value="">{props.emptyLocationLabel ?? t.none}</option>
        {props.locations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </Select></label>
      {!!marinas?.directory?.length && <div><h4>{text("Public marina directory · no booking access", "Openbare havengids · geen boekingstoegang", "Öffentliches Hafenverzeichnis · kein Buchungszugriff")}</h4>
        <ul>{marinas.directory.map(item => <li key={item.location_id}>{[item.name, item.city, item.country_iso2].filter(Boolean).join(" · ")}
          {props.onDescription && <button type="button" onClick={() => { props.onConfirm(""); props.onDescription?.([item.name, item.city, item.country_iso2].filter(Boolean).join(" · ")); clearLookup(); }}>{text("Confirm place description", "Plaatsomschrijving bevestigen", "Ortsbeschreibung bestätigen")}</button>}
        </li>)}</ul></div>}
      {marinas && marinas.google.length > 0 && <div className="location-google-results">
        <p>{t.clarify}</p>
        <ul>{marinas.google.map((candidate) => <li key={candidate.place_id}>
          {[candidate.name, candidate.city, candidate.country_iso2].filter(Boolean).join(" · ")}{" "}
          <MarinaMap name={candidate.name} placeId={candidate.place_id} city={candidate.city} country={candidate.country_iso2} latitude={candidate.geo?.latitude} longitude={candidate.geo?.longitude} locale={locale} />
          {props.onDescription && <button type="button" onClick={() => { props.onConfirm(""); props.onDescription?.([candidate.name, candidate.city, candidate.country_iso2].filter(Boolean).join(" · ")); clearLookup(); }}>{text("Confirm place description", "Plaatsomschrijving bevestigen", "Ortsbeschreibung bestätigen")}</button>}
          {candidate.linked_location_id ? <span>{t.linked}</span> : submitted.includes(candidate.place_id) ? <span role="status">{t.submitted}</span>
            : props.allowSuggestions && <button type="button" disabled={suggesting} onClick={() => void suggest(candidate)}>{t.candidate}</button>}
        </li>)}</ul>
        <small className="location-google-credit" translate="no">Google Maps</small>
      </div>}
      {(props.allowSuggestions || props.onDescription) && <ModalAction label={text("Other / enter a marina manually", "Anders / haven handmatig invoeren", "Andere / Hafen manuell eingeben")}>
        <p>{t.clarify}</p>
        {(["name", "city", "country_iso2", "note"] as const).filter(key => key !== "note" || props.allowSuggestions).map((key, index) => <label key={key}>{text(["Marina name", "City", "Country code", "Note"][index], ["Havennaam", "Plaats", "Landcode", "Toelichting"][index], ["Hafenname", "Ort", "Ländercode", "Anmerkung"][index])}
          <input value={manual[key]} maxLength={key === "country_iso2" ? 2 : key === "note" ? 500 : 191} onChange={event => { setManualSent(false); setManual({ ...manual, [key]: key === "country_iso2" ? event.target.value.toUpperCase() : event.target.value }); }} />
        </label>)}
        {props.onDescription && <button type="button" disabled={manual.name.trim().length < 2 || (!!manual.country_iso2 && !/^[A-Z]{2}$/.test(manual.country_iso2))} onClick={() => { props.onConfirm(""); props.onDescription?.([manual.name.trim(), manual.city.trim(), manual.country_iso2].filter(Boolean).join(" · ")); }}>{text("Confirm place description", "Plaatsomschrijving bevestigen", "Ortsbeschreibung bestätigen")}</button>}
        {props.allowSuggestions && <button type="button" disabled={suggesting || manualSent || manual.name.trim().length < 2 || (!!manual.country_iso2 && !/^[A-Z]{2}$/.test(manual.country_iso2))} onClick={() => void requestManual()}>{t.candidate}</button>}
        {manualSent && <p role="status">{t.submitted}</p>}
        {suggestionError && <p role="alert">{suggestionError}</p>}
      </ModalAction>}
      {suggestionError && <p role="alert">{suggestionError}</p>}
    </>}
  </fieldset>;
}

export function MarinaMap({ name, placeId, city, country, latitude, longitude, locale }: { name: string; placeId?: string | null; city?: string | null; country?: string | null; latitude?: number | null; longitude?: number | null; locale: Locale }) {
  const [open, setOpen] = useState(false);
  const query = [name, city, country].filter(Boolean).join(", ");
  const point = typeof latitude === "number" && typeof longitude === "number" && Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? `${latitude},${longitude}` : query;
  const url = new URL("https://www.google.com/maps/search/");
  url.searchParams.set("api", "1"); url.searchParams.set("query", query);
  if (placeId) url.searchParams.set("query_place_id", placeId);
  return <details onToggle={event => setOpen(event.currentTarget.open)}><summary>{locale === "nl" ? "Kaart bekijken" : locale === "de" ? "Karte ansehen" : locale === "fr" ? "Voir la carte" : "Map preview"}</summary>
    {open && <iframe title={query} loading="lazy" referrerPolicy="no-referrer" src={`https://maps.google.com/maps?q=${encodeURIComponent(point)}&output=embed`} style={{ width: "100%", maxWidth: 480, height: 220, border: 0 }} />}
    <a href={url.toString()} target="_blank" rel="noopener noreferrer">Google Maps · {query}</a>
    <small>{locale === "nl" ? "Geschatte locatie; ligplaats en toegang moeten worden gecontroleerd." : locale === "de" ? "Ungefähre Lage; Liegeplatz und Zufahrt müssen geprüft werden." : locale === "fr" ? "Emplacement approximatif ; l’anneau et l’accès doivent être vérifiés." : "Approximate location; berth and entrance need verification."}</small>
  </details>;
}
