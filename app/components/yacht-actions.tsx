"use client";

import { useRef, useState } from "react";
import { ApiError } from "../api-client";
import { ApiState } from "./api-state";

export type { Locale } from "../i18n";
import type { Locale } from "../i18n";
import { translate, type Translation } from "../i18n";
import { humanize } from "../i18n-terms";
import { useLocale } from "./locale-context";
export type Blocker = {field: string; code: string; action: string};
export type Cursor = {next_cursor?: string | null; prev_cursor?: string | null};
export const pretty = (text: string) => text.replaceAll("_", " ");
export function useYachtAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState(false);
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(undefined); setSaved(false);
    try { await action(); setSaved(true); }
    catch (failure) { setError(failure); }
    finally { lock.current = false; setBusy(false); }
  }
  return {busy, error, saved, run};
}
const blockerFields: Record<string, Translation> = {
  attributes: { nl: "Specificaties", en: "Specifications", de: "Spezifikationen" },
  "yacht.build_year": { nl: "Bouwjaar", en: "Build year", de: "Baujahr" },
  "yacht.make": { nl: "Merk", en: "Make", de: "Marke" },
  "yacht.model": { nl: "Model", en: "Model", de: "Modell" },
  "yacht.name": { nl: "Jachtnaam", en: "Yacht name", de: "Yachtname" },
  "yacht.type": { nl: "Type", en: "Type", de: "Typ" },
  "yacht.length_overall_mm": { nl: "Lengte over alles", en: "Length overall", de: "Länge über alles" },
  "yacht.beam_mm": { nl: "Breedte", en: "Beam", de: "Breite" },
  "yacht.draft_mm": { nl: "Diepgang", en: "Draft", de: "Tiefgang" },
  "yacht.location_id": { nl: "Ligplaats", en: "Berth", de: "Liegeplatz" },
  gallery: { nl: "Foto’s", en: "Photos", de: "Fotos" },
  ownership: { nl: "Eigendom", en: "Ownership", de: "Eigentum" },
  listing: { nl: "Advertentie", en: "Listing", de: "Inserat" },
  seller_readiness: { nl: "Verkoper", en: "Seller", de: "Verkäufer" },
  seller_kyc: { nl: "Identiteit verkoper", en: "Seller identity", de: "Identität des Verkäufers" },
  seller: { nl: "Verkoper", en: "Seller", de: "Verkäufer" },
  yacht: { nl: "Jacht", en: "Yacht", de: "Yacht" },
  workflow: { nl: "Goedkeuringsproces", en: "Approval workflow", de: "Freigabeprozess" },
  title: { nl: "Titel", en: "Title", de: "Titel" },
  description: { nl: "Omschrijving", en: "Description", de: "Beschreibung" },
  asking_price: { nl: "Vraagprijs", en: "Asking price", de: "Preisvorstellung" },
  intake_approval: { nl: "Aanmelding", en: "Intake", de: "Anmeldung" },
};
const blockerActions: Record<string, Translation> = {
  contact_support: { nl: "Neem contact op met support", en: "Contact support", de: "Support kontaktieren" },
  complete_dossier: { nl: "Vul het dossier aan", en: "Complete the dossier", de: "Dossier vervollständigen" },
  resolve_dispute: { nl: "Los het eigendomsgeschil op", en: "Resolve the ownership dispute", de: "Eigentumsstreit klären" },
  archive_other_listing: { nl: "Archiveer de andere advertentie", en: "Archive the other listing", de: "Anderes Inserat archivieren" },
  upload_photo: { nl: "Voeg een omslagfoto toe", en: "Add a cover photo", de: "Titelbild hinzufügen" },
  submit_ownership: { nl: "Dien een eigendomsclaim of mandaat in", en: "Submit an ownership claim or mandate", de: "Eigentumsnachweis oder Mandat einreichen" },
  review_ownership: { nl: "Laat het eigendom beoordelen", en: "Have ownership reviewed", de: "Eigentum prüfen lassen" },
  edit_listing: { nl: "Pas de advertentie aan", en: "Edit the listing", de: "Inserat bearbeiten" },
  set_price: { nl: "Stel een vraagprijs in", en: "Set an asking price", de: "Preis festlegen" },
  request_seller_review: { nl: "Vraag de verkoper om te controleren", en: "Ask the seller to review", de: "Verkäufer um Prüfung bitten" },
  remove_contact_details: { nl: "Verwijder contactgegevens uit de tekst", en: "Remove contact details from the text", de: "Kontaktdaten aus dem Text entfernen" },
  complete_workflow: { nl: "Rond het goedkeuringsproces af", en: "Complete the approval workflow", de: "Freigabeprozess abschließen" },
  complete_organization_onboarding: { nl: "Rond de onboarding van de organisatie af", en: "Complete organisation onboarding", de: "Onboarding der Organisation abschließen" },
  complete_organization_kyc: { nl: "Rond de identiteitscontrole van de organisatie af", en: "Complete organisation identity check", de: "Identitätsprüfung der Organisation abschließen" },
  complete_kyc: { nl: "Voltooi de identiteitscontrole", en: "Complete the identity check", de: "Identitätsprüfung abschließen" },
  complete_onboarding: { nl: "Voltooi de verkopersonboarding", en: "Complete seller onboarding", de: "Verkäufer-Onboarding abschließen" },
  fill_field: { nl: "Vul het veld in", en: "Fill in the field", de: "Feld ausfüllen" },
};
const blockerReasons: Record<string, Translation> = {
  SCHEMA_NOT_PUBLISHED: { nl: "het specificatieformulier is nog niet gepubliceerd", en: "the specification form has not been published yet", de: "das Spezifikationsformular ist noch nicht veröffentlicht" },
  HERO_REQUIRED: { nl: "een omslagfoto is verplicht", en: "a cover photo is required", de: "ein Titelbild ist erforderlich" },
  OWNERSHIP_OR_MANDATE_NOT_VERIFIED: { nl: "eigendom of mandaat is nog niet geverifieerd", en: "ownership or mandate is not verified yet", de: "Eigentum oder Mandat ist noch nicht verifiziert" },
  OWNERSHIP_DISPUTED: { nl: "het eigendom wordt betwist", en: "ownership is disputed", de: "das Eigentum ist umstritten" },
  ACTIVE_LISTING_EXISTS: { nl: "er is al een actieve advertentie", en: "an active listing already exists", de: "es gibt bereits ein aktives Inserat" },
  CONTACT_DETAILS_NOT_ALLOWED: { nl: "contactgegevens zijn niet toegestaan in de tekst", en: "contact details are not allowed in the text", de: "Kontaktdaten sind im Text nicht erlaubt" },
};

