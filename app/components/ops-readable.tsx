"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { datetime, type Locale } from "./ai-office";

/** Plain-language views of the operations API: what failed, where, the impact, what to do, and whether it is resolved. */
type Row = Record<string, unknown>;
type Four = [nl: string, en: string, de: string, fr: string];
export const say = (locale: Locale, [nl, en, de, fr]: Four) => locale === "nl" ? nl : locale === "de" ? de : locale === "fr" ? fr : en;

/** Incident sources (backend `incidents.source`) → module, what failed, and the required action. */
const sources: Record<string, { module: Four; what: Four; action: Four }> = {
  outbox: { module: ["Achtergrondverwerking", "Background processing", "Hintergrundverarbeitung", "Traitement en arrière-plan"],
    what: ["Een gebeurtenis kon niet worden verwerkt", "An event could not be processed", "Ein Ereignis konnte nicht verarbeitet werden", "Un événement n’a pas pu être traité"],
    action: ["Controleer de wachtrijen; de verwerking wordt automatisch opnieuw geprobeerd.", "Check the queues; processing is retried automatically.", "Prüfen Sie die Warteschlangen; die Verarbeitung wird automatisch wiederholt.", "Vérifiez les files d’attente ; le traitement est relancé automatiquement."] },
  outbox_subscriber: { module: ["Koppelingen", "Integrations", "Integrationen", "Intégrations"],
    what: ["Een koppeling reageerde niet op een gebeurtenis", "An integration did not handle an event", "Eine Integration hat ein Ereignis nicht verarbeitet", "Une intégration n’a pas traité un événement"],
    action: ["Controleer de koppeling bij Integraties en verwerk de gebeurtenis opnieuw.", "Check the integration and reprocess the event.", "Prüfen Sie die Integration und verarbeiten Sie das Ereignis erneut.", "Vérifiez l’intégration et retraitez l’événement."] },
  mail_send: { module: ["E-mail", "Email", "E-Mail", "E-mail"],
    what: ["Een e-mail kon niet worden verzonden", "An email could not be sent", "Eine E-Mail konnte nicht gesendet werden", "Un e-mail n’a pas pu être envoyé"],
    action: ["Controleer de verzendinstellingen van de mailbox en verstuur het bericht opnieuw vanuit de inbox.", "Check the mailbox sending settings and resend from the inbox.", "Prüfen Sie die Versandeinstellungen und senden Sie aus dem Posteingang erneut.", "Vérifiez les paramètres d’envoi et renvoyez depuis la boîte de réception."] },
  mail: { module: ["E-mail", "Email", "E-Mail", "E-mail"],
    what: ["Een e-mail kon niet worden opgehaald of verwerkt", "An email could not be fetched or processed", "Eine E-Mail konnte nicht abgerufen oder verarbeitet werden", "Un e-mail n’a pas pu être récupéré ou traité"],
    action: ["Controleer de mailboxverbinding bij Integraties.", "Check the mailbox connection under Integrations.", "Prüfen Sie die Postfachverbindung unter Integrationen.", "Vérifiez la connexion de la boîte mail dans Intégrations."] },
  mail_reconcile: { module: ["E-mail", "Email", "E-Mail", "E-mail"],
    what: ["Afstemming van verzonden e-mail mislukt", "Matching of sent email failed", "Abgleich gesendeter E-Mails fehlgeschlagen", "Le rapprochement des e-mails envoyés a échoué"],
    action: ["Controleer in de inbox of het bericht is verzonden; bevestig daarna dit incident.", "Check in the inbox whether the message was sent, then acknowledge this incident.", "Prüfen Sie im Posteingang, ob die Nachricht gesendet wurde, und bestätigen Sie dann.", "Vérifiez dans la boîte de réception si le message est parti, puis confirmez l’incident."] },
  cms_media: { module: ["Website & media", "Website & media", "Website & Medien", "Site web & médias"],
    what: ["Een afbeelding of bestand kon niet worden verwerkt", "An image or file could not be processed", "Ein Bild oder eine Datei konnte nicht verarbeitet werden", "Une image ou un fichier n’a pas pu être traité"],
    action: ["Upload het bestand opnieuw in Media.", "Upload the file again in Media.", "Laden Sie die Datei in Medien erneut hoch.", "Téléversez à nouveau le fichier dans Médias."] },
  yachts: { module: ["Jachten", "Yachts", "Yachten", "Yachts"],
    what: ["Verwerking van een jachtdossier mislukt", "Processing of a yacht record failed", "Verarbeitung eines Yachtdatensatzes fehlgeschlagen", "Le traitement d’une fiche yacht a échoué"],
    action: ["Open het jacht en sla het opnieuw op.", "Open the yacht and save it again.", "Öffnen Sie die Yacht und speichern Sie erneut.", "Ouvrez le yacht et enregistrez-le à nouveau."] },
  calendar: { module: ["Planning", "Planning", "Planung", "Planning"],
    what: ["Agendaverwerking mislukt", "Calendar processing failed", "Kalenderverarbeitung fehlgeschlagen", "Le traitement de l’agenda a échoué"],
    action: ["Controleer de afspraak en de agendakoppeling.", "Check the appointment and the calendar connection.", "Prüfen Sie den Termin und die Kalenderverbindung.", "Vérifiez le rendez-vous et la connexion de l’agenda."] },
  ai: { module: ["AI-kantoor", "AI Office", "KI-Büro", "Bureau IA"],
    what: ["Een AI-taak gaf geen geldig resultaat", "An AI task returned no valid result", "Eine KI-Aufgabe lieferte kein gültiges Ergebnis", "Une tâche IA n’a pas donné de résultat valide"],
    action: ["Controleer de route en het budget in de modelrouter; medewerkers kunnen handmatig verder.", "Check the route and budget in the model router; staff can continue manually.", "Prüfen Sie Route und Budget im Modellrouter; manuell weiterarbeiten ist möglich.", "Vérifiez la route et le budget dans le routeur ; le travail manuel reste possible."] },
};
const unknownSource = { module: ["Systeem", "System", "System", "Système"] as Four, what: ["Er is een fout opgetreden", "An error occurred", "Ein Fehler ist aufgetreten", "Une erreur s’est produite"] as Four, action: ["Bekijk de technische details en het verzoek-ID.", "Review the technical details and request ID.", "Prüfen Sie die technischen Details und die Anfrage-ID.", "Consultez les détails techniques et l’ID de requête."] as Four };
const impact: Record<string, Four> = {
  critical: ["Kritiek — klanten of medewerkers worden geblokkeerd", "Critical — customers or staff are blocked", "Kritisch — Kunden oder Mitarbeiter sind blockiert", "Critique — clients ou équipe bloqués"],
  error: ["Fout — deze functie werkt nu niet", "Error — this function is not working", "Fehler — diese Funktion arbeitet nicht", "Erreur — cette fonction ne marche pas"],
  warning: ["Waarschuwing — werkt verminderd, geen blokkade", "Warning — degraded, not blocking", "Warnung — eingeschränkt, nicht blockierend", "Avertissement — dégradé, non bloquant"],
  info: ["Informatie", "Information", "Information", "Information"],
};
const state: Record<string, Four> = {
  open: ["Open — actie nodig", "Open — action needed", "Offen — Aktion nötig", "Ouvert — action requise"],
  acknowledged: ["In behandeling", "Being handled", "In Bearbeitung", "En cours de traitement"],
  resolved: ["Opgelost", "Resolved", "Gelöst", "Résolu"],
};
const tone = (severity: unknown) => severity === "critical" || severity === "error" ? "bad" : severity === "warning" ? "warn" : "ok";

