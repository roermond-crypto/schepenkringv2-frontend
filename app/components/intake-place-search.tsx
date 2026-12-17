"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../api-client";
import { translate, type Locale, type Translation } from "../i18n";
import type { Place } from "../quick-start";

type Prediction = { place_id: string; label: string };
type Marina = { location_id: string; name: string };
type Resolution = { place_id: string; display_label: string; address: Place; geo: { latitude: number; longitude: number; precision: string } | null };

const addressFields: [string, Translation][] = [
  ["street", { nl: "Straat", en: "Street", de: "Straße", fr: "Rue" }],
  ["house_number", { nl: "Huisnummer", en: "House number", de: "Hausnummer", fr: "Numéro" }],
  ["addition", { nl: "Toevoeging", en: "Addition", de: "Zusatz", fr: "Complément" }],
  ["postal_code", { nl: "Postcode (indien van toepassing)", en: "Postal code (if applicable)", de: "Postleitzahl (falls vorhanden)", fr: "Code postal (le cas échéant)" }],
  ["city", { nl: "Plaats", en: "City", de: "Ort", fr: "Ville" }],
  ["administrative_area", { nl: "Regio", en: "Region", de: "Region", fr: "Région" }],
  ["country", { nl: "Landcode", en: "Country code", de: "Ländercode", fr: "Code pays" }],
];

/**
 * Address or mooring lookup through the guest Places endpoints (no account needed), with manual entry.
 * Used by the seller Quick Start and the public broker-contact form.
 */
