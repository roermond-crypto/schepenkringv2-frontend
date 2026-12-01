"use client";

import { Select } from "./ui-select";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "../api-client";
import { AddressMarinaPicker, type AddressAnswer } from "./address-marina-picker";
import "../location-picker.css";
import type { Locale } from "../i18n";

export function BrokerContact({ locale: initialLocale = "nl" }: { locale?: Locale }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [locale, setLocale] = useState(initialLocale);
  const [address, setAddress] = useState<AddressAnswer | null>(null);
  const [addressPending, setAddressPending] = useState(false);
  const [marina, setMarina] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const t = (nl: string, en: string, de: string) => locale === "nl" ? nl : locale === "de" ? de : en;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || addressPending) return;
    const values = new FormData(event.currentTarget);
    const addressText = address ? [address.recipient_or_company, address.street, address.house_number, address.addition, address.address_line2, address.postal_code, address.city, address.administrative_area, address.country].filter(Boolean).join(", ") : "";
    const message = [String(values.get("message") ?? "").trim(), marina && `Marina: ${marina}`, addressText && `${t("Bevestigd contactadres", "Confirmed contact address", "Bestätigte Kontaktadresse")}: ${addressText}`].filter(Boolean).join("\n\n");
    if (message.length > 4000) { setError(t("Je bericht met locatiegegevens is te lang (maximaal 4000 tekens).", "Your message including location details is too long (maximum 4000 characters).", "Ihre Nachricht mit Ortsangaben ist zu lang (maximal 4000 Zeichen).")); return; }
    const body = { name: values.get("name"), email: values.get("email"), message, locale, page_url: window.location.pathname };
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    lock.current = true; setBusy(true); setError("");
    try { await api("/public/contact", { method: "POST", body, idempotencyKey: attempt.current.key }); setSent(true); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <div className="broker-contact"><label>{t("Taal", "Language", "Sprache")}<Select value={locale} onChange={event => setLocale(event.target.value as typeof locale)}><option value="nl">Nederlands</option><option value="en">English</option><option value="de">Deutsch</option><option value="fr">Français</option></Select></label>
    {sent ? <p role="status">{t("Je aanvraag is ontvangen voor beoordeling door ons team.", "Your request has been received for review by our team.", "Ihre Anfrage wurde zur Prüfung durch unser Team empfangen.")}</p> : <form method="post" onSubmit={submit}>
      <label>{t("Naam", "Name", "Name")}<input name="name" required maxLength={200} autoComplete="name" /></label>
      <label>{t("E-mailadres", "Email address", "E-Mail-Adresse")}<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
      <label>{t("Je vraag", "Your question", "Ihre Frage")}<textarea name="message" required minLength={2} maxLength={3000} rows={4} /></label>
      <details><summary>{t("Locatie toevoegen (optioneel)", "Add a location (optional)", "Ort hinzufügen (optional)")}</summary>
        <AddressMarinaPicker kind="marina" locale={locale} title={t("Jachthaven", "Marina", "Yachthafen")} locations={[]} value="" onConfirm={() => {}} onDescription={setMarina} />
        {marina && <p>{t("Bevestigde ligplaats", "Confirmed mooring", "Bestätigter Liegeplatz")}: {marina} <button type="button" onClick={() => setMarina("")}>{t("Verwijderen", "Remove", "Entfernen")}</button></p>}
        <AddressMarinaPicker kind="address" locale={locale} title={t("Contactadres", "Contact address", "Kontaktadresse")} value={address} onConfirm={setAddress} onPendingChange={setAddressPending} />
        <p>{t("Bevestigde locatiegegevens worden met je privébericht meegestuurd.", "Confirmed location details will be included in your private message.", "Bestätigte Ortsangaben werden Ihrer privaten Nachricht beigefügt.")}</p>
      </details>
      {addressPending && <p role="status">{t("Bevestig of negeer eerst je adreswijzigingen.", "Confirm or discard your address edits first.", "Bestätigen oder verwerfen Sie zuerst Ihre Adressänderungen.")}</p>}
      {error && <p role="alert">{error}</p>}
      <button className="button button-dark" disabled={busy || addressPending || !ready}>{t("Aanvraag versturen", "Send request", "Anfrage senden")}</button>
    </form>}
  </div>;
}