export function IncidentList({ rows, locale, actions }: { rows: Row[]; locale: Locale; actions: (row: Row) => ReactNode }) {
  const t = (v: Four) => say(locale, v);
  if (!rows.length) return <p className="ops-empty">{t(["Geen incidenten in deze selectie.", "No incidents in this selection.", "Keine Vorfälle in dieser Auswahl.", "Aucun incident dans cette sélection."])}</p>;
  return <ul className="ops-incidents">{rows.map(row => {
    const src = sources[String(row.source)] ?? unknownSource;
    return <li key={String(row.id)} className={"ops-incident is-" + tone(row.severity) + (row.status === "resolved" ? " is-resolved" : "")}>
      <header><strong>{t(src.what)}</strong><span className={"ops-chip is-" + (row.status === "resolved" ? "ok" : row.status === "acknowledged" ? "warn" : "bad")}>{t(state[String(row.status)] ?? state.open)}</span></header>
      <dl>
        <div><dt>{t(["Onderdeel", "Module", "Bereich", "Module"])}</dt><dd>{t(src.module)}</dd></div>
        <div><dt>{t(["Impact", "Impact", "Auswirkung", "Impact"])}</dt><dd>{row.status === "resolved" ? t(["Geen actieve impact — door een beheerder als opgelost vastgelegd (zie auditspoor)", "No active impact — recorded as resolved by an administrator (see audit trail)", "Keine aktive Auswirkung — von einem Administrator als gelöst erfasst (siehe Auditprotokoll)", "Aucun impact actif — consigné comme résolu par un administrateur (voir piste d’audit)"]) : t(impact[String(row.severity)] ?? impact.info)}</dd></div>
        <div><dt>{row.status === "resolved" ? t(["Eerder vereiste actie", "Action that was required", "Zuvor erforderliche Aktion", "Action qui était requise"]) : t(["Wat te doen", "Required action", "Erforderliche Aktion", "Action requise"])}</dt><dd>{t(src.action)}</dd></div>
        <div><dt>{t(["Voorkomen", "Occurrences", "Vorkommen", "Occurrences"])}</dt><dd>{String(row.occurrences ?? 1)}× · {t(["laatst", "last", "zuletzt", "dernier"])} {datetime(String(row.last_seen_at ?? ""), locale)}</dd></div>
      </dl>
      <div className="ops-incident-foot">
        <details><summary>{t(["Technische details", "Technical details", "Technische Details", "Détails techniques"])}</summary>
          <code>incident {String(row.id)} · source {String(row.source)} · severity {String(row.severity)}{row.request_id ? " · request " + String(row.request_id) : ""} · {t(["eerst gezien", "first seen", "zuerst gesehen", "vu la première fois"])} {datetime(String(row.first_seen_at ?? ""), locale)}</code>
        </details>
        {actions(row)}
      </div>
      {Array.isArray(row.trail) && row.trail.length > 0 && <details open={row.status !== "open"}><summary>{t(["Auditspoor", "Audit trail", "Auditprotokoll", "Piste d’audit"])} ({row.trail.length})</summary>
        <ol className="ops-trail">{(row.trail as Row[]).map((event, index) => <li key={index}><strong>{say(locale, ({ "ops.incident_acknowledged": ["In behandeling genomen", "Acknowledged", "In Bearbeitung genommen", "Pris en charge"], "ops.incident_retried": ["Herstel opnieuw geprobeerd", "Recovery retried", "Wiederherstellung wiederholt", "Récupération relancée"], "ops.incident_resolved": ["Opgelost gemarkeerd", "Marked resolved", "Als gelöst markiert", "Marqué résolu"] } as Record<string, Four>)[String(event.action)] ?? [String(event.action), String(event.action), String(event.action), String(event.action)])}</strong>
          {" · "}{String(event.actor ?? "system")} · {datetime(String(event.at ?? ""), locale)}{event.outcome === "failed" ? " · " + t(["controles faalden nog", "checks still failing", "Prüfungen schlagen weiter fehl", "contrôles encore en échec"]) : ""}{event.note ? <small> — {String(event.note)}</small> : null}</li>)}</ol></details>}
    </li>;
  })}</ul>;
}

