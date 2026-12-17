"use client";
import { Select } from "./ui-select";
import { useLocale as useWorkspaceLocale } from "./locale-context";
import { intlLocale, translate as translateText, type Locale } from "../i18n";

import {FilterPanel} from "./filter-panel";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import "../forms.css";

type Source = { id: string; created_at?: string; source_json: { url: string; title: string; excerpt: string; observed_at?: string; publisher?: string } };
type Suggestion = { source_id: string; value: string; quote: string; match_reason?: string };
type Candidate = { id: string; field_key: string; version: number; identity_status: string; status: string; existing_value: unknown; suggestions_json: Suggestion[]; decisions?: { id: string; action: string; created_at: string; decision_json?: { conflict_resolution?: string | null } }[] };
type Purpose = "kyc_due_diligence" | "crm_enrichment";
type RunSummary = { id: string; submission_id: string; status: string; version: number; purpose?: Purpose; person_name?: string; cost_usd_minor: number; reserved_usd_minor: number; source_stale: boolean; incident_id?: string; created_at?: string; updated_at?: string; undecided_candidates?: number };
type Run = RunSummary & { candidates: Candidate[]; sources: Source[]; cost_basis?: string; person_budget: { limit_usd_minor: number; accounted_cost_usd_minor: number; reserved_usd_minor: number }; calls: { id: string; field_key: string; kind: string; status: string; attempts: number; cost_usd_minor: number }[]; incident_history: { id: string; created_at: string; redacted_diff: unknown }[] };
type Eligibility = { user_id: number; role: string; display_name: string | null; eligible: boolean; reason_code: string | null; submission_id: string | null };
type T = (nl: string, en: string, de: string, fr: string) => string;

const readable = (value: string) => value.replaceAll("_", " ");
const money = (locale: Locale, minor: number) => new Intl.NumberFormat(intlLocale[locale], { style: "currency", currency: "USD" }).format(minor / 100);
const when = (locale: Locale, value: string) => new Date(value).toLocaleString(intlLocale[locale]);
function safeSource(url: string) { try { const parsed = new URL(url); return parsed.protocol === "https:" && !parsed.username && !parsed.password ? parsed.href : undefined; } catch { return undefined; } }
function useT(): [Locale, T] { const locale = useWorkspaceLocale(); return [locale, (nl, en, de, fr) => translateText(locale, { nl, en, de, fr })]; }

/** The two research purposes the API supports: due diligence for a KYC review, or enrichment of an existing CRM client. */
const purposeLabel = (t: T, purpose: Purpose) => purpose === "crm_enrichment"
  ? t("CRM-verrijking", "CRM enrichment", "CRM-Anreicherung", "Enrichissement CRM")
  : t("KYC-due diligence", "KYC due diligence", "KYC-Sorgfaltsprüfung", "Due diligence KYC");
const identityLabel = (t: T, status: string) => ({
  corroborated: t("Identiteit bevestigd door bronnen", "Identity corroborated by sources", "Identität durch Quellen bestätigt", "Identité corroborée par les sources"),
  conflict: t("Tegenstrijdige bronnen", "Conflicting sources", "Widersprüchliche Quellen", "Sources contradictoires"),
  ambiguous: t("Identiteit onduidelijk (naamgenoten)", "Identity ambiguous (namesakes)", "Identität unklar (Namensvettern)", "Identité ambiguë (homonymes)"),
  unknown: t("Geen bruikbare bron", "No usable source", "Keine verwertbare Quelle", "Aucune source exploitable"),
}[status] ?? readable(status));
const statusName = (t: T, status: string) => ({
  queued: t("In wachtrij", "Queued", "In Warteschlange", "En file d’attente"), running: t("Bezig", "Running", "Läuft", "En cours"),
  completed: t("Afgerond", "Completed", "Abgeschlossen", "Terminé"), partial_budget: t("Budget deels gebruikt", "Partial (budget)", "Teilweise (Budget)", "Partiel (budget)"),
  needs_attention: t("Aandacht nodig", "Needs attention", "Aufmerksamkeit nötig", "Attention requise"), blocked: t("Geblokkeerd", "Blocked", "Blockiert", "Bloqué"),
  pending: t("Open", "Pending", "Offen", "En attente"), accepted: t("Overgenomen", "Accepted", "Übernommen", "Accepté"), rejected: t("Afgewezen", "Rejected", "Abgelehnt", "Rejeté"),
}[status] ?? readable(status));

