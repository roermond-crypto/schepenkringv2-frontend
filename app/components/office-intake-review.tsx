"use client";

import { Select } from "./ui-select";
import { useState, type FormEvent } from "react";
import { ApiError, mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { DataValue, datetime, Feedback, Metrics, tr, useOfficeAction, type Locale } from "./ai-office";

type ChangeRequest = { topic: "copy" | "field" | "photos" | "other"; field_id: string | null; field_key: string | null; reason: string; requested_at: string };
type Intake = { version: number; status: string; seller_change_requests?: ChangeRequest[] | null };
type Candidate = {
  id: string; yacht_id: string; match_type: string; score: number; decision: "pending" | "confirmed" | "rejected"; reviewed_at?: string | null;
  evidence: {
    reasons?: string[]; make?: string; model?: string; build_year?: number | null; record_updated_at?: string;
    returning_vessel?: { last_status: string; last_activity_at: string; years_since: number; new_episode_required: boolean } | null;
    episodes?: { listing_id: string; status: string; published_at: string | null; recorded_at: string }[];
    asking_price_observations?: { listing_id: string; amount_minor: number; currency: string; recorded_at: string }[];
  };
};
/** Search inputs the identity search accepts, prefilled from the seller's draft when a matching field exists. */
const searchKeys = ["hin", "registration_no", "make", "model", "build_year", "name", "loa_cm", "beam_cm", "draft_cm", "engine_type", "engine_year", "engine_hours"] as const;
const numericKeys = new Set(["build_year", "loa_cm", "beam_cm", "draft_cm", "engine_year", "engine_hours"]);
type Asset = { id: string; media_asset_id: string; kind: string };
type Field = { id: string; key: string; label_i18n: Record<string, string> };
type Schema = { fields: Field[] };
type Suggestion = {
  id: string; field_id: string; row_key: string | null; value: unknown; confidence: number | null;
  evidence: { id: string; type: string; observed_at?: string }[];
  blockers: string[]; review_status: string; reviews: { decision: string; corrected_value: unknown }[];
};

export function OfficeIntakeReview({ id, locale, onReviewed }: { id: string; locale: Locale; onReviewed: () => void }) {
  const t = tr(locale);
  const path = "/ai-intake-sessions/" + encodeURIComponent(id);
  const candidates = useApi<Candidate[]>(path + "/identity-candidates");
  const [selected, setSelected] = useState("");
  const intake = useApi<Intake>(path);
  const suggestions = useApi<Suggestion[]>(path + "/suggestions");
  const assets = useApi<Asset[]>(path + "/photos");
  const schema = useApi<Schema>(path + "/schema");
  const list = suggestions.result?.data;
  const field = new Map((schema.result?.data.fields ?? []).map(entry => [entry.id, entry.label_i18n[locale] ?? entry.key]));
  const name = (row: Suggestion) => (field.get(row.field_id) ?? row.field_id) + (row.row_key ? " · " + row.row_key : "");
  const reload = () => { intake.reload(); suggestions.reload(); assets.reload(); candidates.reload(); };
  const row = list?.find(item => item.id === selected);
  const requests = intake.result?.data.seller_change_requests ?? [];
  const topic = (request: ChangeRequest) => request.topic === "field" ? (request.field_id && field.get(request.field_id)) || request.field_key || t("Field", "Veld", "Feld", "Champ")
    : request.topic === "copy" ? t("Advert text", "Advertentietekst", "Anzeigentext", "Texte de l’annonce")
    : request.topic === "photos" ? t("Photos", "Foto's", "Fotos", "Photos") : t("Other", "Overig", "Sonstiges", "Autre");
  return <section className="office-detail">
    {requests.length > 0 && <section><h4>{t("Seller change requests", "Wijzigingsverzoeken van de verkoper", "Änderungswünsche des Verkäufers", "Demandes de modification du vendeur")}</h4>
      <ul>{requests.map((request, index) => <li key={index}><strong>{topic(request)}</strong> · {datetime(request.requested_at, locale)}<p>{request.reason}</p></li>)}</ul></section>}
    {intake.result && candidates.result && list && <IdentityCandidates path={path} intake={intake.result.data} rows={candidates.result.data}
      prefill={Object.fromEntries(list.flatMap(item => { const key = schema.result?.data.fields.find(entry => entry.id === item.field_id)?.key; return key && (searchKeys as readonly string[]).includes(key) && item.value != null && typeof item.value !== "object" ? [[key, String(item.value)]] : []; }))}
      locale={locale} reload={reload} />}
    {!!candidates.error && <ApiState error={candidates.error} retry={candidates.reload} />}
    <h4>{t("Seller draft evidence", "Bronnen voor verkopersconcept", "Belege zum Verkäuferentwurf", "Éléments du brouillon vendeur")}</h4>
    <ApiState error={intake.error ?? suggestions.error ?? assets.error} retry={reload}>
      {intake.result && list && assets.result && (list.length ? <>
        <label>{t("Field to review", "Te beoordelen veld", "Zu prüfendes Feld", "Champ à vérifier")}<Select value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">{t("Choose a field", "Kies een veld", "Feld wählen", "Choisir un champ")}</option>
          {list.map(item => <option key={item.id} value={item.id}>{name(item)} · {item.review_status}</option>)}
        </Select></label>
        {row && <IntakeField key={row.id + ":" + intake.result.data.version} path={path} row={row} assets={assets.result.data}
          intake={intake.result.data} locale={locale} reload={reload} onReviewed={onReviewed} />}
      </> : <p>{t("There are no field suggestions.", "Er zijn geen veldvoorstellen.", "Es gibt keine Feldvorschläge.", "Il n’y a aucune suggestion de champ.")}</p>)}
    </ApiState>
  </section>;
}

function IntakeField({ path, row, intake, assets, locale, reload, onReviewed }: {
  path: string; row: Suggestion; intake: Intake; assets: Asset[]; locale: Locale; reload: () => void; onReviewed: () => void;
}) {
  const t = tr(locale);
  const [decision, setDecision] = useState("accept");
  const action = useOfficeAction();
  const old = row.reviews.at(-1);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.perform(() => {
      let value: unknown;
      if (decision === "edit") {
        try { value = typeof row.value === "string" ? data.get("value") : JSON.parse(String(data.get("value"))); }
        catch { throw new ApiError(422, "INVALID_EVIDENCE", t("Enter a valid typed value.", "Voer een geldige getypeerde waarde in.", "Geben Sie einen gültigen Wert ein.", "Saisissez une valeur valide.")); }
      }
      return mutation(path + "/reviews/batch", "POST", { decisions: [{ suggestion_id: row.id, decision, reason: data.get("reason"), value }] }, intake.version);
    }, onReviewed);
  };
  return <>
    <div className="office-columns">
      <section><h4>{t("Original evidence", "Origineel bronmateriaal", "Originalbelege", "Éléments d’origine")}</h4>
        {row.evidence.length ? <ul>{row.evidence.map((ref, index) => {
          const asset = assets.find(item => item.id === ref.id || item.media_asset_id === ref.id);
          const source = asset ? "/api/v1" + path + "/photos/" + encodeURIComponent(asset.id) + "/download" : null;
          return <li key={index}>{ref.type}: {ref.id}{ref.observed_at && <> · {/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(ref.observed_at) ? ref.observed_at : datetime(ref.observed_at, locale)}</>}
            {source && <p><a href={source}>{t("Download original", "Origineel downloaden", "Original herunterladen", "Télécharger l’original")}</a></p>}
          </li>;
        })}</ul> : <p>{t("No evidence supplied.", "Geen bronmateriaal opgegeven.", "Keine Belege angegeben.", "Aucun élément fourni.")}</p>}
      </section>
      <section><h4>{t("Proposed value", "Voorgestelde waarde", "Vorgeschlagener Wert", "Valeur proposée")}</h4>
        <Metrics entries={[[t("Suggested", "Voorgesteld", "Vorgeschlagen", "Suggéré"), <DataValue value={row.value} />],
          [t("Previous review", "Vorige beoordeling", "Vorherige Prüfung", "Vérification précédente"), old ? <DataValue value={old.decision === "edit" ? old.corrected_value : old.decision === "accept" ? row.value : null} /> : "—"],
          [t("AI confidence", "AI-zekerheid", "KI-Sicherheit", "Confiance IA"), row.confidence == null ? "—" : new Intl.NumberFormat(locale, { style: "percent" }).format(row.confidence)],
          [t("Intake version", "Intakeversie", "Version der Aufnahme", "Version de l’inscription"), intake.version]]} />
        {row.blockers.length > 0 && <p>{t("Review blockers", "Beoordelingsblokkades", "Prüfungshindernisse", "Blocages de vérification")}: {row.blockers.join(", ")}</p>}
      </section>
    </div>
    {row.review_status === "pending" && intake.status === "review_ready" && <form className="office-fields" onSubmit={submit}>
      <label>{t("Decision", "Beslissing", "Entscheidung", "Décision")}<Select value={decision} onChange={event => setDecision(event.target.value)}>
        <option value="accept">{t("Accept value", "Waarde accepteren", "Wert übernehmen", "Accepter la valeur")}</option>
        <option value="edit">{t("Correct value", "Waarde corrigeren", "Wert korrigieren", "Corriger la valeur")}</option>
        <option value="reject">{t("Reject value", "Waarde afwijzen", "Wert ablehnen", "Rejeter la valeur")}</option>
      </Select></label>
      {decision === "edit" && <label>{typeof row.value === "string" ? t("Corrected value", "Gecorrigeerde waarde", "Korrigierter Wert", "Valeur corrigée") : t("Corrected value (JSON)", "Gecorrigeerde waarde (JSON)", "Korrigierter Wert (JSON)", "Valeur corrigée (JSON)")}
        <textarea name="value" required rows={2} defaultValue={typeof row.value === "string" ? row.value : JSON.stringify(row.value)} /></label>}
      <label>{t("Reason", "Reden", "Begründung", "Motif")}<textarea name="reason" required rows={2} maxLength={500} /></label>
      <button disabled={action.busy}>{t("Save field decision", "Veldbeslissing opslaan", "Feldentscheidung speichern", "Enregistrer la décision")}</button>
    </form>}
    <Feedback fault={action.fault} locale={locale} reload={reload} />
  </>;
}

