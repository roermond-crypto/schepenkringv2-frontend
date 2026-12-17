"use client";

import { Send } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { Locale } from "../i18n";
import { vesselName } from "../marketplace";
import { skLocations } from "./sk-data";
import type { FormOffice } from "./sk-contact-form";
import { Area, Choice, ConsentAndTrap, Field, Receipt, commonChecks, e164, focusFirstError, formCopy, useSkSubmit, type Errors } from "./sk-form-kit";

const copy = {
  nl: { title: "Vraag een taxatie aan", lead: "Vul de gegevens van uw boot in. Een makelaar of taxateur neemt contact met u op om de taxatie in te plannen.", name: "Naam", email: "E-mailadres", phone: "Telefoon", make: "Merk", model: "Type / model", year: "Bouwjaar", length: "Lengte (m)", berth: "Waar ligt de boot?", berthHint: "Haven en plaats", purpose: "Doel van de taxatie", purposes: ["Verkoop", "Aankoop", "Verzekering", "Financiering", "Anders"], type: "Type boot", anyType: "Onbekend / anders", office: "Voorkeur vestiging", any: "Geen voorkeur", message: "Toelichting", send: "Taxatie aanvragen",
    subject: "Taxatie-aanvraag", sentTitle: "Uw taxatieaanvraag is ontvangen", sent: "Uw aanvraag staat in ons systeem. Een makelaar neemt contact met u op via {email} of telefonisch om een moment te plannen; er is nog geen afspraak gemaakt.", noMail: "Een ontvangstbevestiging naar {email} staat klaar voor verzending; dat kan enkele minuten duren.", labels: { make: "Merk", model: "Model", year: "Bouwjaar", length: "Lengte", berth: "Ligplaats", purpose: "Doel", office: "Vestiging", note: "Toelichting" } },
  en: { title: "Request a valuation", lead: "Enter your boat’s details. A broker or surveyor will contact you to schedule the valuation.", name: "Name", email: "Email address", phone: "Phone", make: "Make", model: "Model", year: "Build year", length: "Length (m)", berth: "Where is the boat?", berthHint: "Marina and town", purpose: "Purpose of the valuation", purposes: ["Sale", "Purchase", "Insurance", "Financing", "Other"], type: "Boat type", anyType: "Unknown / other", office: "Preferred location", any: "No preference", message: "Notes", send: "Request valuation",
    subject: "Valuation request", sentTitle: "Your valuation request has been received", sent: "Your request is in our system. A broker will contact you at {email} or by phone to schedule a time; no appointment has been made yet.", noMail: "A receipt to {email} has been queued for sending; it can take a few minutes.", labels: { make: "Make", model: "Model", year: "Build year", length: "Length", berth: "Berth", purpose: "Purpose", office: "Location", note: "Notes" } },
  de: { title: "Wertgutachten anfragen", lead: "Geben Sie die Daten Ihres Bootes ein. Ein Makler oder Gutachter meldet sich, um das Gutachten zu planen.", name: "Name", email: "E-Mail-Adresse", phone: "Telefon", make: "Marke", model: "Modell", year: "Baujahr", length: "Länge (m)", berth: "Wo liegt das Boot?", berthHint: "Hafen und Ort", purpose: "Zweck des Gutachtens", purposes: ["Verkauf", "Kauf", "Versicherung", "Finanzierung", "Sonstiges"], type: "Bootstyp", anyType: "Unbekannt / sonstiges", office: "Bevorzugter Standort", any: "Keine Präferenz", message: "Anmerkungen", send: "Gutachten anfragen",
    subject: "Anfrage Wertgutachten", sentTitle: "Ihre Gutachtenanfrage ist eingegangen", sent: "Ihre Anfrage liegt in unserem System. Ein Makler meldet sich unter {email} oder telefonisch, um einen Termin abzustimmen; ein Termin ist noch nicht vereinbart.", noMail: "Eine Eingangsbestätigung an {email} steht zum Versand bereit; das kann einige Minuten dauern.", labels: { make: "Marke", model: "Modell", year: "Baujahr", length: "Länge", berth: "Liegeplatz", purpose: "Zweck", office: "Standort", note: "Anmerkungen" } },
  fr: { title: "Demander une estimation", lead: "Indiquez les données de votre bateau. Un courtier ou expert vous contactera pour planifier l’estimation.", name: "Nom", email: "Adresse e-mail", phone: "Téléphone", make: "Marque", model: "Modèle", year: "Année de construction", length: "Longueur (m)", berth: "Où se trouve le bateau ?", berthHint: "Port et ville", purpose: "Objet de l’estimation", purposes: ["Vente", "Achat", "Assurance", "Financement", "Autre"], type: "Type de bateau", anyType: "Inconnu / autre", office: "Agence préférée", any: "Pas de préférence", message: "Précisions", send: "Demander l’estimation",
    subject: "Demande d’estimation", sentTitle: "Votre demande d’estimation a bien été reçue", sent: "Votre demande est enregistrée dans notre système. Un courtier vous contactera à {email} ou par téléphone pour convenir d’un moment ; aucun rendez-vous n’est encore fixé.", noMail: "Un accusé de réception à {email} est en file d’envoi ; cela peut prendre quelques minutes.", labels: { make: "Marque", model: "Modèle", year: "Année", length: "Longueur", berth: "Emplacement", purpose: "Objet", office: "Agence", note: "Précisions" } },
} as const;

const reasons = ["sale", "purchase", "insurance", "financing", "other"] as const;
const vesselTypes = ["motor_yacht", "sailing_yacht", "sloop", "catamaran", "rib", "tender", "barge", "other"];