function PurposeSelect({ value, onChange, disabled }: { value: Purpose; onChange: (value: Purpose) => void; disabled?: boolean }) {
  const [, t] = useT();
  return <label>{t("Doel van het onderzoek", "Research purpose", "Zweck der Recherche", "Objet de la recherche")}<Select value={value} disabled={disabled} onChange={e => onChange(e.target.value as Purpose)}>
    {(["kyc_due_diligence", "crm_enrichment"] as Purpose[]).map(purpose => <option key={purpose} value={purpose}>{purposeLabel(t, purpose)}</option>)}
  </Select><small>{value === "crm_enrichment"
    ? t("Vult ontbrekende CRM-gegevens van een bestaande klant aan. Dit is geen identiteitscontrole.", "Completes missing CRM details of an existing client. This is not an identity check.", "Ergänzt fehlende CRM-Daten eines bestehenden Kunden. Dies ist keine Identitätsprüfung.", "Complète les données CRM manquantes d’un client existant. Ce n’est pas une vérification d’identité.")
    : t("Ondersteunt de KYC-beoordeling met openbare bronnen. Een beoordelaar beslist altijd zelf.", "Supports the KYC review with public sources. A reviewer always decides.", "Unterstützt die KYC-Prüfung mit öffentlichen Quellen. Die Entscheidung trifft immer ein Prüfer.", "Appuie la vérification KYC avec des sources publiques. Un vérificateur décide toujours.")}</small></label>;
}

export function KycResearch({ submissionId }: { submissionId: string }) {
  const [expanded, setExpanded] = useState(false);
  const [, t] = useT();
  const title = t("AI-onderzoek en bronnen", "AI research & sources", "KI-Recherche und Quellen", "Recherche IA et sources");
  return <section className="kyc-research" aria-label={title}><h3>{title}</h3>
    <p>{t("Online overeenkomst ≠ geverifieerde identiteit. Onderzoek keurt KYC nooit goed.", "Online match ≠ verified identity. Research never approves KYC.", "Online-Treffer ≠ verifizierte Identität. Recherche genehmigt KYC nie.", "Correspondance en ligne ≠ identité vérifiée. La recherche n’approuve jamais le KYC.")}</p>
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? t("Onderzoek sluiten", "Close research", "Recherche schließen", "Fermer la recherche") : t("Onderzoek openen", "Open research", "Recherche öffnen", "Ouvrir la recherche")}</button>
    {expanded && <SubmissionResearch key={submissionId} submissionId={submissionId} />}
  </section>;
}

function SubmissionResearch({ submissionId }: { submissionId: string }) {
  const [, t] = useT();
  const availability = useApi<{ status: string; reason_code: string | null }>("/kyc/reviews/" + submissionId + "/research-availability");
  const [runId, setRunId] = useState<string>(); const [pending, setPending] = useState(false); const [error, setError] = useState<unknown>();
  const [purpose, setPurpose] = useState<Purpose>("kyc_due_diligence");
  return <><ApiState error={availability.error} retry={availability.reload}>{availability.result && <>
    <p role="status">{availability.result.data.status === "available"
      ? t("Onderzoek is toegestaan volgens het vastgelegde beleid.", "Eligible for research under the recorded policy.", "Recherche gemäß der hinterlegten Richtlinie zulässig.", "Recherche autorisée selon la politique enregistrée.")
      : t("Onderzoek geblokkeerd: ", "Research blocked: ", "Recherche blockiert: ", "Recherche bloquée : ") + readable(availability.result.data.reason_code ?? "unavailable")}</p>
    {availability.result.data.status === "available" && <div className="workspace-fields">
      <PurposeSelect value={purpose} onChange={setPurpose} disabled={pending || !!runId} />
      <button type="button" disabled={pending || !!runId} onClick={async () => { setPending(true); setError(undefined); try { setRunId((await mutation<Run>("/kyc/reviews/" + submissionId + "/research-runs", "POST", { purpose })).data.id); } catch (e) { setError(e); } finally { setPending(false); } }}>{t("Persoonsonderzoek starten", "Start person research", "Personenrecherche starten", "Lancer la recherche sur la personne")}</button>
    </div>}
  </>}</ApiState>{error !== undefined && <ApiState error={error} retry={availability.reload} />}
    {runId && <ResearchRun key={runId} runId={runId} />}
    <RunHistory submissionId={submissionId} onSelect={setRunId} />
  </>;
}

