"use client";

import { Select } from "./ui-select";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "../api-client";
import { IntakePlaceSearch } from "./intake-place-search";
import type { Place } from "../quick-start";
import "../location-picker.css";
import { translate, type Locale, type Translation } from "../i18n";

/** Fields the public contact endpoint accepts for each structured location. */
const addressKeys = ["recipient_or_company", "street", "house_number", "addition", "postal_code", "city", "administrative_area", "country", "display_label", "place_id", "latitude", "longitude", "location_precision", "source", "no_house_number"];
const marinaKeys = ["label", "place_id", "location_id", "latitude", "longitude"];
const pick = (place: Place | null, keys: string[]) => {
  if (!place) return undefined;
  const kept = Object.fromEntries(Object.entries(place).filter(([key, value]) => keys.includes(key) && value !== null && value !== ""));
  return Object.keys(kept).some(key => key !== "source") ? kept : undefined;
};

export function BrokerContact({ locale: initialLocale = "nl" }: { locale?: Locale }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [locale, setLocale] = useState(initialLocale);
  const [address, setAddress] = useState<Place | null>(null);
  const [marina, setMarina] = useState<Place | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const t = (text: Translation) => translate(locale, text);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const values = new FormData(event.currentTarget);
    // Address and mooring travel as structured fields, so staff see them as location data and the message stays the visitor's own text.
    const body = { name: values.get("name"), email: values.get("email"), message: String(values.get("message") ?? "").trim(), locale, page_url: window.location.pathname,
      ...(pick(address, addressKeys) ? { address: pick(address, addressKeys) } : {}), ...(pick(marina, marinaKeys)?.label ? { marina: pick(marina, marinaKeys) } : {}) };
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    lock.current = true; setBusy(true); setError("");
    try { await api("/public/contact", { method: "POST", body, idempotencyKey: attempt.current.key }); setSent(true); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <div className="broker-contact" lang={locale}><label>{t({ nl: "Taal", en: "Language", de: "Sprache", fr: "Langue" })}<Select value={locale} onChange={event => setLocale(event.target.value as typeof locale)}><option value="nl">Nederlands</option><option value="en">English</option><option value="de">Deutsch</option><option value="fr">Français</option></Select></label>
    {sent ? <p role="status">{t({ nl: "Je aanvraag is ontvangen voor beoordeling door ons team.", en: "Your request has been received for review by our team.", de: "Ihre Anfrage wurde zur Prüfung durch unser Team empfangen.", fr: "Votre demande a été reçue et sera examinée par notre équipe." })}</p> : <form method="post" onSubmit={submit}>
      <label>{t({ nl: "Naam", en: "Name", de: "Name", fr: "Nom" })}<input name="name" required maxLength={200} autoComplete="name" /></label>
      <label>{t({ nl: "E-mailadres", en: "Email address", de: "E-Mail-Adresse", fr: "Adresse e-mail" })}<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
      <label>{t({ nl: "Je vraag", en: "Your question", de: "Ihre Frage", fr: "Votre question" })}<textarea name="message" required minLength={2} maxLength={4000} rows={4} /></label>
      <details><summary>{t({ nl: "Locatie toevoegen (optioneel)", en: "Add a location (optional)", de: "Ort hinzufügen (optional)", fr: "Ajouter un lieu (facultatif)" })}</summary>
        <IntakePlaceSearch kind="marina" locale={locale} value={marina} onChange={setMarina} />
        <IntakePlaceSearch kind="address" locale={locale} value={address} onChange={setAddress} />
        {(marina || address) && <button type="button" onClick={() => { setMarina(null); setAddress(null); }}>{t({ nl: "Locatiegegevens wissen", en: "Clear location details", de: "Ortsangaben löschen", fr: "Effacer les données de lieu" })}</button>}
        <p>{t({ nl: "Bevestigde locatiegegevens worden apart van je bericht meegestuurd, alleen zichtbaar voor ons team.", en: "Confirmed location details are sent separately from your message and are only visible to our team.", de: "Bestätigte Ortsangaben werden getrennt von Ihrer Nachricht gesendet und sind nur für unser Team sichtbar.", fr: "Les données de lieu confirmées sont envoyées séparément de votre message et ne sont visibles que par notre équipe." })}</p>
      </details>
      {error && <p role="alert">{error}</p>}
      <button className="button button-dark" disabled={busy || !ready}>{t({ nl: "Aanvraag versturen", en: "Send request", de: "Anfrage senden", fr: "Envoyer la demande" })}</button>
    </form>}
  </div>;
}
