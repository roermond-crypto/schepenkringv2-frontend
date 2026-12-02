"use client";

import { Select } from "./ui-select";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, ApiError, errorMessage, mutation } from "../api-client";
import { groups } from "../seller-intake";
import "../seller-intake.css";

type Field = { id: string; key: string; type: string; label_i18n: Record<string, string>; repeatable?: boolean; conditional?: boolean };
type Photo = { id: string; kind: string; group: string; confidence: number | null; tags: string[] };
type Snapshot = { core: { name?: string; make?: string; model?: string }; copy: { nl?: string; en?: string }; values: Record<string, unknown>; gallery: Photo[]; field_manifest: { fields: Field[] }; canonical_reapproval?: boolean; canonical_presentation?: unknown };
type Review = { id: string; version: number; status: string; snapshot_hash: string | null; snapshot: Snapshot | null; workflow_instance_id: string | null; approval_submission_id: string | null };
type Suggestion = { id: string; field_id: string; row_key?: string; value: unknown; confidence: number | null; blockers: string[]; review_status: string };
type Submission = { id: string; version: number; status: string };

function Value({ value }: { value: unknown }): ReactNode {
  if (value === null || value === undefined || value === "") return <span className="seller-uncertain">Nog onbekend</span>;
  if (typeof value === "boolean") return value ? "Ja" : "Nee";
  if (typeof value !== "object") return String(value);
  if (Array.isArray(value)) return <ul>{value.map((item, index) => <li key={index}><Value value={item} /></li>)}</ul>;
  return <dl>{Object.entries(value).filter(([key]) => key !== "row_key").map(([key, item]) => <div key={key}><dt>{key === "rows" ? "Motoren / onderdelen" : key === "value" ? "Waarde" : key.replaceAll("_", " ")}</dt><dd><Value value={item} /></dd></div>)}</dl>;
}

function PrivatePhoto({ path, photo }: { path: string; photo: Photo }) {
  const [failed, setFailed] = useState(false);
  return failed ? <div className="seller-photo-placeholder"><p>Foto kan niet worden geladen.</p><button className="seller-secondary" onClick={() => setFailed(false)}>Foto opnieuw laden</button></div>
    : <img src={`/api/v1${path}/photos/${encodeURIComponent(photo.id)}/download`} loading="lazy" decoding="async" referrerPolicy="no-referrer" alt={groups[photo.group] ?? "Bootfoto"} onError={() => setFailed(true)} />;
}