const providers: Record<string, string> = { mollie: "Mollie", docusign: "DocuSign", openai: "OpenAI", google: "Google", smtp: "SMTP" };
const capabilities: Record<string, Four> = {
  payments: ["Betalingen", "Payments", "Zahlungen", "Paiements"], signatures: ["Ondertekening", "Signatures", "Unterschriften", "Signatures"],
  mail: ["E-mail", "Email", "E-Mail", "E-mail"], ai: ["AI", "AI", "KI", "IA"], analytics: ["Analytics", "Analytics", "Analytics", "Analytics"],
};
const health: Record<string, Four> = {
  ok: ["Werkt", "Working", "Funktioniert", "Fonctionne"], degraded: ["Verminderd — laatste controle mislukt", "Degraded — last check failed", "Eingeschränkt — letzte Prüfung fehlgeschlagen", "Dégradé — dernier contrôle échoué"],
  down: ["Niet bereikbaar", "Unreachable", "Nicht erreichbar", "Injoignable"], unknown: ["Nog niet gecontroleerd", "Not checked yet", "Noch nicht geprüft", "Pas encore vérifié"],
};
const errorText: Record<string, Four> = {
  HTTP_401: ["De aanbieder weigert de sleutel (ongeldige of verlopen API-sleutel).", "The provider rejects the key (invalid or expired API key).", "Der Anbieter lehnt den Schlüssel ab.", "Le fournisseur refuse la clé."],
  HTTP_403: ["Geen toegang bij de aanbieder (rechten of account niet geactiveerd).", "No access at the provider (permissions or account not activated).", "Kein Zugriff beim Anbieter.", "Pas d’accès chez le fournisseur."],
  HTTP_422: ["De aanbieder weigert het verzoek — meestal is het account nog niet volledig geactiveerd.", "The provider rejects the request — usually the account is not fully activated yet.", "Der Anbieter lehnt die Anfrage ab — meist ist das Konto noch nicht vollständig aktiviert.", "Le fournisseur refuse la requête — en général le compte n’est pas encore entièrement activé."],
  TIMEOUT: ["De aanbieder reageerde niet op tijd.", "The provider did not respond in time.", "Der Anbieter antwortete nicht rechtzeitig.", "Le fournisseur n’a pas répondu à temps."],
};

