"use client";

import { CheckCircle2, Send } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "../api-client";
import type { Locale } from "../i18n";
import { skLocations } from "./sk-data";

const copy = {
  nl: { title: "Stuur ons een bericht", name: "Naam", email: "E-mailadres", phone: "Telefoon (optioneel)", branch: "Voorkeur vestiging", any: "Geen voorkeur", topic: "Onderwerp", topics: ["Boot kopen", "Boot verkopen", "Taxatie", "Ligplaats", "Overig"], message: "Uw bericht", send: "Verstuur bericht", busy: "Bezig met versturen…", sent: "Bedankt, uw bericht is ontvangen. Een makelaar neemt zo snel mogelijk contact met u op.", privacy: "We gebruiken uw gegevens alleen om uw vraag te beantwoorden." },
  en: { title: "Send us a message", name: "Name", email: "Email address", phone: "Phone (optional)", branch: "Preferred location", any: "No preference", topic: "Subject", topics: ["Buying a boat", "Selling a boat", "Valuation", "Berth", "Other"], message: "Your message", send: "Send message", busy: "Sending…", sent: "Thank you, we have received your message. A broker will contact you as soon as possible.", privacy: "We only use your details to answer your question." },
  de: { title: "Schreiben Sie uns", name: "Name", email: "E-Mail-Adresse", phone: "Telefon (optional)", branch: "Bevorzugter Standort", any: "Keine Präferenz", topic: "Betreff", topics: ["Boot kaufen", "Boot verkaufen", "Wertgutachten", "Liegeplatz", "Sonstiges"], message: "Ihre Nachricht", send: "Nachricht senden", busy: "Wird gesendet…", sent: "Vielen Dank, Ihre Nachricht ist eingegangen. Ein Makler meldet sich so schnell wie möglich bei Ihnen.", privacy: "Wir verwenden Ihre Daten nur zur Beantwortung Ihrer Frage." },
  fr: { title: "Envoyez-nous un message", name: "Nom", email: "Adresse e-mail", phone: "Téléphone (facultatif)", branch: "Agence préférée", any: "Pas de préférence", topic: "Objet", topics: ["Acheter un bateau", "Vendre un bateau", "Estimation", "Anneau", "Autre"], message: "Votre message", send: "Envoyer le message", busy: "Envoi en cours…", sent: "Merci, nous avons bien reçu votre message. Un courtier vous contactera dans les meilleurs délais.", privacy: "Nous utilisons vos données uniquement pour répondre à votre question." },
} as const;

/** General enquiry → POST /public/contact (lands in the CRM inbox). Branch, topic and phone travel in the message. */
export function SkContactForm({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<{ signature: string; key: string }>(undefined);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const branch = String(values.get("branch") || "");
    const lines = [
      `${c.topic}: ${values.get("topic")}`,
      branch ? `${c.branch}: ${branch}` : "",
      values.get("phone") ? `${c.phone.replace(/ \(.*\)$/, "")}: ${values.get("phone")}` : "",
      "", String(values.get("message") ?? ""),
    ].filter((line, i) => line !== "" || i === 3);
    const body = { name: values.get("name"), email: values.get("email"), message: lines.join("\n").slice(0, 4000), locale, page_url: window.location.pathname };
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    setBusy(true); setError("");
    try { await api("/public/contact", { method: "POST", body, idempotencyKey: attempt.current.key }); setSent(true); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  if (sent) return <div className="sk-card" role="status" style={{ display: "flex", gap: 14, alignItems: "start" }}><CheckCircle2 size={26} color="#e0332d" aria-hidden="true" /><p>{c.sent}</p></div>;
  return <form className="sk-form" onSubmit={submit}>
    <h2 className="sk-h3">{c.title}</h2>
    <div className="sk-form-row">
      <label>{c.name}<input name="name" required maxLength={200} autoComplete="name" /></label>
      <label>{c.email}<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
    </div>
    <div className="sk-form-row">
      <label>{c.phone}<input name="phone" type="tel" maxLength={40} autoComplete="tel" /></label>
      <label>{c.topic}<select name="topic" defaultValue={c.topics[0]}>{c.topics.map(topic => <option key={topic}>{topic}</option>)}</select></label>
    </div>
    <label>{c.branch}<select name="branch" defaultValue=""><option value="">{c.any}</option>{skLocations.map(item => <option key={item.slug} value={item.name}>{item.name}</option>)}</select></label>
    <label>{c.message}<textarea name="message" required minLength={2} maxLength={3000} rows={5} /></label>
    {error && <p role="alert" className="sk-form-error">{error}</p>}
    <div className="sk-form-foot"><small className="sk-muted">{c.privacy}</small><button className="sk-btn sk-btn-red" disabled={busy}>{busy ? c.busy : c.send}<Send size={16} aria-hidden="true" /></button></div>
  </form>;
}