export function SellerReview({ id, workflow }: { id: string; workflow?: string }) {
  const path = "/ai-intake-sessions/" + encodeURIComponent(id);
  const [review, setReview] = useState<Review>();
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const expectedWorkflow = useRef(workflow);
  const keys = useRef(new Map<string, string>());

  async function load(signal?: AbortSignal) {
    const [{ data }, { data: fields }] = await Promise.all([api<Review>(path, { signal }), api<Suggestion[]>(path + "/suggestions", { signal })]);
    if (expectedWorkflow.current && data.workflow_instance_id !== expectedWorkflow.current) throw new ApiError(409, "INTAKE_REVIEW_SUPERSEDED", "Deze beoordelingslink is vervangen. Open de nieuwste link uit je bericht.");
    setReview(data); setSuggestions(fields); setConfirmed(false); setChanges({});
  }
  useEffect(() => {
    expectedWorkflow.current = workflow;
    const controller = new AbortController();
    void load(controller.signal).catch(failure => { if (!controller.signal.aborted) setError(failure); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, workflow]);

  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(undefined); setMessage("");
    try { await work(); }
    catch (failure) { setError(failure); setConfirmed(false); }
    finally { lock.current = false; setBusy(false); }
  }
  async function change(action: string, body: unknown, current: Review) {
    const operation = action + ":" + current.version + ":" + JSON.stringify(body);
    if (!keys.current.has(operation)) keys.current.set(operation, crypto.randomUUID());
    return (await api<Review>(path + "/" + action, { method: "POST", body, version: current.version, idempotencyKey: keys.current.get(operation) })).data;
  }

  const snapshot = review?.snapshot;
  const fields = snapshot?.field_manifest.fields ?? [];
  const photos = snapshot?.gallery ?? [];
  const editable = review?.status === "broker_ready" && !snapshot?.canonical_reapproval;
  const dirty = Object.keys(changes).length > 0;
  const unavailable = loading || !!error || busy || !!snapshot?.canonical_reapproval;
  const label = (field: Field) => field.label_i18n.nl ?? field.label_i18n.en ?? field.key;
  const uncertain = fields.filter(field => !field.conditional && !field.repeatable && snapshot?.values[field.id] == null);
  const needsLogin = error instanceof ApiError && error.status === 401;

  return <main id="inhoud" className="seller-page">
    <div className="seller-intro"><p className="seller-eyebrow">Privé bootpresentatie</p><h1>Bekijk je bootpresentatie</h1><p>Controleer de tekst, gegevens en foto's. Jij bepaalt of deze presentatie klopt.</p></div>
    {loading && <p role="status">Je beveiligde concept openen…</p>}
    {error != null && <div className="seller-card seller-error" role="alert"><p>{errorMessage(error)}</p>{needsLogin ? <><p>Log in met het verkopersaccount waarvoor deze link is bedoeld.</p><a href={"/nl/auth?return=intake&next=" + encodeURIComponent(workflow ? `/dashboard/intakes/${id}/review/${workflow}` : `/nl/verkopen/beoordelen/${id}`)}>Inloggen</a></> : <button disabled={busy} onClick={() => void run(async () => { await load(); })}>Nieuwste versie laden</button>}</div>}
    {review && snapshot && <>
      <div className="seller-review-banner"><span>Concept · versie {review.version}</span><span>Alleen zichtbaar voor bevoegde betrokkenen</span></div>
      <section className="seller-card"><h2>{[snapshot.core.make, snapshot.core.model].filter(Boolean).join(" ")}</h2><h3>{snapshot.core.name}</h3><p className="seller-copy">{snapshot.copy.nl ?? snapshot.copy.en}</p>
        {snapshot.copy.nl && snapshot.copy.en && <details><summary>Engelse presentatietekst bekijken</summary><p className="seller-copy" lang="en">{snapshot.copy.en}</p></details>}
        <h3>Gegevens in deze presentatie</h3><dl className="seller-specs">{fields.filter(field => Object.hasOwn(snapshot.values, field.id)).map(field => {
          const source = suggestions.find(item => item.field_id === field.id);
          return <div key={field.id}><dt>{label(field)}</dt><dd><Value value={snapshot.values[field.id]} />{source?.confidence != null && <p className="seller-confidence">AI-bronzekerheid {Math.round(source.confidence * 100)}% · menselijk beoordeeld</p>}</dd></div>;
        })}</dl>
        {snapshot.canonical_reapproval && <p role="alert">Deze link betreft een gewijzigde bestaande advertentie. De volledige advertentiepreview is hier niet beschikbaar. Neem contact op met je makelaar om deze versie te controleren; goedkeuren is hier uitgeschakeld.</p>}
      </section>
      <section className="seller-card"><h2>Fotogalerij</h2><p>Dit zijn de foto's in je concept. Staat een foto in de verkeerde groep? Pas de groep aan en sla je wijzigingen op voordat je akkoord geeft.</p>
        {!photos.length && <p>Er zijn geen foto's opgenomen in deze presentatie.</p>}
        {Object.entries(groups).filter(([group]) => photos.some(photo => photo.group === group)).map(([group, title]) => <section key={group} className="seller-photo-section"><h3>{title}</h3><div className="seller-gallery">{photos.filter(photo => photo.group === group).map((photo, index) => <figure key={photo.id}><PrivatePhoto path={path} photo={photo} /><figcaption>
          <span>Foto {index + 1}{photo.confidence != null && <> · AI-zekerheid {Math.round(photo.confidence * 100)}%</>}</span>
          {editable && <label>Fotogroep<Select disabled={unavailable} value={changes[photo.id] ?? photo.group} onChange={event => {
            const value = event.target.value; setConfirmed(false); setChanges(previous => { const next = { ...previous }; if (value === photo.group) delete next[photo.id]; else next[photo.id] = value; return next; });
          }}>{Object.entries(groups).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</Select></label>}
        </figcaption></figure>)}</div></section>)}
        {dirty && <button disabled={unavailable} onClick={() => void run(async () => {
          const current = await change("photos/seller-corrections", { snapshot_hash: review.snapshot_hash, photos: Object.entries(changes).map(([asset_id, group]) => ({ asset_id, group, ...(group === "document" ? { tags: ["document"] } : {}) })) }, review);
          setReview(current); setChanges({}); setConfirmed(false);
          expectedWorkflow.current = current.workflow_instance_id ?? undefined;
          // Corrections intentionally create a new review workflow. Keep the secure link current.
          if (current.workflow_instance_id && workflow) window.history.replaceState(null, "", window.location.pathname.replace(/\/review\/[^/]+$/, "/review/" + current.workflow_instance_id));
          setMessage("Fotogroepen opgeslagen. Controleer de bijgewerkte presentatie voordat je akkoord geeft.");
        })}>Fotogroepen opslaan</button>}
      </section>
      <section className="seller-card"><h2>Wat vraagt nog aandacht?</h2><p>Onbekende gegevens worden niet als feiten gepresenteerd. AI-zekerheid is geen bevestiging van de actuele staat van je boot.</p>
        {uncertain.length ? <ul>{uncertain.map(field => <li key={field.id}>{label(field)}: nog onbekend</li>)}</ul> : <p>Er zijn geen onbekende enkelvoudige velden in dit concept.</p>}
        {suggestions.filter(item => item.blockers.length > 0 || (item.confidence != null && item.confidence < .7)).map(item => <p key={item.id}>{fields.find(field => field.id === item.field_id) ? label(fields.find(field => field.id === item.field_id)!) : "Veldvoorstel"}: {item.confidence == null ? "menselijke controle nodig" : `AI-zekerheid ${Math.round(item.confidence * 100)}%`}. {item.blockers.length > 0 && "Dit voorstel vraagt aanvullende controle."}</p>)}
      </section>
      {editable && <section className="seller-card"><h2>Een gegeven laten aanpassen</h2><p>Selecteer het gegeven en beschrijf wat er moet veranderen. Je verzoek gaat terug naar de beoordelaar.</p><form onSubmit={event => { event.preventDefault(); void run(async () => {
        const current = await change("request-changes", { snapshot_hash: review.snapshot_hash, decisions: [{ suggestion_id: selected, decision: "reject", reason }] }, review);
        setReview(current); setConfirmed(false); setMessage("Je wijzigingsverzoek is opgeslagen. De presentatie wordt opnieuw beoordeeld.");
      }); }}><label>Gegeven<Select value={selected} required disabled={unavailable || dirty} onChange={event => setSelected(event.target.value)}><option value="">Kies een gegeven</option>{suggestions.map(item => <option key={item.id} value={item.id}>{fields.find(field => field.id === item.field_id) ? label(fields.find(field => field.id === item.field_id)!) : "Veldvoorstel"}{item.row_key ? " · onderdeel " + item.row_key : ""}</option>)}</Select></label><label>Wat moet er veranderen?<textarea required maxLength={4000} value={reason} onChange={event => setReason(event.target.value)} rows={3} disabled={unavailable || dirty} /></label><button className="seller-secondary" disabled={unavailable || dirty || !selected}>Wijziging aanvragen</button></form></section>}
      <section className="seller-card seller-consent"><h2>{review.status === "seller_approved" || review.status === "committed" ? "Je goedkeuring is opgeslagen" : "Klaar om akkoord te geven?"}</h2>
        <p>Goedkeuring geldt voor deze exacte presentatie. Publicatie volgt pas als ook alle vereiste stappen en controles zijn afgerond.</p>
        {review.status === "broker_ready" && <><label className="seller-checkbox"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={unavailable || dirty} />Ik heb deze presentatie gecontroleerd en keur deze goed.</label><button disabled={unavailable || dirty || !confirmed} onClick={() => void run(async () => {
          let current = review;
          if (!current.approval_submission_id) { current = await change("approval-form", {}, current); setReview(current); }
          if (!current.approval_submission_id) throw new Error("Approval form unavailable");
          const root = "/form-submissions/" + encodeURIComponent(current.approval_submission_id);
          let submission = (await api<Submission>(root + "?locale=nl")).data;
          if (submission.status === "draft") {
            submission = (await mutation<Submission>(root, "PATCH", { answers: [{ field_key: "snapshot_hash", value: current.snapshot_hash }, { field_key: "approve_presentation", value: true }], locale: "nl" }, submission.version)).data;
            await mutation(root + "/submit", "POST", { locale: "nl" }, submission.version);
          } else if (submission.status !== "submitted") throw new ApiError(409, "CONSENT_UNAVAILABLE", "De goedkeuring kan niet worden verstuurd. Laad de nieuwste versie.");
          current = await change("seller-approval", { snapshot_hash: current.snapshot_hash }, current);
          setReview(current); setConfirmed(false); setMessage("Je goedkeuring is opgeslagen.");
        })}>Ik keur deze presentatie goed</button>{dirty && <p>Sla eerst je gewijzigde fotogroepen op.</p>}</>}
        {review.status === "review_ready" && <p>De beoordelaar verwerkt je wijzigingen. Je ontvangt een nieuwe link wanneer het concept klaarstaat.</p>}
      </section>
    </>}
    {!loading && review && !snapshot && <section className="seller-card"><h2>Je presentatie is nog niet klaar voor goedkeuring</h2><p>Je ontvangt een link zodra je concept klaarstaat.</p></section>}
    {message && <div className="seller-notice" role="status">{message}</div>}
  </main>;
}
