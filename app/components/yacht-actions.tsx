"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";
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
  const [savedAt, setSavedAt] = useState(0);
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(undefined); setSaved(false);
    try { await action(); setSaved(true); setSavedAt(Date.now()); }
    catch (failure) { setError(failure); }
    finally { lock.current = false; setBusy(false); }
  }
  return {busy, error, saved, savedAt, run};
}
const blockerFields: Record<string, Translation> = {
  attributes: { nl: "Specificaties", en: "Specifications", de: "Spezifikationen", fr: "Spécifications" },
  "yacht.build_year": { nl: "Bouwjaar", en: "Build year", de: "Baujahr", fr: "Année de construction" },
  "yacht.make": { nl: "Merk", en: "Make", de: "Marke", fr: "Marque" },
  "yacht.model": { nl: "Model", en: "Model", de: "Modell", fr: "Modèle" },
  "yacht.name": { nl: "Jachtnaam", en: "Yacht name", de: "Yachtname", fr: "Nom du yacht" },
  "yacht.type": { nl: "Type", en: "Type", de: "Typ", fr: "Type" },
  "yacht.length_overall_mm": { nl: "Lengte over alles", en: "Length overall", de: "Länge über alles", fr: "Longueur hors tout" },
  "yacht.beam_mm": { nl: "Breedte", en: "Beam", de: "Breite", fr: "Largeur" },
  "yacht.draft_mm": { nl: "Diepgang", en: "Draft", de: "Tiefgang", fr: "Tirant d’eau" },
  "yacht.location_id": { nl: "Ligplaats", en: "Berth", de: "Liegeplatz", fr: "Place de port" },
  gallery: { nl: "Foto’s", en: "Photos", de: "Fotos", fr: "Photos" },
  ownership: { nl: "Eigendom", en: "Ownership", de: "Eigentum", fr: "Propriété" },
  listing: { nl: "Advertentie", en: "Listing", de: "Inserat", fr: "Annonce" },
  seller_readiness: { nl: "Verkoper", en: "Seller", de: "Verkäufer", fr: "Vendeur" },
  seller_kyc: { nl: "Identiteit verkoper", en: "Seller identity", de: "Identität des Verkäufers", fr: "Identité du vendeur" },
  seller: { nl: "Verkoper", en: "Seller", de: "Verkäufer", fr: "Vendeur" },
  yacht: { nl: "Jacht", en: "Yacht", de: "Yacht", fr: "Yacht" },
  workflow: { nl: "Goedkeuringsproces", en: "Approval workflow", de: "Freigabeprozess", fr: "Processus d’approbation" },
  title: { nl: "Titel", en: "Title", de: "Titel", fr: "Titre" },
  description: { nl: "Omschrijving", en: "Description", de: "Beschreibung", fr: "Description" },
  asking_price: { nl: "Vraagprijs", en: "Asking price", de: "Preisvorstellung", fr: "Prix demandé" },
  intake_approval: { nl: "Aanmelding", en: "Intake", de: "Anmeldung", fr: "Inscription" },
};
const blockerActions: Record<string, Translation> = {
  contact_support: { nl: "Neem contact op met support", en: "Contact support", de: "Support kontaktieren", fr: "Contactez le support" },
  complete_dossier: { nl: "Vul het dossier aan", en: "Complete the dossier", de: "Dossier vervollständigen", fr: "Complétez le dossier" },
  resolve_dispute: { nl: "Los het eigendomsgeschil op", en: "Resolve the ownership dispute", de: "Eigentumsstreit klären", fr: "Résolvez le litige de propriété" },
  archive_other_listing: { nl: "Archiveer de andere advertentie", en: "Archive the other listing", de: "Anderes Inserat archivieren", fr: "Archivez l’autre annonce" },
  upload_photo: { nl: "Voeg een omslagfoto toe", en: "Add a cover photo", de: "Titelbild hinzufügen", fr: "Ajoutez une photo de couverture" },
  submit_ownership: { nl: "Dien een eigendomsclaim of mandaat in", en: "Submit an ownership claim or mandate", de: "Eigentumsnachweis oder Mandat einreichen", fr: "Soumettez une preuve de propriété ou un mandat" },
  review_ownership: { nl: "Laat het eigendom beoordelen", en: "Have ownership reviewed", de: "Eigentum prüfen lassen", fr: "Faites vérifier la propriété" },
  edit_listing: { nl: "Pas de advertentie aan", en: "Edit the listing", de: "Inserat bearbeiten", fr: "Modifiez l’annonce" },
  set_price: { nl: "Stel een vraagprijs in", en: "Set an asking price", de: "Preis festlegen", fr: "Fixez un prix demandé" },
  request_seller_review: { nl: "Vraag de verkoper om te controleren", en: "Ask the seller to review", de: "Verkäufer um Prüfung bitten", fr: "Demandez au vendeur de vérifier" },
  remove_contact_details: { nl: "Verwijder contactgegevens uit de tekst", en: "Remove contact details from the text", de: "Kontaktdaten aus dem Text entfernen", fr: "Retirez les coordonnées du texte" },
  complete_workflow: { nl: "Rond het goedkeuringsproces af", en: "Complete the approval workflow", de: "Freigabeprozess abschließen", fr: "Terminez le processus d’approbation" },
  complete_organization_onboarding: { nl: "Rond de onboarding van de organisatie af", en: "Complete organisation onboarding", de: "Onboarding der Organisation abschließen", fr: "Terminez l’intégration de l’organisation" },
  complete_organization_kyc: { nl: "Rond de identiteitscontrole van de organisatie af", en: "Complete organisation identity check", de: "Identitätsprüfung der Organisation abschließen", fr: "Terminez le contrôle d’identité de l’organisation" },
  complete_kyc: { nl: "Voltooi de identiteitscontrole", en: "Complete the identity check", de: "Identitätsprüfung abschließen", fr: "Terminez le contrôle d’identité" },
  complete_onboarding: { nl: "Voltooi de verkopersonboarding", en: "Complete seller onboarding", de: "Verkäufer-Onboarding abschließen", fr: "Terminez l’intégration vendeur" },
  fill_field: { nl: "Vul het veld in", en: "Fill in the field", de: "Feld ausfüllen", fr: "Remplissez le champ" },
};
const blockerReasons: Record<string, Translation> = {
  SCHEMA_NOT_PUBLISHED: { nl: "het specificatieformulier is nog niet gepubliceerd", en: "the specification form has not been published yet", de: "das Spezifikationsformular ist noch nicht veröffentlicht", fr: "le formulaire de spécifications n’est pas encore publié" },
  HERO_REQUIRED: { nl: "een omslagfoto is verplicht", en: "a cover photo is required", de: "ein Titelbild ist erforderlich", fr: "une photo de couverture est obligatoire" },
  OWNERSHIP_OR_MANDATE_NOT_VERIFIED: { nl: "eigendom of mandaat is nog niet geverifieerd", en: "ownership or mandate is not verified yet", de: "Eigentum oder Mandat ist noch nicht verifiziert", fr: "la propriété ou le mandat n’est pas encore vérifié" },
  OWNERSHIP_DISPUTED: { nl: "het eigendom wordt betwist", en: "ownership is disputed", de: "das Eigentum ist umstritten", fr: "la propriété est contestée" },
  ACTIVE_LISTING_EXISTS: { nl: "er is al een actieve advertentie", en: "an active listing already exists", de: "es gibt bereits ein aktives Inserat", fr: "une annonce active existe déjà" },
  CONTACT_DETAILS_NOT_ALLOWED: { nl: "contactgegevens zijn niet toegestaan in de tekst", en: "contact details are not allowed in the text", de: "Kontaktdaten sind im Text nicht erlaubt", fr: "les coordonnées ne sont pas autorisées dans le texte" },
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
/** Transient confirmation toast (bottom-right) that disappears after a few seconds. */
export function Toast({message, tone = "success", onDone}: {message: string; tone?: "success" | "error"; onDone?: () => void}) {
  const [visible, setVisible] = useState(true);
  useEffect(() => { const timer = window.setTimeout(() => { setVisible(false); onDone?.(); }, 3500); return () => window.clearTimeout(timer); }, [message, onDone]);
  return visible ? <div className="ns-toast" role="status" data-tone={tone}>{tone === "error" ? <CircleAlert size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}{message}</div> : null;
}
export function YachtActionState({action, reload, locale, quiet = false}: {action: ReturnType<typeof useYachtAction>; reload?: () => void; locale: Locale; quiet?: boolean}) {
  const {error, saved, busy} = action;
  if (busy) return quiet ? null : <p role="status" className="ns-muted">{translate(locale, { nl: "Bezig…", en: "Working…", de: "Wird bearbeitet…", fr: "En cours…" })}</p>;
  if (!error) return saved && !quiet ? <Toast key={action.savedAt} message={translate(locale, { nl: "Wijzigingen opgeslagen.", en: "Changes saved.", de: "Änderungen gespeichert.", fr: "Modifications enregistrées." })} /> : null;
  const details = error instanceof ApiError ? error.details : null;
  const blockers = Array.isArray(details) && details.every(item => item && typeof item.action === "string") ? details as Blocker[] : undefined;
  const fields = details && typeof details === "object" && !Array.isArray(details) ? Object.entries(details) : [];
  const fieldName = (field: string) => blockerFields["yacht." + field] ? translate(locale, blockerFields["yacht." + field]) : blockerFields[field] ? translate(locale, blockerFields[field]) : humanize(field);
  return <div className="ns-action-error" role="alert"><ApiState error={error} retry={error instanceof ApiError && error.status === 409 ? reload : undefined} />
    <Blockers items={blockers} />
    {fields.length > 0 && <ul>{fields.map(([field, messages]) => <li key={field}><strong>{fieldName(field)}</strong>: {Array.isArray(messages) ? messages.join(", ") : String(messages)}</li>)}</ul>}
  </div>;
}
export function CursorButtons({meta, setCursor, locale}: {meta?: Cursor; setCursor:(cursor: string | null) => void; locale: Locale}) {
  if (!meta?.next_cursor && !meta?.prev_cursor) return null;
  return <div className="workspace-actions">
    <button type="button" disabled={!meta.prev_cursor} onClick={() => setCursor(meta.prev_cursor ?? null)}>{translate(locale, { nl: "Vorige", en: "Previous", de: "Zurück", fr: "Précédent" })}</button>
    <button type="button" disabled={!meta.next_cursor} onClick={() => setCursor(meta.next_cursor ?? null)}>{translate(locale, { nl: "Volgende", en: "Next", de: "Weiter", fr: "Suivant" })}</button>
  </div>;
}
