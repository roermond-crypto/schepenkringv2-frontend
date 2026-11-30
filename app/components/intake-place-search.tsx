"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../api-client";
import type { Place } from "../quick-start";

type Prediction = { place_id: string; label: string };
type Marina = { location_id: string; name: string };
type Resolution = { place_id: string; display_label: string; address: Place; geo: { latitude: number; longitude: number; precision: string } | null };
export function IntakePlaceSearch({ kind, value, onChange, embed = false }: { kind: "address" | "marina"; value?: Place | null; onChange: (value: Place | null) => void; embed?: boolean }) {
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
      const body = { input: query, kind, session_token: token.current, locale: "nl", ...(country ? { country_iso2: country } : {}) };
      const responses = await Promise.allSettled([
        api<Prediction[]>("/seller-intakes/places/autocomplete", { method: "POST", body, signal: controller.signal }),
        kind === "marina" && !embed && process.env.NEXT_PUBLIC_PLATFORM_BRAND !== "schepenkring" ? api<Marina[]>("/seller-intakes/places/marinas", { method: "POST", body: { query, ...(country ? { country_iso2: country } : {}) }, signal: controller.signal }) : Promise.resolve({ data: [] as Marina[] }),
      ]);
      if (controller.signal.aborted || generation.current !== current) return;
      if (responses[0].status === "fulfilled") { setResults(responses[0].value.data); setNotice(responses[0].value.data.length ? "" : "Geen Google-resultaten. Handmatig invoeren kan hieronder."); }
      else setNotice("Zoeken is niet beschikbaar. Voer de gegevens handmatig in.");
      if (responses[1].status === "fulfilled") setMarinas(responses[1].value.data);
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, country, kind, embed]);
  async function select(result: Prediction) {
    const current = ++generation.current;
    setResolving(true); setNotice("");
    try {
      const { data } = await api<Resolution>("/seller-intakes/places/resolve", { method: "POST", body: { place_id: result.place_id, session_token: token.current, kind, locale: "nl" } });
      if (generation.current !== current) return;
      const geo: Place = data.geo ? { latitude: data.geo.latitude, longitude: data.geo.longitude } : {};
      setCandidate(kind === "address" ? { ...data.address, display_label: data.display_label, source: "google_selected", ...(data.geo ? { place_id: data.place_id, ...geo } : {}) } : { label: data.display_label || result.label, ...(data.geo ? { place_id: data.place_id, ...geo } : {}) });
    } catch { setNotice("Dit resultaat kon niet worden geladen. Probeer opnieuw of voer handmatig in."); }
    finally { token.current = ""; setResolving(false); }
  }
  return <fieldset className="quick-place"><legend>{kind === "address" ? "Adres (optioneel)" : "Ligplaats (optioneel)"}</legend>
    <label>Landcode (optioneel)<input maxLength={2} placeholder="NL" value={country} onChange={event => setCountry(event.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} /></label>
    <label>{kind === "address" ? "Adres zoeken" : "Ligplaats zoeken"}<input value={query} maxLength={200} onChange={event => { setQuery(event.target.value); setCandidate(null); }} /></label>
    {marinas.map(item => <button type="button" className="seller-secondary" key={item.location_id} onClick={() => setCandidate({ label: item.name, location_id: item.location_id })}>{item.name} · NS jachthaven</button>)}
    {results.map(item => <button type="button" className="seller-secondary" disabled={resolving} key={item.place_id} onClick={() => void select(item)}>{item.label}</button>)}
    {notice && <p role="status">{notice}</p>}
    {candidate && <div><p>Controleer: {String(candidate.display_label ?? candidate.label ?? "")}</p><button type="button" onClick={() => { onChange(candidate); setCandidate(null); setQuery(""); }}>Suggestie bevestigen</button><p>Een suggestie bewijst geen eigendom of exacte ligplaats.</p></div>}
    {kind === "marina" ? <label>Bevestigde ligplaats / handmatig<input maxLength={300} value={String(value?.label ?? "")} onChange={event => onChange({ label: event.target.value })} /></label> : <details><summary>Adres handmatig invoeren of aanpassen</summary><div className="seller-fields">{[["street", "Straat"], ["house_number", "Huisnummer"], ["addition", "Toevoeging"], ["postal_code", "Postcode (indien van toepassing)"], ["city", "Plaats"], ["administrative_area", "Regio"], ["country", "Landcode"]].map(([key, label]) => <label key={key}>{label}<input value={String(value?.[key] ?? "")} maxLength={key === "country" ? 2 : 300} onChange={event => { const { place_id: _id, latitude: _lat, longitude: _lng, ...manual } = value ?? {}; onChange({ ...manual, [key]: key === "country" ? event.target.value.toUpperCase() : event.target.value, source: "manual" }); }} /></label>)}</div></details>}
  </fieldset>;
}