function RunHistory({ submissionId, onSelect }: { submissionId?: string; onSelect: (id: string) => void }) {
  const [locale, t] = useT();
  const [cursor, setCursor] = useState<string>(); const [status, setStatus] = useState(""); const [purpose, setPurpose] = useState("");
  const params = new URLSearchParams({ limit: "25" }); if (cursor) params.set("cursor", cursor); if (status) params.set("status", status); if (purpose) params.set("purpose", purpose);
  const list = useApi<RunSummary[]>("/kyc/research-runs?" + params);
  const items = list.result?.data.filter(run => !submissionId || run.submission_id === submissionId);
  return <section><h4>{t("Onderzoeksgeschiedenis", "Research history", "Rechercheverlauf", "Historique des recherches")}</h4>
    <label>{t("Status", "Research status", "Status", "Statut")}<Select value={status} onChange={e => { setStatus(e.target.value); setCursor(undefined); }}><option value="">{t("Alle", "All", "Alle", "Tous")}</option>{["queued", "running", "completed", "partial_budget", "needs_attention", "blocked"].map(s => <option key={s} value={s}>{statusName(t, s)}</option>)}</Select></label>
    <label>{t("Doel", "Purpose", "Zweck", "Objet")}<Select value={purpose} onChange={e => { setPurpose(e.target.value); setCursor(undefined); }}><option value="">{t("Alle", "All", "Alle", "Tous")}</option>{(["kyc_due_diligence", "crm_enrichment"] as Purpose[]).map(p => <option key={p} value={p}>{purposeLabel(t, p)}</option>)}</Select></label>
    <button type="button" onClick={list.reload}>{t("Geschiedenis vernieuwen", "Refresh history", "Verlauf aktualisieren", "Actualiser l’historique")}</button><ApiState error={list.error} retry={list.reload}>{items && <>
      {items.length ? <ul>{items.map(run => <li key={run.id}><button type="button" onClick={() => onSelect(run.id)}>{run.person_name ?? run.id} · {statusName(t, run.status)}</button>{run.purpose && " · " + purposeLabel(t, run.purpose)} · {money(locale, run.cost_usd_minor)} · {run.undecided_candidates ?? 0} {t("wachten op beoordeling", "awaiting review", "warten auf Prüfung", "en attente d’examen")}{run.created_at && " · " + when(locale, run.created_at)}{run.incident_id && " · " + t("Incident", "Incident", "Vorfall", "Incident") + " " + run.incident_id}</li>)}</ul> : <p>{t("Geen onderzoeken op deze pagina.", "No runs on this page.", "Keine Recherchen auf dieser Seite.", "Aucune recherche sur cette page.")}</p>}
      <button type="button" disabled={!cursor} onClick={() => setCursor(undefined)}>{t("Nieuwste onderzoeken", "Latest runs", "Neueste Recherchen", "Recherches récentes")}</button><button type="button" disabled={!list.result?.meta?.next_cursor} onClick={() => setCursor(list.result?.meta?.next_cursor ?? undefined)}>{t("Oudere onderzoeken", "Older runs", "Ältere Recherchen", "Recherches plus anciennes")}</button>
    </>}</ApiState></section>;
}