export function IntegrationList({ rows, locale }: { rows: Row[]; locale: Locale }) {
  const t = (v: Four) => say(locale, v);
  if (!rows.length) return <p className="ops-empty">{t(["Nog geen koppelingen gecontroleerd. Klik op ‘Nu controleren’.", "No integrations checked yet. Click ‘Check now’.", "Noch keine Integrationen geprüft. Klicken Sie auf ‘Jetzt prüfen’.", "Aucune intégration vérifiée. Cliquez sur « Vérifier maintenant »."])}</p>;
  return <ul className="ops-incidents">{rows.map((row, index) => {
    const status = String(row.status ?? "unknown");
    const code = row.error_code ? String(row.error_code) : "";
    return <li key={index} className={"ops-incident is-" + (status === "ok" ? "ok" : status === "degraded" ? "warn" : status === "down" ? "bad" : "warn")}>
      <header><strong>{providers[String(row.provider)] ?? String(row.provider)} · {t(capabilities[String(row.capability)] ?? [String(row.capability), String(row.capability), String(row.capability), String(row.capability)])}</strong>
        <span className={"ops-chip is-" + (status === "ok" ? "ok" : status === "down" ? "bad" : "warn")}>{t(health[status] ?? health.unknown)}</span></header>
      <dl>
        <div><dt>{t(["Laatst gelukt", "Last success", "Zuletzt erfolgreich", "Dernier succès"])}</dt><dd>{datetime(row.last_success_at as string | null, locale)}</dd></div>
        <div><dt>{t(["Laatste fout", "Last error", "Letzter Fehler", "Dernière erreur"])}</dt><dd>{row.last_error_at ? datetime(String(row.last_error_at), locale) + (code ? " — " + (errorText[code] ? t(errorText[code]) : code) : "") : "—"}</dd></div>
        <div><dt>{t(["Laatste controle", "Last check", "Letzte Prüfung", "Dernier contrôle"])}</dt><dd>{datetime(row.checked_at as string | null, locale)}{row.stale ? " · " + t(["verouderd, controleer opnieuw", "outdated, check again", "veraltet, erneut prüfen", "ancien, revérifiez"]) : ""}</dd></div>
        <div><dt>{t(["Reactietijd", "Response time", "Antwortzeit", "Temps de réponse"])}</dt><dd>{row.latency_ms != null ? String(row.latency_ms) + " ms" : "—"}</dd></div>
      </dl>
      <details><summary>{t(["Technische details", "Technical details", "Technische Details", "Détails techniques"])}</summary><code>{String(row.provider)} · {String(row.connection_ref)} · {String(row.capability)} · {code || "no error code"}</code></details>
    </li>;
  })}</ul>;
}

const ago = (seconds: number, locale: Locale) => {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? say(locale, [`${minutes} min`, `${minutes} min`, `${minutes} Min.`, `${minutes} min`]) : say(locale, [`${Math.round(minutes / 60)} uur`, `${Math.round(minutes / 60)} h`, `${Math.round(minutes / 60)} Std.`, `${Math.round(minutes / 60)} h`]);
};

function Card({ title, tone, value, lines, href }: { title: string; tone: string; value: string; lines: string[]; href?: string }) {
  const body = <><span className={"ops-dot is-" + tone} aria-hidden="true" /><small>{title}</small><strong>{value}</strong>{lines.filter(Boolean).map(line => <p key={line}>{line}</p>)}</>;
  return href ? <Link className="ops-card" href={href}>{body}</Link> : <div className="ops-card">{body}</div>;
}

