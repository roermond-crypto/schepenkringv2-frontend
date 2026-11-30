import type { Locale, Translation } from "./i18n";

/**
 * Labels for status and type values returned by the Laravel API.
 * Values come from the backend validation rules; unknown values are shown
 * in a readable form instead of as raw snake_case.
 */
const terms = {
  caseStage: {
    new: { nl: "Nieuw", en: "New", de: "Neu" },
    qualified: { nl: "Gekwalificeerd", en: "Qualified", de: "Qualifiziert" },
    viewing_requested: { nl: "Bezichtiging aangevraagd", en: "Viewing requested", de: "Besichtigung angefragt" },
    viewed: { nl: "Bezichtigd", en: "Viewed", de: "Besichtigt" },
    offer_pending: { nl: "Bod in behandeling", en: "Offer pending", de: "Angebot in Prüfung" },
    negotiating: { nl: "In onderhandeling", en: "Negotiating", de: "In Verhandlung" },
    agreed: { nl: "Akkoord", en: "Agreed", de: "Einig" },
    contract_pending: { nl: "Contract in behandeling", en: "Contract pending", de: "Vertrag ausstehend" },
    completed: { nl: "Afgerond", en: "Completed", de: "Abgeschlossen" },
    closed_lost: { nl: "Niet doorgegaan", en: "Closed – lost", de: "Nicht zustande gekommen" },
  },
  taskStatus: {
    todo: { nl: "Te doen", en: "To do", de: "Offen" },
    in_progress: { nl: "In uitvoering", en: "In progress", de: "In Bearbeitung" },
    blocked: { nl: "Geblokkeerd", en: "Blocked", de: "Blockiert" },
    done: { nl: "Afgerond", en: "Completed", de: "Erledigt" },
  },
  listingStatus: {
    draft: { nl: "Concept", en: "Draft", de: "Entwurf" },
    submitted: { nl: "Ingediend", en: "Submitted", de: "Eingereicht" },
    needs_changes: { nl: "Aanpassing nodig", en: "Changes needed", de: "Änderungen nötig" },
    approved: { nl: "Goedgekeurd", en: "Approved", de: "Freigegeben" },
    published: { nl: "Gepubliceerd", en: "Published", de: "Veröffentlicht" },
    paused: { nl: "Gepauzeerd", en: "Paused", de: "Pausiert" },
    reserved: { nl: "Gereserveerd", en: "Reserved", de: "Reserviert" },
    sold: { nl: "Verkocht", en: "Sold", de: "Verkauft" },
    archived: { nl: "Gearchiveerd", en: "Archived", de: "Archiviert" },
    active: { nl: "Actief", en: "Active", de: "Aktiv" },
  },
  appointmentType: {
    viewing: { nl: "Bezichtiging", en: "Viewing", de: "Besichtigung" },
    handover: { nl: "Overdracht", en: "Handover", de: "Übergabe" },
    sea_trial: { nl: "Proefvaart", en: "Test sail", de: "Probefahrt" },
    inspection: { nl: "Inspectie", en: "Inspection", de: "Inspektion" },
    information: { nl: "Informatiegesprek", en: "Information call", de: "Informationsgespräch" },
    offer: { nl: "Biedingsgesprek", en: "Offer meeting", de: "Angebotsgespräch" },
  },
  channel: {
    site_chat: { nl: "Websitechat", en: "Website chat", de: "Website-Chat" },
    email: { nl: "E-mail", en: "Email", de: "E-Mail" },
    whatsapp: { nl: "WhatsApp", en: "WhatsApp", de: "WhatsApp" },
    phone: { nl: "Telefoon", en: "Phone", de: "Telefon" },
  },
  conversationStatus: {
    open: { nl: "Open", en: "Open", de: "Offen" },
    closed: { nl: "Gesloten", en: "Closed", de: "Geschlossen" },
    resolved: { nl: "Afgehandeld", en: "Resolved", de: "Erledigt" },
    pending: { nl: "In afwachting", en: "Pending", de: "Ausstehend" },
  },
  role: {
    buyer: { nl: "Koper", en: "Buyer", de: "Käufer" },
    seller: { nl: "Verkoper", en: "Seller", de: "Verkäufer" },
    broker: { nl: "Makelaar", en: "Broker", de: "Makler" },
    location_staff: { nl: "Havenmedewerker", en: "Harbour staff", de: "Hafenmitarbeiter" },
    location_manager: { nl: "Havenmanager", en: "Harbour manager", de: "Hafenmanager" },
    super_admin: { nl: "Super Admin", en: "Super Admin", de: "Super Admin" },
  },
} satisfies Record<string, Record<string, Translation>>;

export type TermGroup = keyof typeof terms;

/** Readable fallback for values the frontend does not know yet. */
export function humanize(value: string): string {
  const text = value.replaceAll("_", " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function term(locale: Locale, group: TermGroup, value: string | null | undefined): string {
  if (!value) return "—";
  const known = (terms[group] as Record<string, Translation>)[value];
  return known ? known[locale] : humanize(value);
}