function ResearchRun({ runId }: { runId: string }) {
  const [locale, t] = useT();
  const state = useApi<Run>("/kyc/research-runs/" + runId); const run = state.result?.data;
  const [pending, setPending] = useState(false); const [error, setError] = useState<unknown>();
  const { account } = useSession();
  const polls = useRef(0);
  // Poll only while active, with a hard stop. The operator can explicitly refresh afterwards.
  useEffect(() => { if (!run || !["queued", "running"].includes(run.status) || polls.current >= 12) return;
    const timer = window.setInterval(() => { if (++polls.current >= 12) window.clearInterval(timer); state.reload(); }, 5000);
    return () => window.clearInterval(timer);
  }, [runId, run?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  async function act(path: string, body: unknown, version?: number) { setPending(true); setError(undefined); try { await mutation("/kyc/research-runs/" + runId + path, "POST", body, version); state.reload(); } catch (e) { setError(e); } finally { setPending(false); } }
  return <section aria-label={t("Onderzoek", "Research run", "Recherche", "Recherche")}><button type="button" onClick={state.reload}>{t("Onderzoek vernieuwen", "Refresh run", "Recherche aktualisieren", "Actualiser la recherche")}</button><ApiState error={state.error} retry={state.reload}>{run && <>
    <h4>{t("Onderzoek", "Run", "Recherche", "Recherche")} {run.id}</h4><p role="status">{statusName(t, run.status)}{run.purpose && " · " + purposeLabel(t, run.purpose)} · {t("Verantwoorde kosten", "Accounted cost", "Verbuchte Kosten", "Coût comptabilisé")} {money(locale, run.cost_usd_minor)} · {t("Gereserveerd", "Reserved", "Reserviert", "Réservé")} {money(locale, run.reserved_usd_minor)}</p>
    <p>{t("Model en duur: niet geleverd door deze API. Kostenbasis:", "Model and duration: not supplied by this API. Cost basis:", "Modell und Dauer: von dieser API nicht geliefert. Kostenbasis:", "Modèle et durée : non fournis par cette API. Base de coût :")} {readable(run.cost_basis ?? "unavailable")}. {t("Afstemming met de providerfactuur gebeurt apart.", "Provider invoice reconciliation is separate.", "Der Abgleich mit der Anbieterrechnung erfolgt separat.", "Le rapprochement avec la facture du fournisseur est séparé.")}</p>
    <p>{t("Dagbudget per persoon", "Daily person budget", "Tagesbudget pro Person", "Budget quotidien par personne")} {money(locale, run.person_budget.limit_usd_minor)} · {t("Verantwoord", "Accounted", "Verbucht", "Comptabilisé")} {money(locale, run.person_budget.accounted_cost_usd_minor)} · {t("Gereserveerd", "Reserved", "Reserviert", "Réservé")} {money(locale, run.person_budget.reserved_usd_minor)}</p>
    {run.source_stale && <p role="alert">{t("De antwoorden zijn gewijzigd sinds dit onderzoek. Start een nieuw onderzoek op de laatste inzending voordat je suggesties overneemt.", "Answers changed since this run. Start research against the latest submission before accepting suggestions.", "Die Antworten haben sich seit dieser Recherche geändert. Starten Sie eine neue Recherche zur neuesten Einreichung, bevor Sie Vorschläge übernehmen.", "Les réponses ont changé depuis cette recherche. Lancez une recherche sur la dernière soumission avant d’accepter des suggestions.")}</p>}
    {run.incident_id && <p>{t("Incident", "Incident", "Vorfall", "Incident")}: {run.incident_id}</p>}
    {run.candidates.length === 0 && <p>{t("Geen onderbouwde veldsuggesties. Ontbrekende informatie vraagt handmatige beoordeling.", "No supported field suggestions. Missing information needs manual review.", "Keine belegten Feldvorschläge. Fehlende Angaben erfordern eine manuelle Prüfung.", "Aucune suggestion de champ étayée. Les informations manquantes nécessitent un examen manuel.")}</p>}
    {run.candidates.map(candidate => <CandidateReview key={candidate.id + ":" + candidate.version} candidate={candidate} sources={run.sources} stale={run.source_stale} pending={pending} onDecision={(body) => act("/candidates/" + candidate.id + "/decisions", body, candidate.version)} />)}
    <h4>{t("Bronnenbibliotheek", "Source library", "Quellenbibliothek", "Bibliothèque de sources")}</h4>{run.sources.length ? <ul>{run.sources.map(source => <li key={source.id}><SourceLink source={source} /><p>{source.source_json.excerpt}</p></li>)}</ul> : <p>{t("Geen bronnen bewaard.", "No sources retained.", "Keine Quellen gespeichert.", "Aucune source conservée.")}</p>}
    <details><summary>{t("Pogingen en incidentgeschiedenis", "Attempts and incident history", "Versuche und Vorfallverlauf", "Tentatives et historique des incidents")}</summary><ul>{run.calls.map(call => <li key={call.id}>{call.field_key} · {call.kind} · {readable(call.status)} · {t("pogingen", "attempts", "Versuche", "tentatives")} {call.attempts} · {money(locale, call.cost_usd_minor)}</li>)}</ul><ul>{run.incident_history.map(incident => <li key={incident.id}>{when(locale, incident.created_at)} · {JSON.stringify(incident.redacted_diff)}</li>)}</ul></details>
    {["partial_budget", "needs_attention", "blocked"].includes(run.status) && <button type="button" disabled={pending || run.source_stale || run.calls.some(c => ["running", "uncertain"].includes(c.status))} onClick={() => void act("/resume", {})}>{t("Geschikt onderzoek opnieuw proberen", "Retry eligible run", "Geeignete Recherche wiederholen", "Relancer la recherche éligible")}</button>}
    {account.capabilities.includes("integrations.manage") && <form className="workspace-fields" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); void act("/budget", { extra_budget_usd_minor: Number(data.get("budget")), reason: data.get("reason") }, run.version); }}><h4>{t("Extra budget goedkeuren", "Approve extra budget", "Zusätzliches Budget freigeben", "Approuver un budget supplémentaire")}</h4><label>{t("Extra budget (USD-centen)", "Extra budget (USD cents)", "Zusätzliches Budget (USD-Cent)", "Budget supplémentaire (cents USD)")}<input name="budget" type="number" min={0} max={100000} step={1} required /></label><label>{t("Reden voor goedkeuring", "Budget approval reason", "Begründung der Freigabe", "Motif de l’approbation")}<input name="reason" required minLength={10} maxLength={500} /></label><button disabled={pending}>{t("Budgetgoedkeuring vastleggen", "Record budget approval", "Budgetfreigabe erfassen", "Enregistrer l’approbation du budget")}</button></form>}
  </>}</ApiState>{error !== undefined && <ApiState error={error} retry={state.reload} />}</section>;
}