const reasonLabels: Record<string, [string, string, string, string]> = {
  verified_identifier_match: ["Same verified hull number (HIN)", "Zelfde geverifieerd rompnummer (HIN)", "Gleiche verifizierte Rumpfnummer (HIN)", "Même numéro de coque vérifié (HIN)"],
  same_registration_number_confirm_documents: ["Same registration number: confirm with documents", "Zelfde registratienummer: controleer met documenten", "Gleiche Registriernummer: mit Dokumenten bestätigen", "Même numéro d’immatriculation : à confirmer par documents"],
  same_make: ["Same make", "Zelfde merk", "Gleiche Marke", "Même marque"],
  same_model_not_identity: ["Same model (not proof of identity)", "Zelfde model (geen bewijs van identiteit)", "Gleiches Modell (kein Identitätsnachweis)", "Même modèle (pas une preuve d’identité)"],
  similar_model_not_identity: ["Similar model (not proof of identity)", "Vergelijkbaar model (geen bewijs van identiteit)", "Ähnliches Modell (kein Identitätsnachweis)", "Modèle similaire (pas une preuve d’identité)"],
  near_build_year: ["Build year within 2 years", "Bouwjaar binnen 2 jaar", "Baujahr innerhalb von 2 Jahren", "Année de construction à 2 ans près"],
  same_reported_name_not_identity: ["Same boat name (not proof of identity)", "Zelfde bootnaam (geen bewijs van identiteit)", "Gleicher Bootsname (kein Identitätsnachweis)", "Même nom de bateau (pas une preuve d’identité)"],
  similar_length: ["Similar length", "Vergelijkbare lengte", "Ähnliche Länge", "Longueur similaire"],
  similar_beam: ["Similar beam", "Vergelijkbare breedte", "Ähnliche Breite", "Largeur similaire"],
  similar_draft: ["Similar draft", "Vergelijkbare diepgang", "Ähnlicher Tiefgang", "Tirant d’eau similaire"],
  same_previous_location: ["Same previous location", "Zelfde vorige locatie", "Gleicher früherer Standort", "Même emplacement précédent"],
  similar_photo_not_identity: ["Similar photos from an earlier intake (not proof of identity)", "Vergelijkbare foto's uit een eerdere aanmelding (geen bewijs van identiteit)", "Ähnliche Fotos aus einer früheren Aufnahme (kein Identitätsnachweis)", "Photos similaires d’une inscription antérieure (pas une preuve d’identité)"],
  similar_listing_photo_not_identity: ["Similar photos from an earlier advert (not proof of identity)", "Vergelijkbare foto's uit een eerdere advertentie (geen bewijs van identiteit)", "Ähnliche Fotos aus einer früheren Anzeige (kein Identitätsnachweis)", "Photos similaires d’une annonce antérieure (pas une preuve d’identité)"],
  same_engine_type_not_identity: ["Same engine type (not proof of identity)", "Zelfde motortype (geen bewijs van identiteit)", "Gleicher Motortyp (kein Identitätsnachweis)", "Même type de moteur (pas une preuve d’identité)"],
  near_engine_year: ["Engine year within 1 year", "Motorjaar binnen 1 jaar", "Motorjahr innerhalb von 1 Jahr", "Année du moteur à 1 an près"],
  previously_listed_returning_candidate: ["Previously listed: possible returning boat", "Eerder aangeboden: mogelijk terugkerende boot", "Früher inseriert: mögliches zurückkehrendes Boot", "Déjà proposé : bateau peut-être de retour"],
};