/** The operations overview as status cards instead of raw JSON. */
export function OpsOverview({ data, locale }: { data: Row; locale: Locale }) {
  const t = (v: Four) => say(locale, v);
  const base = `/${locale}/dashboard/admin/ops`;
  const h = (data.health ?? {}) as Record<string, number>;
  const inc = (data.incidents ?? {}) as Record<string, number>;
  const q = (data.queues ?? {}) as { pending?: number; oldest_age_seconds?: number | null; failed_last_24h?: number; by_queue?: Record<string, number> };
  const hooks = (data.webhooks ?? {}) as Record<string, Record<string, number>>;
  const ai = ((data.ai ?? {}) as { today?: Record<string, number | null> }).today ?? {};
  const scen = (((data.quality ?? {}) as { scenarios?: Record<string, number> }).scenarios) ?? {};
  const badHooks = Object.values(hooks).reduce((sum, counts) => sum + (counts.dead_letter ?? 0) + (counts.rejected ?? 0) + (counts.retry ?? 0), 0);
  const hookTotal = Object.values(hooks).reduce((sum, counts) => sum + Object.values(counts).reduce((a, b) => a + b, 0), 0);
  const problems = (h.down ?? 0) + (h.degraded ?? 0);
  return <div className="ops-cards">
    <Card href={base + "/integrations"} tone={(h.down ?? 0) > 0 ? "bad" : problems > 0 ? "warn" : "ok"} title={t(["Koppelingen", "Integrations", "Integrationen", "Intégrations"])}
      value={problems ? t([`${problems} met problemen`, `${problems} with problems`, `${problems} mit Problemen`, `${problems} en difficulté`]) : t(["Alles werkt", "All working", "Alles funktioniert", "Tout fonctionne"])}
      lines={[t([`${h.ok ?? 0} werkt · ${h.degraded ?? 0} verminderd · ${h.down ?? 0} onbereikbaar`, `${h.ok ?? 0} working · ${h.degraded ?? 0} degraded · ${h.down ?? 0} down`, `${h.ok ?? 0} OK · ${h.degraded ?? 0} eingeschränkt · ${h.down ?? 0} ausgefallen`, `${h.ok ?? 0} OK · ${h.degraded ?? 0} dégradé · ${h.down ?? 0} injoignable`]),
        h.stale_checks ? t([`${h.stale_checks} controle verouderd`, `${h.stale_checks} check outdated`, `${h.stale_checks} Prüfung veraltet`, `${h.stale_checks} contrôle ancien`]) : ""]} />
    <Card href={base + "/incidents"} tone={(inc.critical ?? 0) + (inc.error ?? 0) > 0 ? "bad" : (inc.warning ?? 0) > 0 ? "warn" : "ok"} title={t(["Open incidenten", "Open incidents", "Offene Vorfälle", "Incidents ouverts"])}
      value={String(Object.values(inc).reduce((a, b) => a + b, 0))}
      lines={[t([`${(inc.critical ?? 0) + (inc.error ?? 0)} fouten · ${inc.warning ?? 0} waarschuwingen`, `${(inc.critical ?? 0) + (inc.error ?? 0)} errors · ${inc.warning ?? 0} warnings`, `${(inc.critical ?? 0) + (inc.error ?? 0)} Fehler · ${inc.warning ?? 0} Warnungen`, `${(inc.critical ?? 0) + (inc.error ?? 0)} erreurs · ${inc.warning ?? 0} avertissements`])]} />
    <Card href={base + "/queues"} tone={(q.failed_last_24h ?? 0) > 0 ? "bad" : (q.oldest_age_seconds ?? 0) > 900 ? "warn" : "ok"} title={t(["Achtergrondtaken", "Background jobs", "Hintergrundaufträge", "Tâches en arrière-plan"])}
      value={t([`${q.pending ?? 0} in wachtrij`, `${q.pending ?? 0} queued`, `${q.pending ?? 0} in Warteschlange`, `${q.pending ?? 0} en attente`])}
      lines={[q.oldest_age_seconds ? t([`Oudste wacht ${ago(q.oldest_age_seconds, locale)}`, `Oldest waiting ${ago(q.oldest_age_seconds, locale)}`, `Älteste wartet ${ago(q.oldest_age_seconds, locale)}`, `La plus ancienne attend ${ago(q.oldest_age_seconds, locale)}`]) : "",
        t([`${q.failed_last_24h ?? 0} mislukt in 24 uur`, `${q.failed_last_24h ?? 0} failed in 24 hours`, `${q.failed_last_24h ?? 0} fehlgeschlagen in 24 Std.`, `${q.failed_last_24h ?? 0} échouées en 24 h`])]} />
    <Card href={base + "/webhooks"} tone={badHooks ? "warn" : "ok"} title={t(["Inkomende meldingen van aanbieders", "Incoming provider notifications", "Eingehende Anbieter-Meldungen", "Notifications entrantes des fournisseurs"])}
      value={t([`${hookTotal} ontvangen`, `${hookTotal} received`, `${hookTotal} empfangen`, `${hookTotal} reçues`])}
      lines={[Object.entries(hooks).map(([provider, counts]) => `${providers[provider] ?? provider}: ${counts.processed ?? 0}`).join(" · "), badHooks ? t([`${badHooks} wachten op herverwerking`, `${badHooks} need replay`, `${badHooks} müssen erneut verarbeitet werden`, `${badHooks} à rejouer`]) : ""]} />
    <Card href={`/${locale}/dashboard/admin/ai`} tone={(ai.failed ?? 0) > 0 ? "warn" : "ok"} title={t(["AI vandaag", "AI today", "KI heute", "IA aujourd’hui"])}
      value={t([`${ai.calls ?? 0} aanroepen`, `${ai.calls ?? 0} calls`, `${ai.calls ?? 0} Aufrufe`, `${ai.calls ?? 0} appels`])}
      lines={[t([`${ai.failed ?? 0} mislukt · ${ai.fallbacks ?? 0} uitwijk`, `${ai.failed ?? 0} failed · ${ai.fallbacks ?? 0} fallbacks`, `${ai.failed ?? 0} fehlgeschlagen · ${ai.fallbacks ?? 0} Ausweich`, `${ai.failed ?? 0} échecs · ${ai.fallbacks ?? 0} repli`])]} />
    <Card href={base + "/quality"} tone={(scen.FAIL ?? 0) > 0 ? "bad" : (scen.BLOCKED ?? 0) > 0 ? "warn" : (scen.PASS ?? 0) === 0 || (scen.NOT_RUN ?? 0) > 0 ? "idle" : "ok"} title={t(["Kwaliteit (QA-scenario’s)", "Quality (QA scenarios)", "Qualität (QA-Szenarien)", "Qualité (scénarios QA)"])}
      value={t([`${scen.PASS ?? 0} geslaagd`, `${scen.PASS ?? 0} passed`, `${scen.PASS ?? 0} bestanden`, `${scen.PASS ?? 0} réussis`])}
      lines={[t([`${scen.FAIL ?? 0} mislukt · ${scen.BLOCKED ?? 0} geblokkeerd · ${scen.NOT_RUN ?? 0} niet uitgevoerd`, `${scen.FAIL ?? 0} failed · ${scen.BLOCKED ?? 0} blocked · ${scen.NOT_RUN ?? 0} not run`, `${scen.FAIL ?? 0} fehlgeschlagen · ${scen.BLOCKED ?? 0} blockiert · ${scen.NOT_RUN ?? 0} nicht ausgeführt`, `${scen.FAIL ?? 0} échoués · ${scen.BLOCKED ?? 0} bloqués · ${scen.NOT_RUN ?? 0} non exécutés`])]} />
  </div>;
}