function SourceLink({ source }: { source: Source }) {
  const [, t] = useT();
  const data = source.source_json; const url = safeSource(data.url);
  return <>{url ? <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{data.title || url}</a> : <span>{t("Bron-URL niet beschikbaar", "Source URL unavailable", "Quell-URL nicht verfügbar", "URL de la source indisponible")}</span>} · {data.publisher || (url ? new URL(url).hostname : t("Uitgever onbekend", "Publisher unavailable", "Herausgeber unbekannt", "Éditeur indisponible"))} · {data.observed_at || source.created_at || t("Datum onbekend", "Date unavailable", "Datum unbekannt", "Date indisponible")}</>;
}

/** Same rule as the API: a conflict can only be resolved with a written resolution of at least this length. */
const RESOLUTION_MIN = 20;

function CandidateReview({ candidate, sources, stale, pending, onDecision }: { candidate: Candidate; sources: Source[]; stale: boolean; pending: boolean; onDecision: (body: unknown) => Promise<void> }) {
  const [locale, t] = useT();
  const [action, setAction] = useState("reject"); const [selected, setSelected] = useState(0); const [confirmed, setConfirmed] = useState(false);
  const [resolution, setResolution] = useState("");
  const suggestion = candidate.suggestions_json[selected]; const source = sources.find(s => s.id === suggestion?.source_id);
  const supported = !!suggestion && !!source && !!safeSource(source.source_json.url) && !!suggestion.value && suggestion.quote.includes(suggestion.value) && source.source_json.excerpt.includes(suggestion.quote);
  // Corroborated suggestions can be accepted; conflicting sources only with a written resolution. Ambiguous or unknown
  // identities stay manual. No confidence score authorizes a match.
  const conflict = candidate.identity_status === "conflict";
  const canAccept = (candidate.identity_status === "corroborated" || conflict) && supported && !stale;
  const resolved = !conflict || resolution.trim().length >= RESOLUTION_MIN;
  const [value, setValue] = useState(suggestion?.value ?? "");
  function decide(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget);
    void onDecision({ action, reason: data.get("reason"), ...(action !== "reject" ? { source_id: suggestion.source_id, identity_confirmed: confirmed, ...(conflict ? { conflict_resolution: resolution.trim() } : {}) } : {}), ...(action === "edit" ? { value } : {}) }); }
  return <fieldset disabled={pending}><legend>{readable(candidate.field_key)} · {identityLabel(t, candidate.identity_status)}</legend>
    <p>{t("Huidig antwoord", "Current answer", "Aktuelle Antwort", "Réponse actuelle")}: {candidate.existing_value == null ? t("Ontbreekt", "Missing", "Fehlt", "Manquante") : typeof candidate.existing_value === "string" ? candidate.existing_value : JSON.stringify(candidate.existing_value)}</p>
    {conflict && canAccept && <p role="note">{t(`De bronnen spreken elkaar tegen (${candidate.suggestions_json.length} voorstellen). Kies het juiste voorstel, bevestig de identiteit zelf en leg vast waarom dit voorstel klopt.`, `The sources disagree (${candidate.suggestions_json.length} proposals). Choose the correct proposal, confirm the identity yourself and record why this proposal is right.`, `Die Quellen widersprechen sich (${candidate.suggestions_json.length} Vorschläge). Wählen Sie den richtigen Vorschlag, bestätigen Sie die Identität selbst und halten Sie fest, warum dieser Vorschlag stimmt.`, `Les sources se contredisent (${candidate.suggestions_json.length} propositions). Choisissez la bonne proposition, confirmez vous-même l’identité et indiquez pourquoi elle est correcte.`)}</p>}
    {!canAccept && <p>{t("Handmatige identiteitscontrole nodig. Automatisch invullen is niet beschikbaar.", "Manual identity review required. No autofill is available.", "Manuelle Identitätsprüfung erforderlich. Keine automatische Übernahme möglich.", "Vérification manuelle de l’identité requise. Aucun remplissage automatique.")}</p>}
    {candidate.suggestions_json.length > 0 && <label>{t("Voorgesteld antwoord", "Proposed answer", "Vorgeschlagene Antwort", "Réponse proposée")}<Select value={selected} onChange={e => { const index = Number(e.target.value); setSelected(index); setValue(candidate.suggestions_json[index].value); setConfirmed(false); }}>{candidate.suggestions_json.map((s, i) => <option key={i} value={i}>{s.value}</option>)}</Select></label>}
    {suggestion && <><blockquote>{suggestion.quote}</blockquote>{suggestion.match_reason && <p>{t("Basis van de overeenkomst", "Match basis", "Grundlage des Treffers", "Base de la correspondance")}: {suggestion.match_reason}</p>}{source && <SourceLink source={source} />}</>}
    {candidate.status === "pending" ? <form className="workspace-fields" onSubmit={decide}>
      <label>{t("Besluit over de suggestie", "Suggestion decision", "Entscheidung zum Vorschlag", "Décision sur la suggestion")}<Select value={action} onChange={e => { setAction(e.target.value); setConfirmed(false); }}><option value="reject">{t("Afwijzen", "Reject", "Ablehnen", "Rejeter")}</option><option value="accept" disabled={!canAccept}>{t("Overnemen", "Accept", "Übernehmen", "Accepter")}</option><option value="edit" disabled={!canAccept}>{t("Aangepast overnemen", "Edit", "Bearbeitet übernehmen", "Modifier")}</option></Select></label>
      {action === "edit" && <label>{t("Aangepast antwoord", "Edited answer", "Bearbeitete Antwort", "Réponse modifiée")}<input required maxLength={300} value={value} onChange={e => setValue(e.target.value)} />{!suggestion.quote.includes(value) && <span>{t("Het antwoord moet letterlijk in dit citaat staan.", "Answer must be supported verbatim by this citation.", "Die Antwort muss wörtlich durch dieses Zitat belegt sein.", "La réponse doit figurer mot pour mot dans cette citation.")}</span>}</label>}
      {action !== "reject" && conflict && <label>{t("Oplossing van de tegenstrijdigheid", "Conflict resolution", "Auflösung des Widerspruchs", "Résolution du conflit")}<textarea required minLength={RESOLUTION_MIN} maxLength={500} value={resolution} onChange={e => setResolution(e.target.value)}
        placeholder={t("Bijv. geboortedatum en woonplaats komen overeen met het paspoort; de andere bron betreft een naamgenoot.", "E.g. date of birth and city match the passport; the other source is about a namesake.", "Z. B. Geburtsdatum und Wohnort stimmen mit dem Pass überein; die andere Quelle betrifft einen Namensvetter.", "Ex. la date de naissance et la ville correspondent au passeport ; l’autre source concerne un homonyme.")} />
        <small>{resolution.trim().length}/{RESOLUTION_MIN} {t("tekens minimaal", "characters minimum", "Zeichen mindestens", "caractères minimum")}</small></label>}
      {action !== "reject" && <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />{t("Ik heb de identiteit van deze persoon zelf bevestigd en gecontroleerd dat de bron precies dit antwoord ondersteunt.", "I independently confirmed this person's identity and checked the source supports this exact answer.", "Ich habe die Identität dieser Person selbst bestätigt und geprüft, dass die Quelle genau diese Antwort belegt.", "J’ai confirmé moi-même l’identité de cette personne et vérifié que la source étaye exactement cette réponse.")}</label>}
      <label>{t("Reden van het besluit", "Suggestion decision reason", "Begründung der Entscheidung", "Motif de la décision")}<textarea name="reason" required minLength={10} maxLength={500} /></label>
      <button disabled={pending || (action !== "reject" && (!canAccept || !confirmed || !resolved || (action === "edit" && (!value || !suggestion.quote.includes(value)))))}>{t("Besluit vastleggen", "Record suggestion decision", "Entscheidung erfassen", "Enregistrer la décision")}</button>
    </form> : <p>{t("Besluit", "Decision", "Entscheidung", "Décision")}: {statusName(t, candidate.status)}</p>}
    {!!candidate.decisions?.length && <ul>{candidate.decisions.map(d => <li key={d.id}>{d.action} · {when(locale, d.created_at)}{d.decision_json?.conflict_resolution && " · " + d.decision_json.conflict_resolution}</li>)}</ul>}
  </fieldset>;
}

