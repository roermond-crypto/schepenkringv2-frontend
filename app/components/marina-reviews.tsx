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
  const organizations = useApi<{ id: string; name: string }[]>("/organizations");
  const t = (en: string, nl: string, de: string, fr: string) => locale === "nl" ? nl : locale === "de" ? de : locale === "fr" ? fr : en;
  return <section className="workspace-panel"><h3>{t("Marina requests to review", "Havenverzoeken beoordelen", "Hafenanfragen prüfen", "Demandes de port à examiner")}</h3>
    <button type="button" onClick={() => { suggestions.reload(); locations.reload(); }}>{t("Refresh requests", "Verzoeken vernieuwen", "Anfragen aktualisieren", "Actualiser les demandes")}</button>
    <ApiState error={suggestions.error} retry={suggestions.reload}>{suggestions.result && <>
      {!suggestions.result.data.length && <p>{t("No pending requests.", "Geen openstaande verzoeken.", "Keine offenen Anfragen.", "Aucune demande en attente.")}</p>}
      <ApiState error={locations.error} retry={locations.reload}>{locations.result && suggestions.result.data.map(item => <Review key={item.id} item={item} locations={locations.result!.data} organizations={organizations.result?.data ?? []} locale={locale} reload={() => { suggestions.reload(); locations.reload(); }} />)}</ApiState>
    </>}</ApiState>
  </section>;
}

function Review({ item, locations, organizations, locale, reload }: { item: Suggestion; locations: { id: string; name: string }[]; organizations: { id: string; name: string }[]; locale: Locale; reload: () => void }) {
  const [location, setLocation] = useState("");
  const [reason, setReason] = useState("");
  const [organization, setOrganization] = useState(organizations.length === 1 ? organizations[0].id : "");
  const [name, setName] = useState(item.source === "manual" ? item.name : "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const t = (en: string, nl: string, de: string, fr: string) => locale === "nl" ? nl : locale === "de" ? de : locale === "fr" ? fr : en;
  const owner = organization || (organizations.length === 1 ? organizations[0].id : "");
  async function decide(decision: "link" | "reject" | "create") {
    if (pending || reason.trim().length < 3 || (decision === "link" && !location) || (decision === "create" && (!owner || name.trim().length < 2))) return;
    setPending(true); setError(undefined);
    try {
      await mutation(`/marinas/suggestions/${item.id}/review`, "POST", { decision, reason: reason.trim(), ...(decision === "link" ? { location_id: location } : {}),
        ...(decision === "create" ? { organization_id: owner, name: name.trim(), ...(item.city ? { city: item.city } : {}), ...(item.country_iso2 ? { country_iso2: item.country_iso2 } : {}) } : {}) });
      reload();
    } catch (failure) { setError(failure); }
    finally { setPending(false); }
  }
  return <fieldset className="workspace-fields" disabled={pending}><legend>{[item.name, item.city, item.country_iso2].filter(Boolean).join(" · ")}</legend>
    <p>{item.source === "manual" ? t("Manual request", "Handmatig verzoek", "Manuelle Anfrage", "Demande manuelle") : "Google Maps"}{item.place_id && ` · ${item.place_id}`}</p>
    {item.note && <p>{item.note}</p>}
    <MarinaMap name={item.name} city={item.city} country={item.country_iso2} placeId={item.place_id} latitude={item.latitude} longitude={item.longitude} locale={locale} />
    <label>{t("Match an existing approved marina", "Koppel een bestaande goedgekeurde haven", "Vorhandenen freigegebenen Hafen zuordnen", "Associer un port approuvé existant")}
      <Select value={location} onChange={event => setLocation(event.target.value)}><option value="">—</option>{locations.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</Select>
    </label>
    <label>{t("Review reason", "Reden voor beoordeling", "Begründung", "Motif de l’examen")}<textarea value={reason} minLength={3} maxLength={500} onChange={event => setReason(event.target.value)} /></label>
    <div className="workspace-actions"><button type="button" disabled={!location || reason.trim().length < 3} onClick={() => void decide("link")}>{t("Approve and link", "Goedkeuren en koppelen", "Freigeben und verknüpfen", "Approuver et associer")}</button>
      <button type="button" disabled={reason.trim().length < 3} onClick={() => void decide("reject")}>{t("Reject request", "Verzoek afwijzen", "Anfrage ablehnen", "Rejeter la demande")}</button></div>
    <details><summary>{t("Not in the list? Create this marina and link the request", "Staat hij er niet bij? Maak deze haven aan en koppel het verzoek", "Nicht in der Liste? Diesen Hafen anlegen und die Anfrage verknüpfen", "Absent de la liste ? Créer ce port et associer la demande")}</summary>
      <label>{t("Marina name", "Naam van de haven", "Name des Hafens", "Nom du port")}<input value={name} minLength={2} maxLength={191} onChange={event => setName(event.target.value)} /></label>
      {organizations.length > 1 && <label>{t("Organisation", "Organisatie", "Organisation", "Organisation")}
        <Select value={organization} onChange={event => setOrganization(event.target.value)}><option value="">—</option>{organizations.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</Select></label>}
      <div className="workspace-actions"><button type="button" disabled={!owner || name.trim().length < 2 || reason.trim().length < 3} onClick={() => void decide("create")}>{t("Create marina and link", "Haven aanmaken en koppelen", "Hafen anlegen und verknüpfen", "Créer le port et associer")}</button></div>
    </details>
    {error != null && <ApiState error={error} />}
  </fieldset>;
}
