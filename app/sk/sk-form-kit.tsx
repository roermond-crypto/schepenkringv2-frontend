"use client";

import { CheckCircle2 } from "lucide-react";
import { useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { trackAnalytics } from "../analytics-tracking";
import type { Locale } from "../i18n";
import { normalizePhone, phoneProblem } from "../phone";
import { attemptKey } from "../quick-start";
import "./sk-forms.css";

/** Shared texts for every Schepenkring public form, in all four site languages. */
export const formCopy = {
  nl: {
    required: "Dit veld is verplicht.", email: "Vul een geldig e-mailadres in, bijvoorbeeld naam@voorbeeld.nl.", message: "Schrijf een bericht van minimaal 2 tekens.", tooLong: "Deze tekst is te lang.",
    date: "Kies een datum vanaf vandaag.", time: "Gebruik het formaat uu:mm, bijvoorbeeld 14:30.", year: "Vul een bouwjaar in tussen 1850 en {max}.", length: "Vul de lengte in meters in, bijvoorbeeld 9,5.",
    consent: "Geef toestemming, anders kunnen we uw aanvraag niet in behandeling nemen.", invalid: "Deze waarde is niet geldig.", fix: "Controleer de gemarkeerde velden en probeer het opnieuw.",
    consentLabel: "Ik ga ermee akkoord dat Schepenkring mijn gegevens gebruikt om deze aanvraag te behandelen, zoals beschreven in de", privacy: "privacyverklaring",
    busy: "Bezig met versturen…", retry: "Opnieuw versturen", optional: "optioneel", reference: "Uw referentie",
  },
  en: {
    required: "This field is required.", email: "Enter a valid email address, for example name@example.com.", message: "Write a message of at least 2 characters.", tooLong: "This text is too long.",
    date: "Choose a date from today onwards.", time: "Use the format hh:mm, for example 14:30.", year: "Enter a build year between 1850 and {max}.", length: "Enter the length in metres, for example 9.5.",
    consent: "Please give your consent, otherwise we cannot process your request.", invalid: "This value is not valid.", fix: "Check the highlighted fields and try again.",
    consentLabel: "I agree that Schepenkring uses my details to handle this request, as described in the", privacy: "privacy statement",
    busy: "Sending…", retry: "Send again", optional: "optional", reference: "Your reference",
  },
  de: {
    required: "Dieses Feld ist erforderlich.", email: "Geben Sie eine gültige E-Mail-Adresse ein, z. B. name@beispiel.de.", message: "Schreiben Sie eine Nachricht mit mindestens 2 Zeichen.", tooLong: "Dieser Text ist zu lang.",
    date: "Wählen Sie ein Datum ab heute.", time: "Verwenden Sie das Format hh:mm, z. B. 14:30.", year: "Geben Sie ein Baujahr zwischen 1850 und {max} ein.", length: "Geben Sie die Länge in Metern ein, z. B. 9,5.",
    consent: "Bitte stimmen Sie zu, sonst können wir Ihre Anfrage nicht bearbeiten.", invalid: "Dieser Wert ist ungültig.", fix: "Prüfen Sie die markierten Felder und versuchen Sie es erneut.",
    consentLabel: "Ich bin damit einverstanden, dass Schepenkring meine Daten zur Bearbeitung dieser Anfrage verwendet, wie in der", privacy: "Datenschutzerklärung beschrieben",
    busy: "Wird gesendet…", retry: "Erneut senden", optional: "optional", reference: "Ihre Referenz",
  },
  fr: {
    required: "Ce champ est obligatoire.", email: "Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.", message: "Écrivez un message d’au moins 2 caractères.", tooLong: "Ce texte est trop long.",
    date: "Choisissez une date à partir d’aujourd’hui.", time: "Utilisez le format hh:mm, par exemple 14:30.", year: "Saisissez une année de construction entre 1850 et {max}.", length: "Saisissez la longueur en mètres, par exemple 9,5.",
    consent: "Merci de donner votre accord, sinon nous ne pouvons pas traiter votre demande.", invalid: "Cette valeur n’est pas valide.", fix: "Vérifiez les champs signalés et réessayez.",
    consentLabel: "J’accepte que Schepenkring utilise mes données pour traiter cette demande, comme décrit dans la", privacy: "déclaration de confidentialité",
    busy: "Envoi en cours…", retry: "Renvoyer", optional: "facultatif", reference: "Votre référence",
  },
} as const;
export type FormText = (typeof formCopy)[Locale];

export type Errors = Record<string, string>;
export const emailOk = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
/** On Dutch pages a national number (06…) is read as +31; elsewhere people give the country code. */
export const phonePrefix = (locale: Locale) => locale === "nl" ? "+31" : undefined;
export const phoneError = (raw: string, locale: Locale) => phoneProblem(raw, locale, { nationalPrefix: phonePrefix(locale) });
export const e164 = (raw: string, locale: Locale) => raw.trim() ? normalizePhone(raw, phonePrefix(locale)) : undefined;
export const today = () => { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

/**
 * Posts one public form. One Idempotency-Key per submission attempt: the key is kept (per form, per exact body) until the
 * server accepted it, so a retry after a timeout, a 419 session refresh or a double click replays instead of creating a
 * second request. Laravel 422 details ({field: [messages]}) come back as field errors in the visitor's language.
 */
export function useSkSubmit(scope: string, locale: Locale, fieldText: (field: string) => string | undefined, alias: Record<string, string> = {}) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState("");
  const lock = useRef(false);
  const c = formCopy[locale];
  async function send<T>(path: string, body: Record<string, unknown>, event: { cta: string; listing?: string }): Promise<T | undefined> {
    if (lock.current) return;
    lock.current = true; setBusy(true); setProblem(""); setErrors({});
    const storage = `schepenkring.form:${scope}`;
    let key: string;
    try { key = attemptKey(storage, JSON.stringify({ path, body })); } catch { key = crypto.randomUUID(); }
    try {
      let result: { data: T };
      try { result = await api<T>(path, { method: "POST", body, idempotencyKey: key }); }
      catch (failure) {
        // 419: the client already fetched a fresh CSRF cookie; replay once with the same key.
        if (failure instanceof ApiError && failure.status === 419) result = await api<T>(path, { method: "POST", body, idempotencyKey: key });
        else throw failure;
      }
      try { sessionStorage.removeItem(storage); } catch { /* Storage can be disabled. */ }
      // Conversion signal only through the site's consent mechanism (trackAnalytics is a no-op without granted consent).
      trackAnalytics("contact_clicked", { cta_position: event.cta, language: locale, ...(event.listing ? { listing_public_id: event.listing } : {}) });
      return result.data;
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 422 && failure.details && typeof failure.details === "object" && !Array.isArray(failure.details)) {
        const mapped: Errors = {};
        for (const [field, messages] of Object.entries(failure.details as Record<string, unknown>)) {
          // API field → form field (e.g. boat.loa_cm → length, location_id → branch).
          const root = alias[field] ?? alias[field.split(".")[0]] ?? field.split(".")[0];
          mapped[root] = fieldText(root) ?? (Array.isArray(messages) && typeof messages[0] === "string" ? messages[0] : c.invalid);
        }
        setErrors(mapped);
        setProblem(Object.keys(mapped).length ? c.fix : errorMessage(failure));
      } else setProblem(errorMessage(failure));
      return undefined;
    } finally { lock.current = false; setBusy(false); }
  }
  return { busy, errors, setErrors, problem, setProblem, send };
}