export function KycResearchWorkspace() {
  const [open, setOpen] = useState(false);
  const [, t] = useT();
  return <section className="workspace-panel kyc-research"><h2>{t("Persoonsonderzoek in CRM", "CRM person research", "Personenrecherche im CRM", "Recherche de personnes dans le CRM")}</h2><p>{t("Kies bestaande klanten. De server controleert de geschiktheid voor kopers en verkopers apart.", "Select existing clients. Buyer and Seller eligibility is checked separately by the server.", "Wählen Sie bestehende Kunden. Die Eignung für Käufer und Verkäufer prüft der Server getrennt.", "Sélectionnez des clients existants. Le serveur vérifie séparément l’éligibilité acheteur et vendeur.")}</p><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t("CRM-onderzoek sluiten", "Close CRM research", "CRM-Recherche schließen", "Fermer la recherche CRM") : t("CRM-onderzoek openen", "Open CRM research", "CRM-Recherche öffnen", "Ouvrir la recherche CRM")}</button>{open && <CrmResearch />}</section>;
}

function CrmResearch() {
  const [search, setSearch] = useState(""); const [query, setQuery] = useState<string>(); const [page, setPage] = useState(1);
  const { account } = useSession();
  const [, t] = useT();
  const roleName = (role: string) => role === "buyer" ? t("Koper", "Buyer", "Käufer", "Acheteur") : t("Verkoper", "Seller", "Verkäufer", "Vendeur");
  const context = account.active_context; const params = new URLSearchParams({ search: query ?? "", per_page: "25", page: String(page) });
  if (context.scope_id && ["organization", "location"].includes(context.scope_type)) params.set(context.scope_type + "_id", context.scope_id);
  const users = useApi<{ id: number; name: string }[]>(query !== undefined ? "/users?" + params : null);
  const [records, setRecords] = useState<{ user_id: number; role: string }[]>([]); const [eligibility, setEligibility] = useState<Eligibility[]>();
  const [pending, setPending] = useState(false); const [error, setError] = useState<unknown>(); const [runId, setRunId] = useState<string>(); const [started, setStarted] = useState<RunSummary[]>([]);
  // From the CRM the default purpose is enrichment of the existing client; due diligence stays selectable.
  const [purpose, setPurpose] = useState<Purpose>("crm_enrichment");
  async function check(start: boolean) { setPending(true); setError(undefined); try {
    if (start) { const { data } = await mutation<{ runs: RunSummary[] }>("/kyc/research-runs/bulk", "POST", { records, purpose }); setStarted(data.runs); setEligibility(undefined); }
    else setEligibility((await mutation<{ records: Eligibility[] }>("/kyc/research-runs/eligibility", "POST", { records, purpose })).data.records);
  } catch (e) { setError(e); setEligibility(undefined); } finally { setPending(false); } }
  return <><p>{t("Online overeenkomst ≠ geverifieerde identiteit. Naamgenoten en tegenstrijdigheden vereisen handmatige controle. Er worden geen nieuwe klanten aangemaakt.", "Online match ≠ verified identity. Namesakes and conflicts require manual review. No new clients are created.", "Online-Treffer ≠ verifizierte Identität. Namensvettern und Widersprüche erfordern eine manuelle Prüfung. Es werden keine neuen Kunden angelegt.", "Correspondance en ligne ≠ identité vérifiée. Les homonymes et contradictions exigent un contrôle manuel. Aucun nouveau client n’est créé.")}</p>
    <PurposeSelect value={purpose} onChange={next => { setPurpose(next); setEligibility(undefined); setStarted([]); }} disabled={pending} />
    <FilterPanel><form className="workspace-actions" onSubmit={e => { e.preventDefault(); setQuery(search.trim()); setPage(1); }}><label>{t("Bestaande CRM-klant zoeken", "Find existing CRM client", "Bestehenden CRM-Kunden suchen", "Rechercher un client CRM existant")}<input maxLength={100} value={search} onChange={e => setSearch(e.target.value)} /></label><button>{t("Klanten zoeken", "Search clients", "Kunden suchen", "Rechercher des clients")}</button></form></FilterPanel>
    {query !== undefined && <ApiState error={users.error} retry={users.reload}>{users.result && <><ul>{users.result.data.map(user => <li key={user.id}>{user.name}{["buyer", "seller"].map(role => <label key={role}><input type="checkbox" disabled={pending || (!records.some(r => r.user_id === Number(user.id) && r.role === role) && records.length >= 20)} checked={records.some(r => r.user_id === Number(user.id) && r.role === role)} onChange={e => { setEligibility(undefined); setStarted([]); setRecords(current => e.target.checked ? [...current, { user_id: Number(user.id), role }] : current.filter(r => r.user_id !== Number(user.id) || r.role !== role)); }} />{roleName(role)}</label>)}</li>)}</ul><button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Vorige klanten", "Previous clients", "Vorherige Kunden", "Clients précédents")}</button><button type="button" disabled={page >= (users.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t("Volgende klanten", "Next clients", "Nächste Kunden", "Clients suivants")}</button></>}</ApiState>}
    <p>{records.length}/20 {t("persoon-rolrecords geselecteerd.", "person-role records selected.", "Personen-Rollen-Einträge ausgewählt.", "fiches personne-rôle sélectionnées.")}</p><button type="button" disabled={pending || !records.length} onClick={() => void check(false)}>{t("Geschiktheid controleren", "Check eligibility", "Eignung prüfen", "Vérifier l’éligibilité")}</button>
    {eligibility && <><ul>{eligibility.map((r, i) => <li key={i}>{r.display_name ?? t("Geselecteerde klant", "Selected client", "Ausgewählter Kunde", "Client sélectionné")} · {roleName(r.role)} · {r.eligible ? t("Geschikt", "Eligible", "Geeignet", "Éligible") : readable(r.reason_code ?? "blocked")}</li>)}</ul><p>{t("Alle geselecteerde records moeten geschikt zijn. Kosten volgen het ingestelde dagbudget per persoon (USD) op de server.", "All selected records must be eligible. Costs follow the server's configured USD daily person budget.", "Alle ausgewählten Einträge müssen geeignet sein. Die Kosten folgen dem auf dem Server konfigurierten Tagesbudget pro Person (USD).", "Toutes les fiches sélectionnées doivent être éligibles. Les coûts suivent le budget quotidien par personne (USD) configuré sur le serveur.")}</p><button type="button" disabled={pending || !eligibility.length || eligibility.some(r => !r.eligible)} onClick={() => void check(true)}>{t("Geselecteerd onderzoek starten", "Start selected research", "Ausgewählte Recherche starten", "Lancer la recherche sélectionnée")}</button></>}
    {error !== undefined && <ApiState error={error} />}{started.length > 0 && <p role="status">{started.length} {t("onderzoeken in de wachtrij.", "research runs queued.", "Recherchen in der Warteschlange.", "recherches en file d’attente.")}</p>}
    {started.map(run => <button type="button" key={run.id} onClick={() => setRunId(run.id)}>{t("Onderzoek openen", "Open queued run", "Recherche öffnen", "Ouvrir la recherche")} {run.id}</button>)}
    <RunHistory onSelect={setRunId} />{runId && <ResearchRun key={runId} runId={runId} />}
  </>;
}
