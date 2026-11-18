"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage, mutation } from "../api-client";

type Locale = "nl" | "en" | "de";
export type AddressAnswer = Record<string, string | number | boolean>;
type Prediction = { place_id: string; label: string };
type Resolution = { place_id: string; address: Record<string, string | null> };
type Marina = { location_id: string; name: string; city: string | null; country_iso2: string | null };
type Candidate = Omit<Marina, "location_id"> & { place_id: string; linked_location_id: string | null };
type MarinaResults = { locations: Marina[]; google: Candidate[]; google_status: string };
type ScopeLocation = { id: string; name: string };
type PickerProps = { title: string; locale: Locale } & (
  | { kind: "address"; value: AddressAnswer | null; onConfirm: (value: AddressAnswer | null) => void; onPendingChange: (pending: boolean) => void }
  | { kind: "marina"; locations: ScopeLocation[]; value: string; onConfirm: (id: string) => void; allowSuggestions?: boolean; emptyLocationLabel?: string }
);

const copy = {
  en: { searchAddress: "Search for an address", searchMarina: "Search for a marina", loading: "Searching…", resolving: "Loading address…",
    offline: "Search is unavailable. You can still enter the address manually.", marinaOffline: "Search is unavailable. Choose a harbour from the list below.",
    empty: "No matches found.", confirm: "Confirm address", cancel: "Discard edits", manual: "Address details (manual entry available)",
    selected: "Suggested address. Check the details before confirming.", confirmed: "Address confirmed for this form.",
    numberless: "This address has no house number", harbour: "Choose an existing harbour", none: "Select a harbour",
    candidate: "Suggest for review", linked: "Already linked", submitted: "Suggestion sent for review.", clarify: "Suggestions cannot be used for bookings until approved.",
    fields: ["Recipient or company", "Street", "House number", "Unit or addition", "Address line 2 / PO box", "Postal code", "City", "State or region", "Country code (ISO, e.g. NL)"] },
  nl: { searchAddress: "Adres zoeken", searchMarina: "Jachthaven zoeken", loading: "Zoeken…", resolving: "Adres laden…",
    offline: "Zoeken is niet beschikbaar. U kunt het adres handmatig invoeren.", marinaOffline: "Zoeken is niet beschikbaar. Kies een haven uit de lijst hieronder.",
    empty: "Geen resultaten.", confirm: "Adres bevestigen", cancel: "Wijzigingen negeren", manual: "Adresgegevens (ook handmatig in te voeren)",
    selected: "Voorgesteld adres. Controleer de gegevens voordat u het bevestigt.", confirmed: "Adres bevestigd voor dit formulier.",
    numberless: "Dit adres heeft geen huisnummer", harbour: "Kies een bestaande haven", none: "Kies een haven",
    candidate: "Ter beoordeling voorstellen", linked: "Al gekoppeld", submitted: "Voorstel ingediend ter beoordeling.", clarify: "Voorgestelde havens zijn pas na goedkeuring beschikbaar voor boekingen.",
    fields: ["Ontvanger of bedrijf", "Straat", "Huisnummer", "Toevoeging", "Adresregel 2 / postbus", "Postcode", "Plaats", "Provincie of regio", "Landcode (ISO, bijv. NL)"] },
  de: { searchAddress: "Adresse suchen", searchMarina: "Yachthafen suchen", loading: "Suche läuft…", resolving: "Adresse wird geladen…",
    offline: "Die Suche ist nicht verfügbar. Sie können die Adresse manuell eingeben.", marinaOffline: "Die Suche ist nicht verfügbar. Wählen Sie einen Hafen aus der Liste unten.",
    empty: "Keine Treffer.", confirm: "Adresse bestätigen", cancel: "Änderungen verwerfen", manual: "Adressdaten (auch manuell eingeben)",
    selected: "Adressvorschlag. Prüfen Sie die Angaben vor der Bestätigung.", confirmed: "Adresse für dieses Formular bestätigt.",
    numberless: "Diese Adresse hat keine Hausnummer", harbour: "Vorhandenen Hafen auswählen", none: "Hafen auswählen",
    candidate: "Zur Prüfung vorschlagen", linked: "Bereits verknüpft", submitted: "Vorschlag zur Prüfung eingereicht.", clarify: "Vorgeschlagene Häfen sind erst nach der Freigabe buchbar.",
    fields: ["Empfänger oder Firma", "Straße", "Hausnummer", "Zusatz", "Adresszeile 2 / Postfach", "Postleitzahl", "Ort", "Bundesland oder Region", "Ländercode (ISO, z. B. NL)"] },
};

