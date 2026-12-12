"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Bot, Search } from "lucide-react";
import { ApiError, errorMessage, mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { Select } from "./ui-select";
import { humanize, statusLabel, term } from "../i18n-terms";
import { tr, type Locale } from "./ai-office";

type YachtRow = { id: string; reference: string; make: string; model: string; name: string | null };
type CaseRow = { id: string; reference: string; yacht_id: string | null; stage: string; status: string };
type Source = { ref: string; kind: string; field: string; dossier?: string; label: string; value: string | number; unit?: string | null; amount?: number; currency?: string; code?: string; task_type?: string; task_status?: string; due?: string };
type Answer = {
  question_id: string; ai_status: "ANSWERED" | "NO_VALID_ANSWER" | "AI_DISABLED";
  answer: { answer: string; insufficient_data: boolean; sources: Source[] } | null;
  subject: { type: string; label: string | null; reference: string | null; approved_specification: boolean; dossier_count: number; dossiers: Record<string, string> };
  privacy: string;
};

const nextActions: Record<string, [string, string, string, string]> = {
  qualify_lead: ["Contact the buyer within 24 hours and qualify the enquiry", "Neem binnen 24 uur contact op met de koper en kwalificeer de aanvraag", "Käufer innerhalb von 24 Stunden kontaktieren und die Anfrage qualifizieren", "Contacter l’acheteur sous 24 heures et qualifier la demande"],
  propose_viewing: ["Propose a viewing using real available slots", "Stel een bezichtiging voor met echte beschikbare tijden", "Besichtigung mit echten freien Terminen vorschlagen", "Proposer une visite avec de vrais créneaux disponibles"],
  confirm_viewing: ["Confirm or schedule the requested viewing", "Bevestig of plan de gevraagde bezichtiging", "Gewünschte Besichtigung bestätigen oder planen", "Confirmer ou planifier la visite demandée"],
  follow_up_viewing: ["Ask the buyer for feedback after the viewing", "Vraag de koper naar zijn indruk na de bezichtiging", "Käufer nach der Besichtigung um Rückmeldung bitten", "Demander à l’acheteur son avis après la visite"],
  review_offer: ["Discuss the open offer with the seller", "Bespreek het openstaande bod met de verkoper", "Offenes Angebot mit dem Verkäufer besprechen", "Discuter l’offre en cours avec le vendeur"],
  continue_negotiation: ["Follow up the negotiation with both parties", "Volg de onderhandeling op met beide partijen", "Verhandlung mit beiden Parteien weiterverfolgen", "Poursuivre la négociation avec les deux parties"],
  prepare_contract: ["Prepare the purchase contract", "Bereid de koopovereenkomst voor", "Kaufvertrag vorbereiten", "Préparer le contrat d’achat"],
  chase_signatures: ["Check contract signature progress", "Controleer de ondertekening van het contract", "Unterzeichnung des Vertrags prüfen", "Vérifier l’avancement de la signature du contrat"],
};

/** "Source: …" line under an answer, built from the server's evidence fact (never from model text). */
export function sourceLine(source: Source, locale: Locale, dossiers: Record<string, string>) {
  const t = tr(locale);
  const unit = source.unit ? " " + source.unit : "";
  if (source.kind === "specification" || source.kind === "listing") {
    return t("Source: approved specification — ", "Bron: goedgekeurde specificatie — ", "Quelle: freigegebene Spezifikation — ", "Source : spécification approuvée — ") + source.label + ": " + source.value + unit;
  }
  const dossier = t("dossier ", "dossier ", "Dossier ", "dossier ") + (source.dossier ? (dossiers[source.dossier] ?? source.dossier) : "");
  const prefix = t("Source: ", "Bron: ", "Quelle: ", "Source : ") + dossier + " — ";
  const text = String(source.value);
  switch (source.field) {
    case "stage": return prefix + t("stage", "fase", "Phase", "étape") + ": " + term(locale, "caseStage", text);
    case "status": return prefix + t("status", "status", "Status", "statut") + ": " + statusLabel(locale, text);
    case "last_activity": return prefix + t("last activity", "laatste activiteit", "letzte Aktivität", "dernière activité") + ": " + text;
    case "next_action": return prefix + t("standard next action for this stage", "standaard vervolgactie voor deze fase", "Standard-Folgeaktion für diese Phase", "action suivante standard pour cette étape") + ": " + (source.code && nextActions[source.code] ? t(...nextActions[source.code]) : text);
    case "offer": return prefix + t("offer status", "status van bod", "Angebotsstatus", "statut de l’offre") + ": " + statusLabel(locale, text) + (source.amount != null ? " (" + source.amount + " " + (source.currency ?? "") + ")" : "");
    case "task": return prefix + t("open task", "open taak", "offene Aufgabe", "tâche ouverte") + ": " + (source.task_type ? humanize(source.task_type) : text) + (source.task_status ? " (" + statusLabel(locale, source.task_status) + (source.due ? ", " + t("due", "deadline", "fällig", "échéance") + " " + source.due : "") + ")" : "");
    case "follow_ups": return prefix + t("follow-up notes with a due date", "opvolgnotities met deadline", "Folgenotizen mit Fälligkeit", "notes de suivi avec échéance") + ": " + text;
    default: return prefix + source.label + ": " + text;
  }
}

export function OfficeAsk({ locale, initial }: { locale: Locale; initial?: string }) {
  const t = tr(locale);
  const [initialKind, initialId] = (initial ?? "").split(":");
  const [kind, setKind] = useState<"yacht" | "case">(initialKind === "case" ? "case" : "yacht");
  const [subject, setSubject] = useState(initialId ?? "");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<unknown>();
  const [result, setResult] = useState<Answer>();
  const yachts = useApi<YachtRow[]>("/yachts?per_page=100");
  const cases = useApi<CaseRow[]>("/cases?per_page=100");
  const yachtName = useMemo(() => new Map((yachts.result?.data ?? []).map(yacht => [yacht.id, (yacht.make + " " + yacht.model + (yacht.name ? " (" + yacht.name + ")" : "")).trim()])), [yachts.result]);
  const options = kind === "yacht"
    ? (yachts.result?.data ?? []).map(yacht => ({ id: yacht.id, label: yachtName.get(yacht.id) + " · " + yacht.reference }))
    : (cases.result?.data ?? []).filter(row => row.status !== "closed").map(row => ({ id: row.id, label: row.reference + " · " + (row.yacht_id ? yachtName.get(row.yacht_id) ?? "" : "") + " · " + term(locale, "caseStage", row.stage) }));
  useEffect(() => { setResult(undefined); setFault(undefined); }, [subject, kind]);
  const quick: [string, string, string, string][] = kind === "yacht"
    ? [["What are the approved engine specifications?", "Wat zijn de goedgekeurde motorspecificaties?", "Wie lauten die freigegebenen Motorspezifikationen?", "Quelles sont les spécifications moteur approuvées ?"], ["Which sales action is still outstanding?", "Welke verkoopactie staat nog open?", "Welche Verkaufsaktion steht noch aus?", "Quelle action de vente reste en suspens ?"]]
    : [["Which sales action is still outstanding?", "Welke verkoopactie staat nog open?", "Welche Verkaufsaktion steht noch aus?", "Quelle action de vente reste en suspens ?"], ["What is the status of the offers?", "Wat is de status van de biedingen?", "Wie ist der Status der Angebote?", "Quel est le statut des offres ?"]];
  const submit = async (event: FormEvent, text = question) => {
    event.preventDefault();
    if (!subject || text.trim().length < 5) return;
    setBusy(true); setFault(undefined); setResult(undefined);
    try { setResult((await mutation<Answer>("/office/ask", "POST", { subject_type: kind, subject_id: subject, question: text.trim(), language: locale })).data); }
    catch (error) { setFault(error); }
    finally { setBusy(false); }
  };
  return <section className="ui-card ai-ask" aria-labelledby="ai-ask-title">
    <header className="ui-card-head"><span className="ui-card-icon ui-chip-violet" aria-hidden="true"><Bot size={17} /></span>
      <div className="ui-card-titles"><h2 id="ai-ask-title">{kind === "yacht" ? t("Ask AI about this yacht", "Vraag de AI over dit jacht", "KI zu diesem Boot fragen", "Interroger l’IA sur ce bateau") : t("Ask AI about this dossier", "Vraag de AI over dit dossier", "KI zu diesem Dossier fragen", "Interroger l’IA sur ce dossier")}</h2>
        <p>{t("Answers use only approved specifications and the dossier data you may see, and show their sources.", "Antwoorden gebruiken alleen goedgekeurde specificaties en de dossiergegevens die u mag zien, en tonen hun bronnen.", "Antworten nutzen nur freigegebene Spezifikationen und die Dossierdaten, die Sie sehen dürfen, und nennen ihre Quellen.", "Les réponses n’utilisent que les spécifications approuvées et les données du dossier que vous pouvez voir, et citent leurs sources.")}</p></div></header>
    <form className="ui-card-body ag-stack" onSubmit={submit}>
      <div className="ag-toolbar">
        <Select className="ag-select" value={kind} aria-label={t("Record type", "Soort record", "Art des Datensatzes", "Type d’enregistrement")} onChange={event => { setKind(event.target.value as "yacht" | "case"); setSubject(""); }}>
          <option value="yacht">{t("Yacht", "Jacht", "Boot", "Bateau")}</option><option value="case">{t("Sales dossier", "Verkoopdossier", "Verkaufsdossier", "Dossier de vente")}</option>
        </Select>
        <Select className="ag-select" value={subject} aria-label={kind === "yacht" ? t("Choose a yacht", "Kies een jacht", "Boot wählen", "Choisir un bateau") : t("Choose a dossier", "Kies een dossier", "Dossier wählen", "Choisir un dossier")} onChange={event => setSubject(event.target.value)}>
          <option value="">{kind === "yacht" ? t("Choose a yacht…", "Kies een jacht…", "Boot wählen…", "Choisir un bateau…") : t("Choose a dossier…", "Kies een dossier…", "Dossier wählen…", "Choisir un dossier…")}</option>
          {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
        </Select>
      </div>
      <div className="ag-toolbar" role="group" aria-label={t("Suggested questions", "Voorgestelde vragen", "Vorgeschlagene Fragen", "Questions suggérées")}>
        {quick.map(entry => <button type="button" className="ag-btn" key={entry[0]} disabled={!subject || busy} onClick={event => { setQuestion(t(...entry)); void submit(event, t(...entry)); }}>{t(...entry)}</button>)}
      </div>
      <label>{t("Your question", "Uw vraag", "Ihre Frage", "Votre question")}
        <textarea value={question} rows={2} minLength={5} maxLength={300} onChange={event => setQuestion(event.target.value)} placeholder={t("For example: which sales action is still outstanding?", "Bijvoorbeeld: welke verkoopactie staat nog open?", "Zum Beispiel: Welche Verkaufsaktion steht noch aus?", "Par exemple : quelle action de vente reste en suspens ?")} /></label>
      <div><button type="submit" className="ag-btn" disabled={!subject || busy || question.trim().length < 5}><Search size={15} aria-hidden="true" /> {busy ? t("Asking AI… this can take up to two minutes", "AI wordt gevraagd… dit kan tot twee minuten duren", "KI wird gefragt… das kann bis zu zwei Minuten dauern", "Interrogation de l’IA… cela peut prendre jusqu’à deux minutes") : t("Ask AI", "Vraag de AI", "KI fragen", "Interroger l’IA")}</button></div>
    </form>
    <div className="ui-card-body ag-stack" aria-live="polite">
      {(yachts.error ?? cases.error) ? <ApiState error={yachts.error ?? cases.error} retry={() => { yachts.reload(); cases.reload(); }} /> : null}
      {fault ? <p role="alert">{fault instanceof ApiError && fault.status === 404 ? t("This record does not exist or is not available to you.", "Dit record bestaat niet of is niet voor u beschikbaar.", "Dieser Datensatz existiert nicht oder ist für Sie nicht verfügbar.", "Cet enregistrement n’existe pas ou n’est pas disponible pour vous.") : errorMessage(fault)}</p> : null}
      {result && <div className="ai-ask-answer">
        <h3>{result.subject.label ?? ""}{result.subject.reference ? " · " + result.subject.reference : ""}</h3>
        {result.ai_status === "AI_DISABLED" && <p role="status">{t("The AI service is not switched on for this office, so no answer can be given.", "De AI-dienst staat voor dit kantoor niet aan, dus er kan geen antwoord worden gegeven.", "Der KI-Dienst ist für dieses Büro nicht aktiviert, daher ist keine Antwort möglich.", "Le service IA n’est pas activé pour ce bureau ; aucune réponse n’est possible.")}</p>}
        {result.ai_status === "NO_VALID_ANSWER" && <p role="status">{t("The AI did not return an answer that could be checked against your data (for example a figure that is not in the records), so nothing is shown. Try rephrasing the question.", "De AI gaf geen antwoord dat tegen uw gegevens kon worden gecontroleerd (bijvoorbeeld een cijfer dat niet in de gegevens staat), dus er wordt niets getoond. Formuleer de vraag anders.", "Die KI lieferte keine Antwort, die sich mit Ihren Daten prüfen ließ (zum Beispiel eine Zahl, die nicht in den Daten steht), daher wird nichts angezeigt. Formulieren Sie die Frage um.", "L’IA n’a pas fourni de réponse vérifiable avec vos données (par exemple un chiffre absent des dossiers) ; rien n’est affiché. Reformulez la question.")}</p>}
        {result.answer && <>
          <p className="ai-narrative"><strong>{result.answer.answer}</strong></p>
          {result.answer.insufficient_data && <p className="ag-muted">{t("Not enough approved data on record to answer fully; nothing has been assumed.", "Er zijn onvoldoende goedgekeurde gegevens om volledig te antwoorden; er is niets aangenomen.", "Es liegen nicht genug freigegebene Daten vor, um vollständig zu antworten; es wurde nichts angenommen.", "Les données approuvées sont insuffisantes pour répondre complètement ; rien n’a été supposé.")}</p>}
          {!result.subject.approved_specification && <p className="ag-muted">{t("This yacht has no approved specification yet.", "Dit jacht heeft nog geen goedgekeurde specificatie.", "Für dieses Boot gibt es noch keine freigegebene Spezifikation.", "Ce bateau n’a pas encore de spécification approuvée.")}</p>}
          {result.answer.sources.length > 0 && <div><h4>{t("Supporting source facts", "Ondersteunende bronnen", "Belegende Quellen", "Sources à l’appui")}</h4>
            <ul className="ai-ask-sources">{result.answer.sources.map(source => <li key={source.ref}>{sourceLine(source, locale, result.subject.dossiers)}</li>)}</ul></div>}
        </>}
        <p className="ag-muted"><small>{t("No names, contact details, notes, identity checks or documents are sent to the AI. The answer is information only; nothing was changed.", "Er worden geen namen, contactgegevens, notities, identiteitscontroles of documenten naar de AI gestuurd. Het antwoord is alleen informatie; er is niets gewijzigd.", "Es werden keine Namen, Kontaktdaten, Notizen, Identitätsprüfungen oder Dokumente an die KI gesendet. Die Antwort dient nur zur Information; nichts wurde geändert.", "Aucun nom, coordonnée, note, contrôle d’identité ni document n’est envoyé à l’IA. La réponse est informative ; rien n’a été modifié.")}</small></p>
      </div>}
    </div>
  </section>;
}