const areaNames: Record<string, Four> = {
  identity: ["Accounts & inloggen", "Accounts & sign-in", "Konten & Anmeldung", "Comptes et connexion"], security: ["Beveiliging", "Security", "Sicherheit", "Sécurité"],
  isolation: ["Gegevensscheiding", "Data isolation", "Datentrennung", "Isolation des données"], cms: ["Website & CMS", "Website & CMS", "Website & CMS", "Site web et CMS"],
  kyc: ["Identiteitscontrole (KYC)", "Identity checks (KYC)", "Identitätsprüfung (KYC)", "Vérification d'identité (KYC)"], workflow: ["Trajecten", "Workflows", "Abläufe", "Parcours"],
  yachts: ["Jachten", "Yachts", "Yachten", "Yachts"], intake: ["Aanmeldingen", "Submissions", "Anmeldungen", "Inscriptions"], inbox: ["Berichten", "Messages", "Nachrichten", "Messages"],
  cases: ["Verkoopdossiers", "Sales cases", "Verkaufsvorgänge", "Dossiers de vente"], calendar: ["Planning", "Planning", "Planung", "Planning"],
  contracts: ["Contracten", "Contracts", "Verträge", "Contrats"], payments: ["Betalingen", "Payments", "Zahlungen", "Paiements"], office: ["AI-kantoor", "AI Office", "KI-Büro", "Bureau IA"],
  ai: ["AI-router", "AI router", "KI-Router", "Routeur IA"], operations: ["Operaties", "Operations", "Betrieb", "Opérations"], feeds: ["Jachtfeeds", "Yacht feeds", "Yacht-Feeds", "Flux de yachts"],
  analytics: ["Statistieken", "Analytics", "Statistiken", "Statistiques"], finance: ["Financiën", "Finance", "Finanzen", "Finances"],
};
export const resultNames: Record<string, Four> = {
  PASS: ["Geslaagd", "Passed", "Bestanden", "Réussi"], FAIL: ["Mislukt", "Failed", "Fehlgeschlagen", "Échoué"],
  NOT_RUN: ["Niet uitgevoerd", "Not run", "Nicht ausgeführt", "Non exécuté"], BLOCKED: ["Geblokkeerd", "Blocked", "Blockiert", "Bloqué"],
};