/** Broker controls for the returning-boat check: correct the search input, refresh matches, inspect evidence and decide. */
function IdentityCandidates({ path, intake, rows, prefill, locale, reload }: {
  path: string; intake: Intake; rows: Candidate[]; prefill: Record<string, string>; locale: Locale; reload: () => void;
}) {
  const t = tr(locale);
  const action = useOfficeAction();
  const [results, setResults] = useState<Candidate[] | null>(null);
  const open = intake.status === "review_ready";
  const confirmed = rows.some(row => row.decision === "confirmed");
  const shown = results ? [...results, ...rows.filter(row => row.decision !== "pending" && !results.some(item => item.id === row.id))] : rows;
  const labels: Record<(typeof searchKeys)[number], string> = {
    hin: t("Hull number (HIN)", "Rompnummer (HIN)", "Rumpfnummer (HIN)", "Numéro de coque (HIN)"),
    registration_no: t("Registration number", "Registratienummer", "Registriernummer", "Numéro d’immatriculation"),
    make: t("Make", "Merk", "Marke", "Marque"), model: t("Model", "Model", "Modell", "Modèle"),
    build_year: t("Build year", "Bouwjaar", "Baujahr", "Année de construction"), name: t("Boat name", "Bootnaam", "Bootsname", "Nom du bateau"),
    loa_cm: t("Length (cm)", "Lengte (cm)", "Länge (cm)", "Longueur (cm)"), beam_cm: t("Beam (cm)", "Breedte (cm)", "Breite (cm)", "Largeur (cm)"),
    draft_cm: t("Draft (cm)", "Diepgang (cm)", "Tiefgang (cm)", "Tirant d’eau (cm)"), engine_type: t("Engine type", "Motortype", "Motortyp", "Type de moteur"),
    engine_year: t("Engine year", "Motorjaar", "Motorjahr", "Année du moteur"), engine_hours: t("Engine hours", "Motoruren", "Motorstunden", "Heures moteur"),
  };
  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = Object.fromEntries(searchKeys.flatMap(key => {
      const value = String(data.get(key) ?? "").trim();
      return value === "" ? [] : [[key, numericKeys.has(key) ? Number(value) : value]];
    }));
    void action.perform(async () => {
      if (!body.hin && !body.make && !body.registration_no) throw new ApiError(422, "VALIDATION_FAILED", t("Enter a hull number, registration number or make.", "Vul een rompnummer, registratienummer of merk in.", "Geben Sie eine Rumpfnummer, Registriernummer oder Marke ein.", "Saisissez un numéro de coque, un numéro d’immatriculation ou une marque."));
      const { data: found } = await mutation<Candidate[]>(path + "/identity-candidates", "POST", body, intake.version);
      setResults(found);
    }, reload);
  };
  const resolve = (candidate: Candidate, decision: "confirmed" | "rejected") => void action.perform(async () => {
    await mutation(path + "/identity-candidates/resolve", "POST", { candidate_id: candidate.id, decision }, intake.version);
    setResults(null);
  }, reload);
  const status = (row: Candidate) => row.decision === "confirmed" ? t("Confirmed as this boat", "Bevestigd als deze boot", "Als dieses Boot bestätigt", "Confirmé comme ce bateau")
    : row.decision === "rejected" ? t("Rejected", "Afgewezen", "Abgelehnt", "Rejeté") : t("Awaiting decision", "Wacht op beslissing", "Wartet auf Entscheidung", "En attente de décision");
  const money = (minor: number, currency: string) => new Intl.NumberFormat(locale, { style: "currency", currency }).format(minor / 100);
  return <section>
    <h4>{t("Returning boat check", "Controle terugkerende boot", "Prüfung auf zurückkehrendes Boot", "Contrôle de bateau déjà connu")}</h4>
    <p>{t("Matches are suggestions from earlier records. Only confirm a boat after checking documents or the hull number.", "Overeenkomsten zijn voorstellen uit eerdere gegevens. Bevestig een boot pas na controle van documenten of het rompnummer.", "Treffer sind Vorschläge aus früheren Datensätzen. Bestätigen Sie ein Boot erst nach Prüfung der Dokumente oder der Rumpfnummer.", "Les correspondances sont des suggestions issues d’anciens dossiers. Ne confirmez un bateau qu’après vérification des documents ou du numéro de coque.")}</p>
    {open && !confirmed ? <form className="office-fields" onSubmit={search}>
      {searchKeys.map(key => <label key={key}>{labels[key]}<input name={key} type={numericKeys.has(key) ? "number" : "text"} min={numericKeys.has(key) ? 0 : undefined} maxLength={numericKeys.has(key) ? undefined : 150} defaultValue={prefill[key] ?? ""} /></label>)}
      <button disabled={action.busy}>{t("Search matches again", "Opnieuw zoeken naar overeenkomsten", "Erneut nach Treffern suchen", "Relancer la recherche")}</button>
    </form> : <p>{confirmed ? t("This intake is linked to a confirmed boat.", "Deze aanmelding is gekoppeld aan een bevestigde boot.", "Diese Aufnahme ist mit einem bestätigten Boot verknüpft.", "Cette inscription est liée à un bateau confirmé.")
      : t("Matches can only be searched and decided while the intake is in broker review.", "Overeenkomsten kunnen alleen worden gezocht en beoordeeld tijdens de makelaarsbeoordeling.", "Treffer können nur während der Maklerprüfung gesucht und entschieden werden.", "Les correspondances ne peuvent être recherchées et tranchées que pendant la vérification par le courtier.")}</p>}
    {shown.length === 0 ? <p>{results ? t("No earlier boat matches these details.", "Geen eerdere boot komt overeen met deze gegevens.", "Kein früheres Boot passt zu diesen Angaben.", "Aucun bateau antérieur ne correspond à ces données.")
      : t("No match has been searched yet.", "Er is nog niet naar overeenkomsten gezocht.", "Es wurde noch nicht nach Treffern gesucht.", "Aucune recherche de correspondance n’a encore été faite.")}</p>
      : <ul>{shown.map(row => <li key={row.id}>
        <Metrics entries={[[t("Boat", "Boot", "Boot", "Bateau"), [row.evidence.make, row.evidence.model, row.evidence.build_year].filter(Boolean).join(" ") || row.yacht_id],
          [t("Match score", "Overeenkomstscore", "Trefferwert", "Score de correspondance"), new Intl.NumberFormat(locale, { style: "percent" }).format(row.score)],
          [t("Status", "Status", "Status", "Statut"), status(row)],
          [t("Record last updated", "Gegevens laatst bijgewerkt", "Datensatz zuletzt aktualisiert", "Dossier mis à jour le"), datetime(row.evidence.record_updated_at, locale)]]} />
        {row.evidence.reasons && row.evidence.reasons.length > 0 && <ul>{row.evidence.reasons.map(reason => <li key={reason}>{reasonLabels[reason] ? t(...reasonLabels[reason]) : reason.replaceAll("_", " ")}</li>)}</ul>}
        {row.evidence.returning_vessel && <p>{t("Earlier advert ended", "Eerdere advertentie beëindigd", "Frühere Anzeige beendet", "Annonce précédente terminée")}: {row.evidence.returning_vessel.last_status} · {datetime(row.evidence.returning_vessel.last_activity_at, locale)} ({row.evidence.returning_vessel.years_since} {t("years ago", "jaar geleden", "Jahre her", "ans")}). {t("A new advert episode is required.", "Een nieuwe advertentieperiode is nodig.", "Eine neue Anzeigenperiode ist erforderlich.", "Une nouvelle période d’annonce est nécessaire.")}</p>}
        {(row.evidence.episodes?.length ?? 0) > 0 && <details><summary>{t("Earlier adverts", "Eerdere advertenties", "Frühere Anzeigen", "Annonces précédentes")} ({row.evidence.episodes!.length})</summary>
          <ul>{row.evidence.episodes!.map(episode => <li key={episode.listing_id}>{episode.status} · {datetime(episode.published_at ?? episode.recorded_at, locale)}</li>)}</ul></details>}
        {(row.evidence.asking_price_observations?.length ?? 0) > 0 && <p>{t("Earlier asking prices", "Eerdere vraagprijzen", "Frühere Preisvorstellungen", "Prix demandés précédents")}: {row.evidence.asking_price_observations!.map(price => `${money(price.amount_minor, price.currency)} (${datetime(price.recorded_at, locale)})`).join(", ")}</p>}
        {open && row.decision === "pending" && !confirmed && <p>
          <button type="button" disabled={action.busy} onClick={() => resolve(row, "confirmed")}>{t("Confirm: this is the same boat", "Bevestigen: dit is dezelfde boot", "Bestätigen: Das ist dasselbe Boot", "Confirmer : c’est le même bateau")}</button>{" "}
          <button type="button" className="secondary" disabled={action.busy} onClick={() => resolve(row, "rejected")}>{t("Reject: different boat", "Afwijzen: andere boot", "Ablehnen: anderes Boot", "Rejeter : autre bateau")}</button></p>}
      </li>)}</ul>}
    <Feedback fault={action.fault} locale={locale} reload={reload} />
  </section>;
}
