import { translate, type Locale, type Translation } from "./i18n";

/**
 * Labels for status and type values returned by the Laravel API.
 * Values come from the backend validation rules; unknown values are shown
 * in a readable form instead of as raw snake_case.
 */
const terms = {
  caseStage: {
    new: { nl: "Nieuw", en: "New", de: "Neu", fr: "Nouveau" },
    qualified: { nl: "Gekwalificeerd", en: "Qualified", de: "Qualifiziert", fr: "Qualifié" },
    viewing_requested: { nl: "Bezichtiging aangevraagd", en: "Viewing requested", de: "Besichtigung angefragt", fr: "Visite demandée" },
    viewed: { nl: "Bezichtigd", en: "Viewed", de: "Besichtigt", fr: "Visité" },
    offer_pending: { nl: "Bod in behandeling", en: "Offer pending", de: "Angebot in Prüfung", fr: "Offre en cours d’examen" },
    negotiating: { nl: "In onderhandeling", en: "Negotiating", de: "In Verhandlung", fr: "En négociation" },
    agreed: { nl: "Akkoord", en: "Agreed", de: "Einig", fr: "Accord conclu" },
    contract_pending: { nl: "Contract in behandeling", en: "Contract pending", de: "Vertrag ausstehend", fr: "Contrat en cours" },
    // Not a server stage: contract_pending with a provider-verified signed purchase contract (see CaseDetail).
    contract_signed: { nl: "Contract getekend", en: "Contract signed", de: "Vertrag unterzeichnet", fr: "Contrat signé" },
    completed: { nl: "Afgerond", en: "Completed", de: "Abgeschlossen", fr: "Finalisé" },
    closed_lost: { nl: "Niet doorgegaan", en: "Closed – lost", de: "Nicht zustande gekommen", fr: "Non abouti" },
  },
  priority: {
    low: { nl: "Laag", en: "Low", de: "Niedrig", fr: "Basse" },
    normal: { nl: "Normaal", en: "Normal", de: "Normal", fr: "Normale" },
    high: { nl: "Hoog", en: "High", de: "Hoch", fr: "Haute" },
    urgent: { nl: "Urgent", en: "Urgent", de: "Dringend", fr: "Urgente" },
  },
  offerAction: {
    accept: { nl: "Akkoord bevestigen", en: "Accept offer", de: "Angebot annehmen", fr: "Accepter l’offre" },
    reject: { nl: "Afwijzen", en: "Reject", de: "Ablehnen", fr: "Refuser" },
    counter: { nl: "Tegenbod doen", en: "Make a counteroffer", de: "Gegenangebot machen", fr: "Faire une contre-offre" },
    withdraw: { nl: "Intrekken", en: "Withdraw", de: "Zurückziehen", fr: "Retirer" },
    confirm: { nl: "Bod bevestigen", en: "Confirm offer", de: "Angebot bestätigen", fr: "Confirmer l’offre" },
    created: { nl: "Bod uitgebracht", en: "Offer made", de: "Angebot abgegeben", fr: "Offre déposée" },
    proposed: { nl: "Bod voorgesteld", en: "Offer proposed", de: "Angebot vorgeschlagen", fr: "Offre proposée" },
    submitted: { nl: "Bod ingediend", en: "Offer submitted", de: "Angebot eingereicht", fr: "Offre soumise" },
    countered: { nl: "Tegenbod gedaan", en: "Counteroffer made", de: "Gegenangebot abgegeben", fr: "Contre-offre faite" },
    accepted: { nl: "Bod geaccepteerd", en: "Offer accepted", de: "Angebot angenommen", fr: "Offre acceptée" },
    rejected: { nl: "Bod afgewezen", en: "Offer rejected", de: "Angebot abgelehnt", fr: "Offre refusée" },
    withdrawn: { nl: "Bod ingetrokken", en: "Offer withdrawn", de: "Angebot zurückgezogen", fr: "Offre retirée" },
    confirmed: { nl: "Bod bevestigd", en: "Offer confirmed", de: "Angebot bestätigt", fr: "Offre confirmée" },
    expired: { nl: "Bod verlopen", en: "Offer expired", de: "Angebot abgelaufen", fr: "Offre expirée" },
  },
  taskStatus: {
    todo: { nl: "Te doen", en: "To do", de: "Offen", fr: "À faire" },
    in_progress: { nl: "In uitvoering", en: "In progress", de: "In Bearbeitung", fr: "En cours" },
    blocked: { nl: "Geblokkeerd", en: "Blocked", de: "Blockiert", fr: "Bloqué" },
    done: { nl: "Afgerond", en: "Completed", de: "Erledigt", fr: "Terminé" },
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
    viewing: { nl: "Bezichtiging", en: "Viewing", de: "Besichtigung", fr: "Visite" },
    handover: { nl: "Overdracht", en: "Handover", de: "Übergabe", fr: "Remise" },
    sea_trial: { nl: "Proefvaart", en: "Test sail", de: "Probefahrt", fr: "Essai en mer" },
    inspection: { nl: "Inspectie", en: "Inspection", de: "Inspektion", fr: "Inspection" },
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
    ownership_proof: { nl: "Eigendomsbewijs", en: "Proof of ownership", de: "Eigentumsnachweis", fr: "Justificatif de propriété" },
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
    PASS: { nl: "Geslaagd", en: "Passed", de: "Bestanden", fr: "Réussi" }, FAIL: { nl: "Mislukt", en: "Failed", de: "Fehlgeschlagen", fr: "Échoué" },
    NOT_RUN: { nl: "Niet uitgevoerd", en: "Not run", de: "Nicht ausgeführt", fr: "Non exécuté" }, BLOCKED: { nl: "Geblokkeerd", en: "Blocked", de: "Blockiert", fr: "Bloqué" },
    pending: { nl: "In afwachting", en: "Pending", de: "Ausstehend" },
    pending_approval: { nl: "Wacht op goedkeuring", en: "Awaiting approval", de: "Wartet auf Freigabe", fr: "En attente d’approbation" },
    awaiting_approval: { nl: "Wacht op goedkeuring", en: "Awaiting approval", de: "Wartet auf Freigabe" },
    proposed: { nl: "Voorgesteld", en: "Proposed", de: "Vorgeschlagen", fr: "Proposé" },
    requested: { nl: "Aangevraagd", en: "Requested", de: "Angefragt" },
    confirmed: { nl: "Bevestigd", en: "Confirmed", de: "Bestätigt", fr: "Confirmé" },
    cancelled: { nl: "Geannuleerd", en: "Cancelled", de: "Abgesagt", fr: "Annulé" },
    canceled: { nl: "Geannuleerd", en: "Cancelled", de: "Abgesagt" },
    no_show: { nl: "Niet verschenen", en: "No-show", de: "Nicht erschienen", fr: "Absent" },
    completed: { nl: "Afgerond", en: "Completed", de: "Abgeschlossen" },
    submitted: { nl: "Ingediend", en: "Submitted", de: "Eingereicht", fr: "Soumis" },
    under_review: { nl: "In beoordeling", en: "Under review", de: "In Prüfung" },
    needs_correction: { nl: "Correctie nodig", en: "Needs correction", de: "Korrektur nötig" },
    changes_requested: { nl: "Wijzigingen gevraagd", en: "Changes requested", de: "Änderungen angefordert" },
    accepted: { nl: "Geaccepteerd", en: "Accepted", de: "Angenommen", fr: "Accepté" },
    declined: { nl: "Afgewezen", en: "Declined", de: "Abgelehnt" },
    rejected: { nl: "Afgewezen", en: "Rejected", de: "Abgelehnt", fr: "Refusé" },
    countered: { nl: "Tegenbod gedaan", en: "Countered", de: "Gegenangebot", fr: "Contre-offre" },
    withdrawn: { nl: "Ingetrokken", en: "Withdrawn", de: "Zurückgezogen", fr: "Retiré" },
    expired: { nl: "Verlopen", en: "Expired", de: "Abgelaufen", fr: "Expiré" },
    superseded: { nl: "Vervangen", en: "Superseded", de: "Ersetzt" },
    issued: { nl: "Verstuurd", en: "Issued", de: "Ausgestellt" },
    part_paid: { nl: "Deels betaald", en: "Partly paid", de: "Teilweise bezahlt" },
    paid: { nl: "Betaald", en: "Paid", de: "Bezahlt" },
    overdue: { nl: "Te laat", en: "Overdue", de: "Überfällig" },
    credited: { nl: "Gecrediteerd", en: "Credited", de: "Gutgeschrieben" },
    void: { nl: "Vervallen", en: "Void", de: "Storniert" },
    refunded: { nl: "Terugbetaald", en: "Refunded", de: "Erstattet", fr: "Remboursé" },
    converted: { nl: "Omgezet in afspraak", en: "Converted into an appointment", de: "In Termin umgewandelt", fr: "Convertie en rendez-vous" },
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
