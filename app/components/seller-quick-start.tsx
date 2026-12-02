"use client";
import { Select } from "./ui-select";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage, type Account } from "../api-client";
import { consentedAttribution } from "../analytics-tracking";
import { readResume, resumeKey, type Resume, type IntakeStatus, type Upload } from "../seller-intake";
import { attemptKey, fileHash, photoDraft, quickDraftKey, type QuickDraft, type Completion } from "../quick-start";
import { IntakePlaceSearch } from "./intake-place-search";
import "../seller-intake.css";
import type { Locale } from "../i18n";
import { isPhone, normalizePhone, phoneProblem } from "../phone";

const empty = (locale: Locale): QuickDraft => ({ seller: { full_name: "", email: "", phone: "", preferred_language: locale }, boat: { make_or_description: "" } });
function SelectedPhoto({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => { const next = URL.createObjectURL(file); setUrl(next); return () => URL.revokeObjectURL(next); }, [file]);
  return url ? <img src={url} alt={file.name} style={{ width: 100, height: 75, objectFit: "cover" }} /> : null;
}
export function SellerQuickStart({ initialLocale = "nl", intakeId, embed = false, modern = false }: { initialLocale?: Locale; intakeId?: string; embed?: boolean; modern?: boolean }) {
  const [draft, setDraft] = useState<QuickDraft>(empty(initialLocale));
  const [access, setAccess] = useState<Resume | null>(null);
  const [savedId, setSavedId] = useState(intakeId ?? "");
  const [completion, setCompletion] = useState<Completion>();
  const [assets, setAssets] = useState<Upload[]>([]);
  const [status, setStatus] = useState<IntakeStatus>();
  const [photos, setPhotos] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [thanks, setThanks] = useState(false);
  const [showChecklist, setShowChecklist] = useState(!!intakeId);
  const lock = useRef(false);
  const revision = useRef(0);
  const [dirty, setDirty] = useState(false);
  const headers = (resume: Resume | null): Record<string, string> => resume?.token ? { "X-Intake-Token": resume.token } : {};
  async function load(id: string, resume: Resume | null, replaceDraft = true) {
    const options = { headers: headers(resume) };
    const [{ data }, { data: current }, { data: files }] = await Promise.all([
      api<Completion>(`/seller-intakes/${id}/completion`, options), api<IntakeStatus>(`/seller-intakes/${id}/status`, options), api<Upload[]>(`/seller-intakes/${id}/assets`, options),
    ]);
    setCompletion(data); setStatus(current); setAssets(files);
    if (replaceDraft && data.draft) { setDraft(data.draft); setDirty(false); }
    return current;
  }
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const local = localStorage.getItem(quickDraftKey);
        if (local && !intakeId) setDraft(JSON.parse(local));
        const pendingPhotos = await photoDraft();
        if (active) setPhotos(pendingPhotos);
        const previous = readResume();
        const resume = previous && (!intakeId || previous.id === intakeId) ? previous : null;
        const id = intakeId ?? resume?.id;
        if (id) {
          setSavedId(id); setAccess(resume); setShowChecklist(true); const current = await load(id, resume);
          const unsaved = localStorage.getItem(`${quickDraftKey}:${id}`);
          if (unsaved) { const pending = JSON.parse(unsaved); setDraft(pending); setDirty(true); if (pending.version !== current.version) setError("Deze aanmelding is elders gewijzigd. Je lokale wijzigingen zijn bewaard. Laad de laatste gegevens voordat je opnieuw wijzigt."); }
        }
        else if (!local) {
          try { const { data } = await api<Account>("/me"); if (active) setDraft(value => ({ ...value, seller: { ...value.seller, full_name: data.display_name, email: data.email } })); } catch { /* Guests keep the short form. */ }
        }
      } catch (failure) { if (active) setError(errorMessage(failure)); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [intakeId]);
  function edit(next: QuickDraft) {
    setDraft(next); setDirty(true); revision.current++;
    try { localStorage.setItem(savedId ? `${quickDraftKey}:${savedId}` : quickDraftKey, JSON.stringify(next)); }
    catch { setNotice("Automatisch bewaren op dit apparaat is niet beschikbaar. Houd deze pagina open tot je hebt opgeslagen."); }
  }
  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try { await work(); } catch (failure) { setError(failure instanceof Error && !("status" in failure) ? failure.message : errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }
  async function saveChanges() {
    if (!savedId || !draft.version) return;
    const currentRevision = revision.current;
    const { email: _email, ...rest } = draft.seller;
    const seller = { ...rest, phone: normalizePhone(rest.phone, "+31") };
    const body = { seller, boat: draft.boat };
    const { data } = await api<QuickDraft>(`/seller-intakes/${savedId}/draft`, { method: "PATCH", body, headers: headers(access), version: draft.version, idempotencyKey: attemptKey(`quick-edit:${savedId}`, JSON.stringify({ body, version: draft.version })) });
    setDraft(value => revision.current === currentRevision ? { ...data, seller: { ...data.seller, email: draft.seller.email } } : { ...value, version: data.version });
    if (revision.current === currentRevision) { setDirty(false); localStorage.removeItem(`${quickDraftKey}:${savedId}`); }
    setNotice("Je wijzigingen zijn opgeslagen.");
    await load(savedId, access, false);
  }
  useEffect(() => {
    if (!savedId || !dirty || busy || draft.version !== status?.version || status?.status !== "uploading" || !draft.seller.full_name.trim() || !isPhone(normalizePhone(draft.seller.phone, "+31")) || !draft.boat.make_or_description.trim()) return;
    const timer = setTimeout(() => { void run(saveChanges); }, 1200);
    return () => clearTimeout(timer);
  }, [draft, dirty, savedId, status?.status]);
  async function choosePhotos(files: File[]) {
    const next = [...photos, ...files];
    if (next.length > 50 || next.some(file => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 20 * 1024 * 1024)) { setError("Kies maximaal 50 JPG-, PNG- of WebP-foto’s van maximaal 20 MB."); return; }
    setPhotos(next);
    try { await photoDraft(next); setNotice("Geselecteerde foto's zijn op dit apparaat bewaard, klaar om te uploaden."); }
    catch { setError("Foto's konden niet op dit apparaat worden bewaard. Houd deze pagina open en probeer de upload."); }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const body = new FormData();
      function append(prefix: string, value: unknown) {
        if (value === undefined || value === null || value === "") return;
        if (typeof value === "object") Object.entries(value).forEach(([key, item]) => append(`${prefix}[${key}]`, item));
        else body.append(prefix, String(value));
      }
      append("seller", { ...draft.seller, phone: normalizePhone(draft.seller.phone, "+31") }); append("boat", draft.boat);
      append("consent", 1); append("consent_version", "quick-start-v1"); append("attribution", consentedAttribution());
      const hashes = await Promise.all(photos.map(fileHash));
      photos.forEach(photo => body.append("photos[]", photo));
      const fingerprint = JSON.stringify({ draft, hashes });
      const { data } = await api<{ intake_id: string; resume_token: string | null; upload_status: string; photos: Completion["uploads"]["photos"]; thank_you: { title: string; body: string } }>("/seller-intakes/quick-start", { method: "POST", body, idempotencyKey: attemptKey("quick-create", fingerprint), headers: embed || process.env.NEXT_PUBLIC_PLATFORM_BRAND === "schepenkring" ? { "X-Brand-Channel": "schepenkring_embed" } : {} });
      setSavedId(data.intake_id); setThanks(true); setNotice(data.thank_you.body);
      if (data.resume_token) {
        const resume = { id: data.intake_id, token: data.resume_token };
        sessionStorage.setItem(resumeKey, JSON.stringify(resume)); setAccess(resume);
        const remaining = photos.filter((_file, index) => !data.photos.some(receipt => receipt.sha256 === hashes[index] && receipt.status === "saved"));
        setPhotos(remaining); await photoDraft(remaining);
        localStorage.removeItem(quickDraftKey);
        await load(data.intake_id, resume);
      } else setNotice("Er bestaat al een aanmelding. Open de beveiligde link in je e-mail om je gegevens en foto's te controleren. De geselecteerde foto's blijven op dit apparaat bewaard.");
    });
  }
  async function upload() {
    if (!savedId) return;
    if (dirty) await saveChanges();
    let current = await load(savedId, access, false);
    const pending = [...photos];
    for (const file of photos) {
      const body = new FormData(); body.set("file", file);
      const hash = await fileHash(file);
      const { data } = await api<Upload>(`/seller-intakes/${savedId}/assets`, { method: "POST", body, headers: headers(access), version: current.version, idempotencyKey: attemptKey(`quick-upload:${savedId}:${hash}`, String(current.version)) });
      current = { ...current, version: data.session_version };
      pending.shift(); setPhotos([...pending]); await photoDraft(pending);
    }
    await load(savedId, access); setNotice("Foto's opgeslagen. De controle kan nog bezig zijn.");
  }
  const editable = !savedId || status?.status === "uploading";
  const sellerField = (key: "full_name" | "email" | "phone", label: string, type = "text") => <label>{label}<input type={type} required value={draft.seller[key]} disabled={!!savedId && key === "email"} maxLength={key === "email" ? 254 : 200} ref={key === "phone" ? input => input?.setCustomValidity(phoneProblem(draft.seller.phone, "nl", { nationalPrefix: "+31" })) : undefined} inputMode={key === "phone" ? "tel" : undefined} placeholder={key === "phone" ? "+31 6 12345678" : undefined} onBlur={key === "phone" ? () => { const phone = normalizePhone(draft.seller.phone, "+31"); if (phone !== draft.seller.phone && isPhone(phone)) edit({ ...draft, seller: { ...draft.seller, phone } }); } : undefined} autoComplete={key === "full_name" ? "name" : key === "phone" ? "tel" : "email"} onChange={event => edit({ ...draft, seller: { ...draft.seller, [key]: event.target.value } })} /></label>;
  return <main id="inhoud" className={`seller-page quick-start${modern ? " seller-modern" : ""}`}><div className="seller-intro"><p className="seller-eyebrow">Verkoop mijn boot</p><h1>{thanks ? "Bedankt! Je boot is aangemeld." : savedId ? "Mijn aanmelding" : "Start in 1 minuut"}</h1><p>{thanks ? notice : "Vertel kort over jezelf en je boot. Foto's zijn optioneel. Je aanmelding blijft privé tot de vereiste controles en goedkeuringen zijn afgerond."}</p></div>
    {loading ? <p role="status">Je aanmelding openen…</p> : <section className="seller-card" aria-busy={busy}>
      {thanks && !showChecklist && <button onClick={() => setShowChecklist(true)}>Bekijk mijn aanmelding</button>}
      {error && <p className="seller-error" role="alert">{error}</p>}
      {savedId && error && <Link href={`/m?resource_id=${savedId}&purpose=intake_completion`}>Nieuwe beveiligde link aanvragen</Link>}
      {!thanks && notice && <p role="status">{notice}</p>}
      {savedId && (showChecklist || !thanks) && <>
        {completion && <section aria-label="Checklist"><h2>Wat ontbreekt nog?</h2><p>{completion.progress.done} van {completion.progress.total} vereiste onderdelen aanwezig</p><progress max={100} value={completion.progress.percent} aria-label="Voortgang aanmelding" />
          {[...new Set(completion.items.map(item => item.group))].map(group => <div key={group}><h3>{group === "photos" ? "Foto's" : "Gegevens"}</h3><ul>{completion.items.filter(item => item.group === group && item.status !== "NOT_APPLICABLE").map(item => <li key={item.key}>{item.label}{item.count != null ? ` (${item.count})` : ""} · {({ KNOWN: "Aanwezig", SUGGESTED: "AI-suggestie — controle nodig", NEEDS_REVIEW: "Wordt gecontroleerd", MISSING: "Ontbreekt" } as Record<string, string>)[item.status] ?? item.status}</li>)}</ul></div>)}
          <p>AI-suggesties zijn geen geverifieerde feiten. Publicatie en ondertekening vereisen verdere goedkeuring.</p>
          {completion.setup?.mandate && <p>Verkoopopdracht: {completion.setup.mandate.status === "ready" ? "concept voorbereid" : "wordt voorbereid / beoordeling nodig"}. Nog niet ter ondertekening.</p>}
          <details><summary>Opgeslagen foto's ({assets.length})</summary><ul>{assets.map((asset, index) => <li key={asset.id}>Foto {index + 1} · {asset.status}{asset.error_code ? ` · ${asset.error_code}` : ""}{editable && <button className="seller-secondary" disabled={busy || dirty} onClick={() => void run(async () => { const current = await load(savedId, access, false); await api(`/seller-intakes/${savedId}/assets/${asset.id}`, { method: "DELETE", headers: headers(access), version: current.version, idempotencyKey: attemptKey(`quick-remove:${asset.id}`, String(current.version)) }); await load(savedId, access); })}>Verwijderen</button>}</li>)}</ul></details>
          {completion.uploads.photos.filter(photo => photo.status === "rejected").map(photo => <p className="seller-error" key={photo.sha256}>{photo.name}: niet opgeslagen / afgekeurd. Voeg deze foto opnieuw toe. {photo.error}</p>)}
        </section>}
        <button className="seller-secondary" disabled={busy} onClick={() => void run(async () => { await load(savedId, access, !dirty); })}>Status vernieuwen</button>
        {dirty && error && <button className="seller-secondary" disabled={busy} onClick={() => void run(async () => { await load(savedId, access); setNotice("De laatste servergegevens zijn geladen. Je eerdere lokale wijzigingen zijn nog op dit apparaat bewaard."); })}>Laatste servergegevens laden</button>}
        {status && status.status !== "uploading" && <Link href={`/nl/verkopen/beoordelen/${savedId}`}>Bootpresentatie beoordelen</Link>}
      </>}
      {editable && (!thanks || showChecklist) && <form onSubmit={savedId ? event => { event.preventDefault(); void run(saveChanges); } : submit}>
        <fieldset disabled={busy}><legend>{savedId ? "Gegevens aanvullen" : "Jij en je boot"}</legend><div className="seller-fields">{sellerField("full_name", "Volledige naam")}{sellerField("email", "E-mailadres", "email")}{sellerField("phone", "Telefoonnummer", "tel")}
          {!modern && <label>Voorkeurstaal<Select value={draft.seller.preferred_language} onChange={event => edit({ ...draft, seller: { ...draft.seller, preferred_language: event.target.value as Locale } })}><option value="nl">Nederlands</option><option value="en">English</option><option value="de">Deutsch</option></Select></label>}
          <label>Merk of omschrijving van je boot<input required maxLength={200} value={draft.boat.make_or_description} onChange={event => edit({ ...draft, boat: { ...draft.boat, make_or_description: event.target.value } })} /></label>
        </div><details open={!!savedId}><summary>Meer bootgegevens, adres en ligplaats (optioneel)</summary><div className="seller-fields">
          {([ ["model", "Model (optioneel)"], ["name", "Bootnaam (optioneel)"], ["type", "Boottype (optioneel)"] ] as const).map(([key, label]) => <label key={key}>{label}<input maxLength={key === "type" ? 40 : 120} value={draft.boat[key] ?? ""} onChange={event => edit({ ...draft, boat: { ...draft.boat, [key]: event.target.value } })} /></label>)}
          <label>Bouwjaar (optioneel)<input type="number" min={1850} max={new Date().getFullYear() + 1} value={draft.boat.year ?? ""} onChange={event => edit({ ...draft, boat: { ...draft.boat, year: event.target.value ? Number(event.target.value) : null } })} /></label>
          <label>Vraagprijs in EUR (optioneel)<input type="number" min={0} max={1000000000} step="0.01" value={draft.boat.asking_price_minor == null ? "" : draft.boat.asking_price_minor / 100} onChange={event => edit({ ...draft, boat: { ...draft.boat, asking_price_minor: event.target.value ? Math.round(Number(event.target.value) * 100) : null } })} /></label>
        </div><IntakePlaceSearch kind="address" embed={embed} value={draft.seller.address} onChange={address => edit({ ...draft, seller: { ...draft.seller, address } })} /><IntakePlaceSearch kind="marina" embed={embed} value={draft.boat.mooring} onChange={mooring => edit({ ...draft, boat: { ...draft.boat, mooring } })} />
        <label>Opmerkingen (optioneel)<textarea maxLength={4000} value={draft.boat.notes ?? ""} onChange={event => edit({ ...draft, boat: { ...draft.boat, notes: event.target.value } })} /></label>
        </details>
        {!savedId && <label className="seller-checkbox"><input type="checkbox" required />Ik geef toestemming om mijn aanmelding te verwerken en hierover contact met mij op te nemen.</label>}
        <label>Foto's toevoegen (optioneel)<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={event => { void choosePhotos(Array.from(event.target.files ?? [])); event.target.value = ""; }} /></label>
        {photos.length > 0 && <ul>{photos.map((file, index) => <li key={index}><SelectedPhoto file={file} />{file.name}<button type="button" className="seller-secondary" onClick={() => { const next = photos.filter((_, i) => i !== index); setPhotos(next); void photoDraft(next).catch(() => setError("De fotokeuze kon niet worden bewaard.")); }}>Uit selectie verwijderen</button></li>)}</ul>}
        <button disabled={busy || (!!savedId && !dirty)}>{savedId ? "Wijzigingen opslaan" : "Meld mijn boot aan"}</button>
        {savedId && photos.length > 0 && <button type="button" disabled={busy} onClick={() => void run(upload)}>Geselecteerde foto's opslaan</button>}
        </fieldset>
      </form>}
      {savedId && <p><Link href={`/verkopen/aanmelding/${savedId}`}>Later verdergaan</Link> · Gebruik op een ander apparaat de beveiligde link uit je e-mail.</p>}
      {savedId && showChecklist && editable && <div><button disabled={busy || dirty || photos.length > 0 || !assets.some(asset => asset.kind === "image" && asset.status === "ready") || assets.some(asset => asset.status !== "ready")} onClick={() => void run(async () => {
        const current = await load(savedId, access, false);
        await api(`/seller-intakes/${savedId}/submit`, { method: "POST", body: {}, headers: headers(access), version: current.version, idempotencyKey: attemptKey(`quick-submit:${savedId}`, String(current.version)) });
        await load(savedId, access); setNotice("Je bootpresentatie wordt voorbereid.");
      })}>Laat mijn bootpresentatie voorbereiden</button><p>Dit kan zodra je wijzigingen zijn opgeslagen en minimaal één foto en alle toegevoegde bestanden zijn gecontroleerd. Je eerste aanmelding is al bewaard.</p></div>}
    </section>}
  </main>;
}