/**
 * Valuation (taxatie) request → POST /public/contact with purpose "valuation" and the structured `boat` object (OpenAPI
 * PublicContactBoat); `location_id` routes it to the chosen office when that office has a public profile.
 */
export function SkValuationForm({ locale, offices = skLocations }: { locale: Locale; offices?: FormOffice[] }) {
  const c = copy[locale];
  const f = formCopy[locale];
  const form = useRef<HTMLFormElement>(null);
  const [sent, setSent] = useState<string>();
  const maxYear = new Date().getFullYear() + 1;
  const boatField = (field: string) => ({ email: f.email, message: f.message, year: f.year.replace("{max}", String(maxYear)), length: f.length } as Record<string, string | undefined>)[field];
  const { busy, errors, setErrors, problem, setProblem, send } = useSkSubmit("valuation", locale, boatField, { "boat.make": "make", "boat.model": "model", "boat.build_year": "year", "boat.loa_cm": "length", "boat.berth_location": "berth", "boat.vessel_type": "vessel_type", "boat.valuation_reason": "purpose", location_id: "office" });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const text = (key: string) => String(values.get(key) ?? "").trim();
    const found: Errors = commonChecks(values, locale);
    if (!text("make")) found.make = f.required;
    const year = text("year");
    if (year && !(/^\d{4}$/.test(year) && Number(year) >= 1850 && Number(year) <= maxYear)) found.year = f.year.replace("{max}", String(maxYear));
    const length = text("length").replace(",", ".");
    if (length && !(/^\d{1,3}(\.\d{1,2})?$/.test(length) && Number(length) >= 1 && Number(length) <= 200)) found.length = f.length;
    if (Object.keys(found).length) { setErrors(found); setProblem(f.fix); focusFirstError(form.current); return; }
    const office = offices.find(item => item.slug === text("office"));
    const reason = reasons[c.purposes.indexOf(text("purpose") as never)] ?? "other";
    const boat = {
      make: text("make"), model: text("model") || null, build_year: year ? Number(year) : null, loa_cm: length ? Math.round(Number(length) * 100) : null,
      vessel_type: vesselTypes.includes(text("vessel_type")) ? text("vessel_type") : null, berth_location: text("berth") || null, valuation_reason: reason,
    };
    const l = c.labels;
    const message = [office && `${l.office}: ${office.name}`, text("message") || `${c.subject}: ${[boat.make, boat.model].filter(Boolean).join(" ")}`].filter(Boolean).join("\n\n");
    const data = await send("/public/contact", {
      purpose: "valuation", boat, name: text("name"), email: text("email"), phone: e164(text("phone"), locale), locale, website: text("website"),
      subject: `${c.subject}: ${[boat.make, boat.model].filter(Boolean).join(" ")}`.slice(0, 200), message: message.slice(0, 4000),
      page_url: (window.location.pathname + (office ? `?vestiging=${office.slug}` : "")).slice(0, 500),
      ...(office?.id ? { location_id: office.id } : {}), send_confirmation: true,
    }, { cta: "valuation_form" });
    if (data) setSent(text("email").toLowerCase());
  }

  if (sent) return <Receipt title={c.sentTitle}><p>{c.sent.replace("{email}", sent)}</p><p className="sk-muted">{c.noMail.replace("{email}", sent)}</p></Receipt>;
  return <form ref={form} className="sk-form" onSubmit={submit} noValidate aria-busy={busy} id="taxatie-aanvragen">
    <div><h2 className="sk-h3">{c.title}</h2><p className="sk-muted" style={{ margin: "8px 0 0" }}>{c.lead}</p></div>
    <div className="sk-form-row">
      <Field name="name" label={c.name} error={errors.name} required maxLength={200} autoComplete="name" />
      <Field name="email" label={c.email} error={errors.email} type="email" required maxLength={254} autoComplete="email" />
    </div>
    <div className="sk-form-row">
      <Field name="phone" label={c.phone} optional={f.optional} error={errors.phone} type="tel" maxLength={40} autoComplete="tel" />
      <Choice name="purpose" label={c.purpose} error={errors.purpose} defaultValue={c.purposes[0]}>{c.purposes.map(item => <option key={item}>{item}</option>)}</Choice>
    </div>
    <div className="sk-form-row">
      <Field name="make" label={c.make} error={errors.make} required maxLength={120} />
      <Field name="model" label={c.model} optional={f.optional} error={errors.model} maxLength={120} />
    </div>
    <Choice name="vessel_type" label={c.type} optional={f.optional} error={errors.vessel_type} defaultValue=""><option value="">{c.anyType}</option>{vesselTypes.filter(type => type !== "other").map(type => <option key={type} value={type}>{vesselName(type, locale)}</option>)}</Choice>
    <div className="sk-form-row">
      <Field name="year" label={c.year} optional={f.optional} error={errors.year} inputMode="numeric" maxLength={4} />
      <Field name="length" label={c.length} optional={f.optional} error={errors.length} inputMode="decimal" maxLength={6} />
    </div>
    <div className="sk-form-row">
      <Field name="berth" label={c.berth} optional={f.optional} hint={c.berthHint} error={errors.berth} maxLength={200} />
      <Choice name="office" label={c.office} optional={f.optional} error={errors.office} defaultValue=""><option value="">{c.any}</option>{offices.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</Choice>
    </div>
    <Area name="message" label={c.message} optional={f.optional} error={errors.message} maxLength={3000} rows={4} />
    <ConsentAndTrap locale={locale} error={errors.consent} />
    {problem && <p role="alert" className="sk-form-error">{problem}</p>}
    <div className="sk-form-foot"><span /><button className="sk-btn sk-btn-red" disabled={busy}>{busy ? f.busy : c.send}<Send size={16} aria-hidden="true" /></button></div>
  </form>;
}