const fields = ["recipient_or_company", "street", "house_number", "addition", "address_line2", "postal_code", "city", "administrative_area", "country"];

export function AddressMarinaPicker(props: PickerProps) {
  const { kind, title, locale } = props;
  const t = copy[locale];
  const [query, setQuery] = useState("");
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [marinas, setMarinas] = useState<MarinaResults>();
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "resolving" | "offline">("idle");
  const [edit, setEdit] = useState<AddressAnswer | null>(null);
  const [submitted, setSubmitted] = useState<string[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestionError, setSuggestionError] = useState("");
  const token = useRef<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const work = useRef<{ abort: AbortController; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const address = kind === "address" ? edit ?? props.value : null;
  const own = kind === "marina" ? marinas?.locations.filter(({ location_id }) => props.locations.some(({ id }) => id === location_id)) ?? [] : [];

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
    const country = typeof address?.country === "string" && /^[A-Z]{2}$/.test(address.country) ? address.country : undefined;
    const abort = new AbortController();
    setStatus("loading");
    work.current = { abort, timer: setTimeout(async () => {
      try {
        if (kind === "address") {
          token.current ??= crypto.randomUUID();
          const { data } = await api<Prediction[]>("/places/autocomplete", {
            method: "POST", signal: abort.signal, body: { input, country_iso2: country, kind, session_token: token.current, locale },
          });
          if (!abort.signal.aborted) setPredictions(data);
        } else {
          const { data } = await api<MarinaResults>("/marinas/search", { method: "POST", signal: abort.signal, body: { query: input } });
          if (!abort.signal.aborted) setMarinas(data);
        }
        if (!abort.signal.aborted) setStatus("ready");
      } catch {
        if (!abort.signal.aborted) setStatus("offline");
      }
    }, 300) };
  }

  async function resolve(placeId: string) {
    if (props.kind !== "address" || !token.current) return;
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

  return <fieldset className="address-marina-picker" onKeyDown={(event) => {
    if (event.key === "Escape" && (query || status === "resolving")) {
      event.preventDefault();
      clearLookup();
      if (props.kind === "address") props.onPendingChange(edit !== null);
      search.current?.focus();
    }
  }}>
    <legend>{title}</legend>
    <label>{kind === "address" ? t.searchAddress : t.searchMarina}
      <input ref={search} type="search" value={query} maxLength={120} autoComplete="off" onChange={(event) => {
        if (status === "resolving" && props.kind === "address") props.onPendingChange(edit !== null);
        searchChanged(event.target.value);
      }} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
    </label>
    <div role="status">
      {status === "loading" ? t.loading : status === "resolving" ? t.resolving
        : status === "offline" || (marinas && marinas.google_status !== "ok") ? (kind === "address" ? t.offline : t.marinaOffline)
        : status === "ready" && !predictions.length && !own.length && !marinas?.google.length ? t.empty : ""}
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
      <label>{t.harbour}<select value={props.value} onChange={(event) => { props.onConfirm(event.target.value); clearLookup(); }}>
        <option value="">{props.emptyLocationLabel ?? t.none}</option>
        {props.locations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      {marinas && marinas.google.length > 0 && <div className="location-google-results">
        <p>{t.clarify}</p>
        <ul>{marinas.google.map((candidate) => <li key={candidate.place_id}>
          {[candidate.name, candidate.city, candidate.country_iso2].filter(Boolean).join(" · ")}{" "}
          {candidate.linked_location_id ? <span>{t.linked}</span> : submitted.includes(candidate.place_id) ? <span role="status">{t.submitted}</span>
            : props.allowSuggestions && <button type="button" disabled={suggesting} onClick={() => void suggest(candidate)}>{t.candidate}</button>}
        </li>)}</ul>
        <small className="location-google-credit" translate="no">Google Maps</small>
      </div>}
      {suggestionError && <p role="alert">{suggestionError}</p>}
    </>}
  </fieldset>;
}
