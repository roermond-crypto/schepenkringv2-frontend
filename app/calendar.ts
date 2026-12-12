import type { Locale } from "./i18n";
export type ScheduleLocale = Locale;
export type CalendarLanguageCode = ScheduleLocale | "de";
export const scheduleZone = "Europe/Amsterdam";
export const calendarHref = (locale: ScheduleLocale) => `/${locale}/dashboard/planning`;
export const isRecordId = (value: string | null): value is string => !!value && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(value);
export function calendarReturn(input: string | URLSearchParams, forLogin = true) {
  const source = new URLSearchParams(input);
  const output = new URLSearchParams(forLogin ? { return: "calendar" } : undefined);
  for (const key of ["listing", "appointment", "case", "request"]) {
    const value = source.get(key);
    if (isRecordId(value)) output.set(key, value);
  }
  return output.size ? "?" + output : "";
}
export const dayIn = (value: string | Date, timeZone = scheduleZone) => new Intl.DateTimeFormat("sv-SE", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date(value));
export const shiftDay = (value: string, days: number) => {
  const date = new Date(value + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
export const localFormat = (locale: CalendarLanguageCode, timeZone = scheduleZone) =>
  new Intl.DateTimeFormat(locale, { timeZone, dateStyle: "medium", timeStyle: "short" });
export function timeIn(value: string, timeZone: string) {
  const format = new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit",
    second: "2-digit", timeZoneName: "longOffset" });
  const parts = Object.fromEntries(format.formatToParts(new Date(value)).map(({ type, value }) => [type, value]));
  return dayIn(value, timeZone) + "T" + parts.hour + ":" + parts.minute + ":" + parts.second + (parts.timeZoneName.slice(3) || "+00:00");
}

export type CalendarAppointment = {
  id: string; appointment_type: string; status: string; starts_at_utc: string; ends_at_utc: string;
  timezone: string; location_id: string; case_id: string | null; yacht_id: string | null;
  organizer_id: string | number; version: number; notes_private: string | null; needs_assignment: boolean;
  dimension_review: boolean; hold_expires_at: string | null;
  /** Live server recheck of the reserved berth against the yacht's current dimensions (detail view only, set while dimension_review is true). */
  dimension_check?: { status: "fit" | "review" | "misfit"; missing: string[]; checked_at: string } | null;
  workflow_blocker?: string | null; workflow_instance_id?: string | null;
  email_deliveries?: { id: string; status: string; reason_code: string | null }[];
  participants: { id: string; role: string; user_id: number | string; attendance: string }[];
  resources: { resource_id: string; status: string }[];
};
export type BusyBlock = Pick<CalendarAppointment, "starts_at_utc" | "ends_at_utc">;
export type CalendarEvents = { events: CalendarAppointment[]; busy: BusyBlock[] };
export type AppointmentCase = {
  id: string; listing_id: string | null; yacht_id: string; location_id: string | null;
  buyer_id: number | null; seller_id: number | null; broker_id: number | null; version: number; status: string;
};
export type SlotData = {
  available_slots: { starts_at: string; starts_at_utc: string; resource_ids: string[] }[];
  first_available_at: string | null; timezone: string;
};
export const appointmentLabels = {
  viewing: ["Viewing", "Bezichtiging"], call: ["Call", "Gesprek"], sea_trial: ["Sea trial", "Proefvaart"],
  inspection: ["Inspection", "Inspectie"], handover: ["Handover", "Overdracht"], harbour_service: ["Harbour service", "Havendienst"],
  confirmed: ["Confirmed", "Bevestigd"], pending_approval: ["Awaiting approval", "Wacht op goedkeuring"],
  hold: ["Held", "Gereserveerd"], cancelled: ["Cancelled", "Geannuleerd"], declined: ["Declined", "Afgewezen"],
  completed: ["Completed", "Voltooid"], no_show: ["No show", "Niet verschenen"], busy: ["Busy", "Bezet"],
  new: ["Requested", "Aangevraagd"], proposed: ["Proposed", "Voorgesteld"], converted: ["Booked", "Ingepland"],
  todo: ["To do", "Te doen"], in_progress: ["In progress", "Bezig"], blocked: ["Blocked", "Geblokkeerd"], done: ["Done", "Afgerond"],
  broker: ["Broker", "Makelaar"], staff: ["Staff", "Medewerker"], manager: ["Manager", "Manager"], buyer: ["Buyer", "Koper"], seller: ["Seller", "Verkoper"],
} as const;
const germanLabels: Record<string, string> = {
  viewing: "Besichtigung", call: "Anruf", sea_trial: "Probefahrt", inspection: "Inspektion", handover: "Übergabe", harbour_service: "Hafendienst",
  confirmed: "Bestätigt", pending_approval: "Freigabe ausstehend", hold: "Reserviert", cancelled: "Abgesagt", declined: "Abgelehnt", completed: "Abgeschlossen",
  no_show: "Nicht erschienen", busy: "Belegt", new: "Angefragt", requested: "Angefragt", proposed: "Vorgeschlagen", converted: "Eingeplant",
  todo: "Zu erledigen", in_progress: "In Bearbeitung", blocked: "Gesperrt", done: "Erledigt", broker: "Makler", staff: "Mitarbeiter", manager: "Manager", buyer: "Käufer", seller: "Verkäufer",
};
const frenchLabels: Record<string, string> = {
  viewing: "Visite", call: "Appel", sea_trial: "Essai en mer", inspection: "Inspection", handover: "Remise", harbour_service: "Service portuaire",
  confirmed: "Confirmé", pending_approval: "En attente d’approbation", hold: "Réservé", cancelled: "Annulé", declined: "Refusé", completed: "Terminé",
  no_show: "Absent", busy: "Occupé", new: "Demandé", requested: "Demandé", proposed: "Proposé", converted: "Planifié",
  todo: "À faire", in_progress: "En cours", blocked: "Bloqué", done: "Terminé", broker: "Courtier", staff: "Collaborateur", manager: "Responsable", buyer: "Acheteur", seller: "Vendeur",
};
export const appointmentLabel = (value: string, locale: CalendarLanguageCode) =>
  (locale === "de" ? germanLabels[value] : locale === "fr" ? frenchLabels[value] : appointmentLabels[value as keyof typeof appointmentLabels]?.[locale === "nl" ? 1 : 0]) ?? value.replaceAll("_", " ");