/** Dossier checklist: what is missing and what to do, in the workspace language. */
export function Blockers({items}: {items?: Blocker[]}) {
  const locale = useLocale();
  return items?.length ? <ul className="ns-blockers">{items.map((item, index) => {
    const reason = blockerReasons[item.code];
    return <li key={index} title={item.code}>
      <strong>{item.field.startsWith("attributes.") ? `${translate(locale, blockerFields.attributes)}: ${humanize(item.field.slice(11))}` : blockerFields[item.field] ? translate(locale, blockerFields[item.field]) : item.field.startsWith("yacht.") ? humanize(item.field.slice(6)) : pretty(item.field)}</strong>
      {" — "}{blockerActions[item.action] ? translate(locale, blockerActions[item.action]) : pretty(item.action)}
      {reason && <span className="ns-muted"> ({translate(locale, reason)})</span>}
    </li>;
  })}</ul> : null;
}
export function YachtActionState({action, reload, locale}: {action: ReturnType<typeof useYachtAction>; reload?: () => void; locale: Locale}) {
  const {error, saved, busy} = action;
  if (busy) return <p role="status">{translate(locale, { nl: "Bezig…", en: "Working…", de: "Wird bearbeitet…" })}</p>;
  if (!error) return saved ? <p role="status">{translate(locale, { nl: "Opgeslagen.", en: "Saved.", de: "Gespeichert." })}</p> : null;
  const details = error instanceof ApiError ? error.details : null;
  const blockers = Array.isArray(details) && details.every(item => item && typeof item.action === "string") ? details as Blocker[] : undefined;
  const fields = details && typeof details === "object" && !Array.isArray(details) ? Object.entries(details) : [];
  return <div><ApiState error={error} retry={error instanceof ApiError && error.status === 409 ? reload : undefined} />
    <Blockers items={blockers} />
    {fields.length > 0 && <ul>{fields.map(([field, messages]) => <li key={field}>{pretty(field)}: {Array.isArray(messages) ? messages.join(", ") : String(messages)}</li>)}</ul>}
  </div>;
}
export function CursorButtons({meta, setCursor, locale}: {meta?: Cursor; setCursor:(cursor: string | null) => void; locale: Locale}) {
  if (!meta?.next_cursor && !meta?.prev_cursor) return null;
  return <div className="workspace-actions">
    <button type="button" disabled={!meta.prev_cursor} onClick={() => setCursor(meta.prev_cursor ?? null)}>{translate(locale, { nl: "Vorige", en: "Previous", de: "Zurück" })}</button>
    <button type="button" disabled={!meta.next_cursor} onClick={() => setCursor(meta.next_cursor ?? null)}>{translate(locale, { nl: "Volgende", en: "Next", de: "Weiter" })}</button>
  </div>;
}
