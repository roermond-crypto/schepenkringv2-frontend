import { translate, type Locale, type Translation } from "./i18n";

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
  documentType: {
    ownership_proof: { nl: "Eigendomsbewijs", en: "Proof of ownership", de: "Eigentumsnachweis" },
    registration: { nl: "Registratiebewijs", en: "Registration", de: "Registrierung" },
    ce_certificate: { nl: "CE-certificaat", en: "CE certificate", de: "CE-Zertifikat" },
    survey: { nl: "Keuringsrapport", en: "Survey report", de: "Gutachten" },
    broker_mandate: { nl: "Makelaarsmandaat", en: "Broker mandate", de: "Maklermandat" },
    vat_proof: { nl: "Btw-bewijs", en: "VAT proof", de: "Mehrwertsteuernachweis" },
    insurance: { nl: "Verzekering", en: "Insurance", de: "Versicherung" },
    manual: { nl: "Handleiding", en: "Manual", de: "Handbuch" },
    other: { nl: "Overig", en: "Other", de: "Sonstiges" },
  },
  role: {
    buyer: { nl: "Koper", en: "Buyer", de: "Käufer" },
    seller: { nl: "Verkoper", en: "Seller", de: "Verkäufer" },
    broker: { nl: "Makelaar", en: "Broker", de: "Makler" },
    location_staff: { nl: "Havenmedewerker", en: "Harbour staff", de: "Hafenmitarbeiter" },
    location_manager: { nl: "Havenmanager", en: "Harbour manager", de: "Hafenmanager" },
    super_admin: { nl: "Super Admin", en: "Super Admin", de: "Super Admin" },
  },
  /** Generic record statuses shown in status badges across modules. */
  status: {
    pending: { nl: "In afwachting", en: "Pending", de: "Ausstehend" },
    pending_approval: { nl: "Wacht op goedkeuring", en: "Awaiting approval", de: "Wartet auf Freigabe" },
    awaiting_approval: { nl: "Wacht op goedkeuring", en: "Awaiting approval", de: "Wartet auf Freigabe" },
    proposed: { nl: "Voorgesteld", en: "Proposed", de: "Vorgeschlagen" },
    requested: { nl: "Aangevraagd", en: "Requested", de: "Angefragt" },
    confirmed: { nl: "Bevestigd", en: "Confirmed", de: "Bestätigt" },
    cancelled: { nl: "Geannuleerd", en: "Cancelled", de: "Abgesagt" },
    canceled: { nl: "Geannuleerd", en: "Cancelled", de: "Abgesagt" },
    no_show: { nl: "Niet verschenen", en: "No-show", de: "Nicht erschienen" },
    completed: { nl: "Afgerond", en: "Completed", de: "Abgeschlossen" },
    submitted: { nl: "Ingediend", en: "Submitted", de: "Eingereicht" },
    under_review: { nl: "In beoordeling", en: "Under review", de: "In Prüfung" },
    needs_correction: { nl: "Correctie nodig", en: "Needs correction", de: "Korrektur nötig" },
    changes_requested: { nl: "Wijzigingen gevraagd", en: "Changes requested", de: "Änderungen angefordert" },
    accepted: { nl: "Geaccepteerd", en: "Accepted", de: "Angenommen" },
    declined: { nl: "Afgewezen", en: "Declined", de: "Abgelehnt" },
    rejected: { nl: "Afgewezen", en: "Rejected", de: "Abgelehnt" },
    countered: { nl: "Tegenbod gedaan", en: "Countered", de: "Gegenangebot" },
    withdrawn: { nl: "Ingetrokken", en: "Withdrawn", de: "Zurückgezogen" },
    expired: { nl: "Verlopen", en: "Expired", de: "Abgelaufen" },
    superseded: { nl: "Vervangen", en: "Superseded", de: "Ersetzt" },
    issued: { nl: "Verstuurd", en: "Issued", de: "Ausgestellt" },
    part_paid: { nl: "Deels betaald", en: "Partly paid", de: "Teilweise bezahlt" },
    paid: { nl: "Betaald", en: "Paid", de: "Bezahlt" },
    overdue: { nl: "Te laat", en: "Overdue", de: "Überfällig" },
    credited: { nl: "Gecrediteerd", en: "Credited", de: "Gutgeschrieben" },
    void: { nl: "Vervallen", en: "Void", de: "Storniert" },
    refunded: { nl: "Terugbetaald", en: "Refunded", de: "Erstattet" },
    failed: { nl: "Mislukt", en: "Failed", de: "Fehlgeschlagen" },
    processing: { nl: "In verwerking", en: "Processing", de: "In Bearbeitung" },
    succeeded: { nl: "Gelukt", en: "Succeeded", de: "Erfolgreich" },
    running: { nl: "Bezig", en: "Running", de: "Läuft" },
    queued: { nl: "In wachtrij", en: "Queued", de: "In Warteschlange" },
    ready: { nl: "Gereed", en: "Ready", de: "Bereit" },
    inactive: { nl: "Inactief", en: "Inactive", de: "Inaktiv" },
    disabled: { nl: "Uitgeschakeld", en: "Disabled", de: "Deaktiviert" },
    enabled: { nl: "Ingeschakeld", en: "Enabled", de: "Aktiviert" },
    verified: { nl: "Geverifieerd", en: "Verified", de: "Verifiziert" },
    unverified: { nl: "Niet geverifieerd", en: "Not verified", de: "Nicht verifiziert" },
    private: { nl: "Privé", en: "Private", de: "Privat" },
    public: { nl: "Openbaar", en: "Public", de: "Öffentlich" },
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
  return known ? translate(locale, known) : humanize(value);
}

/** Label for any status value: checks the generic, listing, case, task and conversation groups. */
export function statusLabel(locale: Locale, value: string | null | undefined): string {
  if (!value) return "—";
  for (const group of ["status", "listingStatus", "caseStage", "taskStatus", "conversationStatus"] as const) {
    const known = (terms[group] as Record<string, Translation>)[value];
    if (known) return translate(locale, known);
  }
  return humanize(value);
}