type Base = { name: string; label: string; error?: string; hint?: string; optional?: string };
const describe = (id: string, error?: string, hint?: string) => [error ? id + "-e" : "", hint ? id + "-h" : ""].filter(Boolean).join(" ") || undefined;

export function Field({ name, label, error, hint, optional, ...props }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <label htmlFor={id}><span>{label}{optional && <small className="sk-optional"> ({optional})</small>}</span>
    <input id={id} name={name} aria-invalid={error ? true : undefined} aria-describedby={describe(id, error, hint)} {...props} />
    {hint && <small id={id + "-h"} className="sk-muted">{hint}</small>}
    {error && <small id={id + "-e"} className="sk-field-error">{error}</small>}
  </label>;
}

export function Area({ name, label, error, hint, optional, ...props }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return <label htmlFor={id}><span>{label}{optional && <small className="sk-optional"> ({optional})</small>}</span>
    <textarea id={id} name={name} aria-invalid={error ? true : undefined} aria-describedby={describe(id, error, hint)} {...props} />
    {hint && <small id={id + "-h"} className="sk-muted">{hint}</small>}
    {error && <small id={id + "-e"} className="sk-field-error">{error}</small>}
  </label>;
}

export function Choice({ name, label, error, hint, optional, children, ...props }: Base & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  const id = useId();
  return <label htmlFor={id}><span>{label}{optional && <small className="sk-optional"> ({optional})</small>}</span>
    <select id={id} name={name} aria-invalid={error ? true : undefined} aria-describedby={describe(id, error, hint)} {...props}>{children}</select>
    {hint && <small id={id + "-h"} className="sk-muted">{hint}</small>}
    {error && <small id={id + "-e"} className="sk-field-error">{error}</small>}
  </label>;
}

/** Required processing consent (client-side gate; the public endpoints take no consent field) plus the honeypot the API checks. */
export function ConsentAndTrap({ locale, error }: { locale: Locale; error?: string }) {
  const c = formCopy[locale];
  const id = useId();
  return <>
    <div className="sk-consent">
      <input id={id} type="checkbox" name="consent" value="1" aria-invalid={error ? true : undefined} aria-describedby={error ? id + "-e" : undefined} />
      <label htmlFor={id}>{c.consentLabel} <a href={`/${locale}/privacy-cookies`} target="_blank" rel="noopener">{c.privacy}</a>.</label>
      {error && <small id={id + "-e"} className="sk-field-error">{error}</small>}
    </div>
    <div className="sk-hp" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label></div>
  </>;
}

export function Receipt({ title, children }: { title: string; children: ReactNode }) {
  return <div className="sk-card sk-receipt" role="status" tabIndex={-1} ref={node => node?.focus()}>
    <CheckCircle2 size={28} aria-hidden="true" />
    <div><h2 className="sk-h3">{title}</h2>{children}</div>
  </div>;
}

/** Validates the fields every form shares; returns a map of field → message. */
export function commonChecks(values: FormData, locale: Locale, { nameRequired = true }: { nameRequired?: boolean } = {}): Errors {
  const c = formCopy[locale];
  const errors: Errors = {};
  const text = (key: string) => String(values.get(key) ?? "").trim();
  if (nameRequired && !text("name")) errors.name = c.required;
  if (!text("email")) errors.email = c.required; else if (!emailOk(text("email"))) errors.email = c.email;
  const phone = phoneError(text("phone"), locale);
  if (phone) errors.phone = phone;
  if (values.get("consent") !== "1") errors.consent = c.consent;
  return errors;
}

/** Puts focus on the first field with an error so keyboard and screen reader users land on it. */
export function focusFirstError(form: HTMLFormElement | null) {
  window.setTimeout(() => form?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 0);
}
