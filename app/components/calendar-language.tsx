"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { ScheduleLocale } from "../calendar";
import type { Locale } from "../i18n";

const German: Record<string, string> = {
  "Day": "Tag", "Week": "Woche", "Month": "Monat", "Agenda": "Agenda", "Today": "Heute",
  "Master calendar": "Hauptkalender", "List view": "Listenansicht", "Schedule view": "Planungsansicht", "Calendar view": "Kalenderansicht",
  "Appointments this period": "Termine in diesem Zeitraum", "Today in this period": "Heute in diesem Zeitraum",
  "Confirmed": "Bestätigt", "Completed": "Abgeschlossen", "New appointment": "Neuer Termin",
  "Previous period": "Vorheriger Zeitraum", "Next period": "Nächster Zeitraum", "Date": "Datum", "Marina": "Yachthafen",
  "All locations": "Alle Standorte", "Service": "Leistung", "All services": "Alle Leistungen", "All statuses": "Alle Status",
  "Yacht": "Yacht", "All yachts": "Alle Yachten", "Staff": "Mitarbeiter", "All staff": "Alle Mitarbeiter",
  "No appointments in this period.": "Keine Termine in diesem Zeitraum.", "appts": "Termine",
  "Appointment": "Termin", "Close": "Schließen", "Confirm": "Bestätigen", "Reschedule": "Verschieben", "Cancel": "Abbrechen",
  "Cancel appointment": "Termin absagen", "Decline": "Ablehnen", "Record outcome": "Ergebnis erfassen", "From": "Von", "Until": "Bis",
  "Case": "Vorgang", "Open case agenda": "Vorgangsagenda öffnen", "Hold expires": "Reservierung läuft ab", "Private notes": "Interne Notizen",
  "Staff assignment required.": "Mitarbeiterzuweisung erforderlich.", "Assign or replace staff": "Mitarbeiter zuweisen oder ersetzen",
  "Confirmation is blocked until the yacht dimensions and berth fit have been verified in the dossier. Reload after verification.": "Die Bestätigung ist gesperrt, bis Yachtabmessungen und Liegeplatz im Dossier geprüft wurden. Danach neu laden.",
  "Confirmation is waiting for workflow or identity checks": "Die Bestätigung wartet auf Workflow- oder Identitätsprüfungen",
  "Open approval workflow": "Freigabeworkflow öffnen", "Reload appointment": "Termin neu laden", "Email delivery": "E-Mail-Zustellung",
  "Download calendar invite": "Kalendereinladung herunterladen", "My attendance": "Meine Teilnahme", "Invited": "Eingeladen", "Accept": "Annehmen", "Maybe": "Vielleicht",
  "New time": "Neue Uhrzeit", "Required role": "Erforderliche Rolle", "Choose role": "Rolle wählen", "Staff resource": "Mitarbeiter", "Choose staff": "Mitarbeiter wählen",
  "Availability, skills and permissions are checked when you apply the assignment.": "Verfügbarkeit, Qualifikationen und Berechtigungen werden bei der Zuweisung geprüft.",
  "Reason": "Grund", "Outcome": "Ergebnis", "Apply change": "Änderung anwenden", "Alternative times": "Alternative Zeiten", "Choose time offset": "Zeitversatz wählen",
  "Viewing requests": "Besichtigungsanfragen", "Hide": "Ausblenden", "Show requests": "Anfragen anzeigen", "All requests": "Alle Anfragen",
  "Open appointment": "Termin öffnen", "Open request": "Anfrage öffnen", "Previous": "Zurück", "Next": "Weiter", "No requests.": "Keine Anfragen.", "Decline request": "Anfrage ablehnen", "Confirm decline": "Ablehnung bestätigen",
  "I have verified the yacht dimensions in the dossier. Recheck berth fit on confirmation.": "Ich habe die Yachtabmessungen im Dossier geprüft. Liegeplatz bei Bestätigung erneut prüfen.",
  "Offline · appointment is read-only.": "Offline · Termin ist schreibgeschützt.", "Confirm reschedule": "Verschiebung bestätigen", "Reschedule appointment?": "Termin verschieben?",
  "The current booking stays in place until the new time is accepted.": "Die aktuelle Buchung bleibt bestehen, bis die neue Zeit akzeptiert wurde.",
  "Open the appointment details to choose a suggested alternative time.": "Öffnen Sie die Termindetails, um eine vorgeschlagene Alternative auszuwählen.",
  "Offline · read-only agenda. Only the previously loaded period is available.": "Offline · schreibgeschützte Agenda. Nur der zuvor geladene Zeitraum ist verfügbar.",
  "This period has no offline snapshot. Reconnect to load the agenda.": "Für diesen Zeitraum ist keine Offline-Kopie verfügbar. Verbinden Sie sich, um die Agenda zu laden.",
  "Schedule viewing": "Besichtigung planen", "Open full calendar": "Vollständigen Kalender öffnen", "No upcoming viewings.": "Keine bevorstehenden Besichtigungen.",
  "No appointments in the next 31 days.": "Keine Termine in den nächsten 31 Tagen.", "This case is closed.": "Dieser Vorgang ist geschlossen.",
  "Open a case to see times and request a viewing.": "Öffnen Sie einen Vorgang, um Zeiten zu sehen und eine Besichtigung anzufragen.", "Start viewing request": "Besichtigungsanfrage starten",
  "Viewing requested. No appointment has been booked yet.": "Besichtigung angefragt. Es wurde noch kein Termin gebucht.", "Search from": "Suchen ab", "days": "Tage",
  "Available times": "Verfügbare Zeiten", " · Earliest available": " · Frühester verfügbarer Termin", "There are no available times in this period.": "In diesem Zeitraum sind keine Termine verfügbar.",
  "Request a viewing without a preferred time.": "Besichtigung ohne bevorzugte Zeit anfragen.", "Reload case": "Vorgang neu laden", "Request viewing": "Besichtigung anfragen", "Book appointment": "Termin buchen",
  "Offline. Requests are not submitted and do not reserve a time. Save a draft and review availability when online. Drafts are kept only in this screen.": "Offline. Anfragen werden nicht gesendet und reservieren keine Zeit. Entwurf speichern und online die Verfügbarkeit prüfen. Entwürfe bleiben nur in dieser Ansicht erhalten.",
  "Unsent requests": "Nicht gesendete Anfragen", "Not submitted · viewing request": "Nicht gesendet · Besichtigungsanfrage", "No preferred time": "Keine bevorzugte Zeit",
  "No appointment is booked. Review live availability, then explicitly submit.": "Es ist kein Termin gebucht. Aktuelle Verfügbarkeit prüfen und anschließend ausdrücklich senden.",
  "Review availability": "Verfügbarkeit prüfen", "Discard draft": "Entwurf verwerfen", "Save as unsent request": "Als nicht gesendete Anfrage speichern",
  "Harbour planner": "Hafenplanung", "Choose a marina to see its schedule.": "Wählen Sie einen Yachthafen, um die Planung zu sehen.",
  "Planning date": "Planungsdatum", "Available": "Verfügbar", "Occupied": "Belegt", "Blocked": "Gesperrt", "Maintenance": "Wartung",
  "Length": "Länge", "Beam": "Breite", "Draft": "Tiefgang", "Resources": "Ressourcen", "Berths and spaces": "Liegeplätze und Flächen", "Available spaces": "Verfügbare Liegeplätze",
  "No appointments in this period": "Keine Termine in diesem Zeitraum", "No resources configured.": "Keine Ressourcen eingerichtet.", "No dimensions recorded": "Keine Abmessungen erfasst",
  "Assigned yacht": "Zugewiesene Yacht", "No spaces configured.": "Keine Liegeplätze eingerichtet.", "Preparation tasks": "Vorbereitungsaufgaben", "Open task workspace": "Aufgabenbereich öffnen",
  "No due date": "Keine Frist", "No preparation tasks in this period.": "Keine Vorbereitungsaufgaben in diesem Zeitraum.", "Edit capacity": "Kapazität ändern", "Save": "Speichern",
};
const Language = createContext<Locale | null>(null);
export function CalendarLanguage({ locale, children }: { locale: ScheduleLocale; children: ReactNode }) {
  const [language, setLanguage] = useState<Locale>(locale);
  return <Language.Provider value={language}><div lang={language}>
    <label className="schedule-language">{language === "de" ? "Kalendersprache" : language === "nl" ? "Kalendertaal" : "Calendar language"}
      <select value={language} onChange={event => setLanguage(event.target.value as typeof language)}><option value="nl">Nederlands</option><option value="en">English</option><option value="de">Deutsch</option></select>
    </label>{children}</div></Language.Provider>;
}
export function useCalendarCopy(locale: ScheduleLocale) {
  const language = useContext(Language) ?? locale;
  return { language, t: (en: string, nl: string) => language === "de" ? German[en] ?? en : language === "nl" ? nl : en };
}