export function IntakePlaceSearch({ kind, value, onChange, embed = false, locale = "nl", marinaDirectory = true }: { kind: "address" | "marina"; value?: Place | null; onChange: (value: Place | null) => void; embed?: boolean; locale?: Locale; marinaDirectory?: boolean }) {
  const t = (text: Translation) => translate(locale, text);
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("");
  const [results, setResults] = useState<Prediction[]>([]);
  const [marinas, setMarinas] = useState<Marina[]>([]);
  const [candidate, setCandidate] = useState<Place | null>(null);
  const [notice, setNotice] = useState("");
  const [resolving, setResolving] = useState(false);
  const token = useRef("");
  const generation = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    const current = ++generation.current;
    setResults([]); setMarinas([]);
    if (query.trim().length < 3) return () => controller.abort();
    const timer = setTimeout(async () => {
      token.current ||= crypto.randomUUID();
      const body = { input: query, kind, session_token: token.current, locale, ...(country ? { country_iso2: country } : {}) };
      const responses = await Promise.allSettled([
        api<Prediction[]>("/seller-intakes/places/autocomplete", { method: "POST", body, signal: controller.signal }),
        kind === "marina" && marinaDirectory && !embed && process.env.NEXT_PUBLIC_PLATFORM_BRAND !== "schepenkring" ? api<Marina[]>("/seller-intakes/places/marinas", { method: "POST", body: { query, ...(country ? { country_iso2: country } : {}) }, signal: controller.signal }) : Promise.resolve({ data: [] as Marina[] }),
      ]);
      if (controller.signal.aborted || generation.current !== current) return;
      if (responses[0].status === "fulfilled") { setResults(responses[0].value.data); setNotice(responses[0].value.data.length ? "" : t({ nl: "Geen Google-resultaten. Handmatig invoeren kan hieronder.", en: "No Google results. You can enter it manually below.", de: "Keine Google-Ergebnisse. Sie können die Angaben unten manuell eingeben.", fr: "Aucun résultat Google. Vous pouvez saisir les données ci-dessous." })); }
      else setNotice(t({ nl: "Zoeken is niet beschikbaar. Voer de gegevens handmatig in.", en: "Search is unavailable. Enter the details manually.", de: "Die Suche ist nicht verfügbar. Geben Sie die Angaben manuell ein.", fr: "La recherche n’est pas disponible. Saisissez les données manuellement." }));
      if (responses[1].status === "fulfilled") setMarinas(responses[1].value.data);
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, country, kind, embed, locale, marinaDirectory]);
  async function select(result: Prediction) {
    const current = ++generation.current;
    setResolving(true); setNotice("");
    try {
      const { data } = await api<Resolution>("/seller-intakes/places/resolve", { method: "POST", body: { place_id: result.place_id, session_token: token.current, kind, locale } });
      if (generation.current !== current) return;
      const geo: Place = data.geo ? { latitude: data.geo.latitude, longitude: data.geo.longitude } : {};
      setCandidate(kind === "address" ? { ...data.address, display_label: data.display_label, source: "google_selected", ...(data.geo ? { place_id: data.place_id, ...geo } : {}) } : { label: data.display_label || result.label, ...(data.geo ? { place_id: data.place_id, ...geo } : {}) });
    } catch { setNotice(t({ nl: "Dit resultaat kon niet worden geladen. Probeer opnieuw of voer handmatig in.", en: "This result could not be loaded. Try again or enter it manually.", de: "Dieses Ergebnis konnte nicht geladen werden. Versuchen Sie es erneut oder geben Sie es manuell ein.", fr: "Ce résultat n’a pas pu être chargé. Réessayez ou saisissez-le manuellement." })); }
    finally { token.current = ""; setResolving(false); }
  }
  return <fieldset className="quick-place"><legend>{kind === "address" ? t({ nl: "Adres (optioneel)", en: "Address (optional)", de: "Adresse (optional)", fr: "Adresse (facultatif)" }) : t({ nl: "Ligplaats (optioneel)", en: "Mooring (optional)", de: "Liegeplatz (optional)", fr: "Emplacement (facultatif)" })}</legend>
    <label>{t({ nl: "Landcode (optioneel)", en: "Country code (optional)", de: "Ländercode (optional)", fr: "Code pays (facultatif)" })}<input maxLength={2} placeholder="NL" value={country} onChange={event => setCountry(event.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} /></label>
    <label>{kind === "address" ? t({ nl: "Adres zoeken", en: "Search for an address", de: "Adresse suchen", fr: "Rechercher une adresse" }) : t({ nl: "Ligplaats zoeken", en: "Search for a mooring", de: "Liegeplatz suchen", fr: "Rechercher un emplacement" })}<input value={query} maxLength={200} onChange={event => { setQuery(event.target.value); setCandidate(null); }} /></label>
    {marinas.map(item => <button type="button" className="seller-secondary" key={item.location_id} onClick={() => setCandidate({ label: item.name, location_id: item.location_id })}>{item.name} · {t({ nl: "NS jachthaven", en: "NS marina", de: "NS-Yachthafen", fr: "Port NS" })}</button>)}
    {results.map(item => <button type="button" className="seller-secondary" disabled={resolving} key={item.place_id} onClick={() => void select(item)}>{item.label}</button>)}
    {(results.length > 0 || candidate?.place_id) && <small className="location-google-credit" translate="no">Google Maps</small>}
    {notice && <p role="status">{notice}</p>}
    {candidate && <div><p>{t({ nl: "Controleer", en: "Check", de: "Bitte prüfen", fr: "Vérifiez" })}: {String(candidate.display_label ?? candidate.label ?? "")}</p><button type="button" onClick={() => { onChange(candidate); setCandidate(null); setQuery(""); }}>{t({ nl: "Suggestie bevestigen", en: "Confirm suggestion", de: "Vorschlag bestätigen", fr: "Confirmer la suggestion" })}</button><p>{t({ nl: "Een suggestie bewijst geen eigendom of exacte ligplaats.", en: "A suggestion does not prove ownership or the exact berth.", de: "Ein Vorschlag belegt weder Eigentum noch den genauen Liegeplatz.", fr: "Une suggestion ne prouve ni la propriété ni l’emplacement exact." })}</p></div>}
    {kind === "marina" ? <label>{t({ nl: "Bevestigde ligplaats / handmatig", en: "Confirmed mooring / manual entry", de: "Bestätigter Liegeplatz / manuell", fr: "Emplacement confirmé / saisie manuelle" })}<input maxLength={300} value={String(value?.label ?? "")} onChange={event => onChange(event.target.value ? { label: event.target.value } : null)} /></label>
      : <details><summary>{t({ nl: "Adres handmatig invoeren of aanpassen", en: "Enter or adjust the address manually", de: "Adresse manuell eingeben oder anpassen", fr: "Saisir ou corriger l’adresse manuellement" })}</summary><div className="seller-fields">{addressFields.map(([key, label]) => <label key={key}>{t(label)}<input value={String(value?.[key] ?? "")} maxLength={key === "country" ? 2 : 300} onChange={event => { const { place_id: _id, latitude: _lat, longitude: _lng, ...manual } = value ?? {}; const next = { ...manual, [key]: key === "country" ? event.target.value.toUpperCase() : event.target.value, source: "manual" }; onChange(Object.entries(next).some(([field, part]) => field !== "source" && part) ? next : null); }} /></label>)}</div></details>}
  </fieldset>;
}