/** Quality Center summary: Passed / Failed / Not run / Blocked / Last execution, from the QA scenarios and test runs. */
export function QualitySummary({ scenarios, runs, locale, open }: { scenarios: Row[]; runs: Row[]; locale: Locale; open: (status: string) => void }) {
  const t = (v: Four) => say(locale, v);
  const count = (status: string) => scenarios.filter(row => row.status === status).length;
  const last = scenarios.map(row => row.last_run_at).filter(Boolean).map(String).sort().at(-1);
  const lastRun = runs.map(row => String(row.finished_at ?? row.created_at ?? "")).filter(Boolean).sort().at(-1);
  const areas = [...new Set(scenarios.map(row => String(row.area ?? "—")))];
  return <>
    <div className="ops-cards">
      {(["PASS", "FAIL", "NOT_RUN", "BLOCKED"] as const).map(status => <button key={status} type="button" className="ops-card" onClick={() => open(status)}>
        <span className={"ops-dot is-" + (status === "PASS" ? "ok" : status === "FAIL" ? "bad" : status === "BLOCKED" ? "warn" : "idle")} aria-hidden="true" />
        <small>{t(resultNames[status])}</small><strong>{count(status)}</strong><p>{t(["van", "of", "von", "sur"])} {scenarios.length} {t(["scenario’s", "scenarios", "Szenarien", "scénarios"])}</p>
      </button>)}
      <div className="ops-card"><span className="ops-dot is-idle" aria-hidden="true" /><small>{t(["Laatste uitvoering", "Last execution", "Letzte Ausführung", "Dernière exécution"])}</small>
        <strong>{last ? datetime(last, locale) : "—"}</strong><p>{lastRun ? t(["Laatste geautomatiseerde testrun", "Last automated test run", "Letzter automatischer Testlauf", "Dernier test automatisé"]) + ": " + datetime(lastRun, locale) : t(["Nog geen geautomatiseerde testrun vastgelegd", "No automated test run recorded yet", "Noch kein automatischer Testlauf erfasst", "Aucun test automatisé enregistré"])}</p></div>
    </div>
    <div className="workspace-table" role="region" tabIndex={0}><table className="admin-table">
      <thead><tr><th scope="col">{t(["Onderdeel", "Area", "Bereich", "Domaine"])}</th>{(["PASS", "FAIL", "NOT_RUN", "BLOCKED"] as const).map(status => <th key={status} scope="col">{t(resultNames[status])}</th>)}<th scope="col">{t(["Laatste uitvoering", "Last execution", "Letzte Ausführung", "Dernière exécution"])}</th></tr></thead>
      <tbody>{areas.map(area => { const rows = scenarios.filter(row => String(row.area ?? "—") === area); const when = rows.map(row => row.last_run_at).filter(Boolean).map(String).sort().at(-1);
        return <tr key={area}><td>{areaNames[area] ? say(locale, areaNames[area]) : area.replaceAll("_", " ")}</td>{(["PASS", "FAIL", "NOT_RUN", "BLOCKED"] as const).map(status => <td key={status}>{rows.filter(row => row.status === status).length}</td>)}<td>{when ? datetime(when, locale) : "—"}</td></tr>; })}</tbody>
    </table></div>
  </>;
}

