"use client";

import { Select } from "./ui-select";
import { useState } from "react";
import { mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { MarinaMap } from "./address-marina-picker";
import type { Locale } from "../i18n";

type Suggestion = { id: string; source: string; name: string; city: string | null; country_iso2: string | null; place_id: string | null; note: string | null; latitude?: number | null; longitude?: number | null };

export function MarinaReviews({ locale }: { locale: Locale }) {
  const suggestions = useApi<Suggestion[]>("/marinas/suggestions");
  const locations = useApi<{ id: string; name: string }[]>("/locations?type=marina");
  const t = (en: string, nl: string, de: string) => locale === "nl" ? nl : locale === "de" ? de : en;
  return <section className="workspace-panel"><h3>{t("Marina requests to review", "Havenverzoeken beoordelen", "Hafenanfragen prüfen")}</h3>
    <button type="button" onClick={() => { suggestions.reload(); locations.reload(); }}>{t("Refresh requests", "Verzoeken vernieuwen", "Anfragen aktualisieren")}</button>
    <ApiState error={suggestions.error} retry={suggestions.reload}>{suggestions.result && <>
      {!suggestions.result.data.length && <p>{t("No pending requests.", "Geen openstaande verzoeken.", "Keine offenen Anfragen.")}</p>}
      <ApiState error={locations.error} retry={locations.reload}>{locations.result && suggestions.result.data.map(item => <Review key={item.id} item={item} locations={locations.result!.data} locale={locale} reload={suggestions.reload} />)}</ApiState>
    </>}</ApiState>
  </section>;
}

function Review({ item, locations, locale, reload }: { item: Suggestion; locations: { id: string; name: string }[]; locale: Locale; reload: () => void }) {
  const [location, setLocation] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const t = (en: string, nl: string, de: string) => locale === "nl" ? nl : locale === "de" ? de : en;
  async function decide(decision: "link" | "reject") {
    if (pending || reason.trim().length < 3 || (decision === "link" && !location)) return;
    setPending(true); setError(undefined);
    try {
      await mutation(`/marinas/suggestions/${item.id}/review`, "POST", { decision, reason: reason.trim(), ...(decision === "link" ? { location_id: location } : {}) });
      reload();
    } catch (failure) { setError(failure); }
    finally { setPending(false); }
  }
  return <fieldset className="workspace-fields" disabled={pending}><legend>{[item.name, item.city, item.country_iso2].filter(Boolean).join(" · ")}</legend>
    <p>{item.source === "manual" ? t("Manual request", "Handmatig verzoek", "Manuelle Anfrage") : "Google Maps"}{item.place_id && ` · ${item.place_id}`}</p>
    {item.note && <p>{item.note}</p>}
    <MarinaMap name={item.name} city={item.city} country={item.country_iso2} placeId={item.place_id} latitude={item.latitude} longitude={item.longitude} locale={locale} />
    <label>{t("Match an existing approved marina", "Koppel een bestaande goedgekeurde haven", "Vorhandenen freigegebenen Hafen zuordnen")}
      <Select value={location} onChange={event => setLocation(event.target.value)}><option value="">—</option>{locations.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</Select>
    </label>
    <label>{t("Review reason", "Reden voor beoordeling", "Begründung")}<textarea value={reason} minLength={3} maxLength={500} onChange={event => setReason(event.target.value)} /></label>
    <div className="workspace-actions"><button type="button" disabled={!location || reason.trim().length < 3} onClick={() => void decide("link")}>{t("Approve and link", "Goedkeuren en koppelen", "Freigeben und verknüpfen")}</button>
      <button type="button" disabled={reason.trim().length < 3} onClick={() => void decide("reject")}>{t("Reject request", "Verzoek afwijzen", "Anfrage ablehnen")}</button></div>
    {error != null && <ApiState error={error} />}
  </fieldset>;
}