/** Readable names for AI router task codes; the code stays visible as a secondary detail. */
const aiTasks: Record<string, Four> = {
  "intake.photo_preview": ["Foto-voorbeeld bij aanmelding", "Submission photo preview", "Fotovorschau bei Anmeldung", "Aperçu photo à l'inscription"],
  "intake.checklist": ["Checklist aanmelding", "Submission checklist", "Checkliste Anmeldung", "Checklist d'inscription"],
  "kyc.research": ["KYC-onderzoek", "KYC research", "KYC-Recherche", "Recherche KYC"],
  "video.plan": ["Videoplan jacht", "Yacht video plan", "Yacht-Videoplan", "Plan vidéo du yacht"],
  "mail.extract": ["Gegevens uit e-mail halen", "Extract data from e-mail", "Daten aus E-Mail extrahieren", "Extraire les données d'un e-mail"],
  "mail.triage": ["E-mail sorteren", "E-mail triage", "E-Mail-Sortierung", "Tri des e-mails"],
  "mail.reply_draft": ["Concept-antwoord e-mail", "E-mail reply draft", "E-Mail-Antwortentwurf", "Brouillon de réponse"],
  "photo.group": ["Foto's groeperen", "Group photos", "Fotos gruppieren", "Regrouper les photos"],
  "document.extract": ["Gegevens uit document halen", "Extract data from document", "Daten aus Dokument extrahieren", "Extraire les données d'un document"],
  "yacht.field_verify": ["Jachtgegevens controleren", "Verify yacht fields", "Yachtdaten prüfen", "Vérifier les données du yacht"],
  "listing.copy": ["Advertentietekst schrijven", "Write listing copy", "Inseratstext schreiben", "Rédiger le texte de l'annonce"],
  "crm.next_action": ["Volgende actie klant", "Customer next action", "Nächste Kundenaktion", "Prochaine action client"],
  "office.daily_brief": ["Dagoverzicht kantoor", "Office daily brief", "Tagesübersicht Büro", "Résumé quotidien du bureau"],
  "ops.incident_summary": ["Samenvatting incident", "Incident summary", "Vorfallzusammenfassung", "Résumé d'incident"],
  "qa.api_docs_draft": ["Concept API-documentatie", "API documentation draft", "API-Dokumentationsentwurf", "Brouillon de documentation API"],
  "qa.contract_test_suggestions": ["Voorstellen contracttests", "Contract test suggestions", "Vorschläge Vertragstests", "Suggestions de tests de contrat"],
  "qa.test_failure_triage": ["Analyse mislukte test", "Test failure triage", "Analyse fehlgeschlagener Tests", "Analyse d'échec de test"],
  "qa.security_summary": ["Beveiligingssamenvatting", "Security summary", "Sicherheitszusammenfassung", "Résumé de sécurité"],
  "qa.module_explainer": ["Uitleg module", "Module explainer", "Modulerklärung", "Explication de module"],
  "qa.schema_change_review": ["Beoordeling schemawijziging", "Schema change review", "Prüfung Schemaänderung", "Revue de changement de schéma"],
  "qa.weekly_qa_digest": ["Wekelijks QA-overzicht", "Weekly QA digest", "Wöchentlicher QA-Bericht", "Synthèse QA hebdomadaire"],
  "analytics.analyst": ["Analyse statistieken", "Analytics analyst", "Statistik-Analyse", "Analyse des statistiques"],
  "complex.escalation": ["Escalatie complexe vraag", "Complex question escalation", "Eskalation komplexer Fragen", "Escalade de question complexe"],
};
export const aiTaskName = (locale: Locale, code: string) => aiTasks[code] ? say(locale, aiTasks[code]) : code;

/** One QA scenario in plain words; raw references stay visible as secondary detail. */
export function ScenarioFacts({ row, locale }: { row: Row; locale: Locale }) {
  const t = (value: Four) => say(locale, value);
  const area = String(row.area ?? "");
  const status = String(row.status ?? "NOT_RUN");
  return <dl className="feed-facts ops-scenario">
    <div><dt>{t(["Code", "Code", "Code", "Code"])}</dt><dd>{String(row.code ?? "—")}</dd></div>
    <div><dt>{t(["Gebied", "Area", "Bereich", "Domaine"])}</dt><dd>{areaNames[area] ? say(locale, areaNames[area]) : area || "—"}</dd></div>
    <div><dt>{t(["Resultaat", "Result", "Ergebnis", "Résultat"])}</dt><dd><span className={"ops-chip is-" + (status === "PASS" ? "ok" : status === "FAIL" ? "bad" : status === "BLOCKED" ? "warn" : "idle")}>{resultNames[status] ? say(locale, resultNames[status]) : status}</span></dd></div>
    <div><dt>{t(["Laatst uitgevoerd", "Last execution", "Zuletzt ausgeführt", "Dernière exécution"])}</dt><dd>{row.last_run_at ? datetime(String(row.last_run_at), locale) : "—"}</dd></div>
    <div><dt>{t(["Eigenaar", "Owner", "Verantwortlich", "Responsable"])}</dt><dd>{String(row.owner ?? "") || "—"}</dd></div>
    <div><dt>{t(["Build / omgeving", "Build / environment", "Build / Umgebung", "Build / environnement"])}</dt><dd>{String(row.build_ref ?? "") || "—"}</dd></div>
    <div><dt>{t(["Bewijs", "Evidence", "Nachweis", "Preuve"])}</dt><dd>{String(row.evidence_ref ?? "") || "—"}</dd></div>
  </dl>;
}
