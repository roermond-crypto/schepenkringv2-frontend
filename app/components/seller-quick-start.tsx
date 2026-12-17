"use client";
import { Select } from "./ui-select";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage, type Account } from "../api-client";
import { consentedAttribution } from "../analytics-tracking";
import { readResume, resumeKey, type Resume, type IntakeStatus, type Upload } from "../seller-intake";
import { attemptKey, fileHash, movePhotoDraft, newIntakePhotos, photoDraft, quickDraftKey, type QuickDraft, type Completion } from "../quick-start";
import { IntakePlaceSearch } from "./intake-place-search";
import "../seller-intake.css";
import { translate, type Locale, type Translation } from "../i18n";
import { IntakeFinance } from "./intake-finance";
import { isPhone, normalizePhone, phoneProblem } from "../phone";

/** Languages the seller e-mails and mandate support; French pages default to English correspondence. */
const sellerLanguage = (locale: Locale): QuickDraft["seller"]["preferred_language"] => locale === "fr" ? "en" : locale;
const empty = (locale: Locale): QuickDraft => ({ seller: { full_name: "", email: "", phone: "", preferred_language: sellerLanguage(locale) }, boat: { make_or_description: "" } });
const statusLabels: Record<string, Translation> = {
  KNOWN: { nl: "Aanwezig", en: "Present", de: "Vorhanden", fr: "Présent" },
  SUGGESTED: { nl: "AI-suggestie — controle nodig", en: "AI suggestion — needs checking", de: "KI-Vorschlag — Prüfung nötig", fr: "Suggestion IA — à vérifier" },
  NEEDS_REVIEW: { nl: "Wordt gecontroleerd", en: "Being checked", de: "Wird geprüft", fr: "En cours de vérification" },
  MISSING: { nl: "Ontbreekt", en: "Missing", de: "Fehlt", fr: "Manquant" },
};
const megabyte = 1024 * 1024;

function SelectedPhoto({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => { const next = URL.createObjectURL(file); setUrl(next); return () => URL.revokeObjectURL(next); }, [file]);
  return url ? <img src={url} alt={file.name} style={{ width: 100, height: 75, objectFit: "cover" }} /> : null;
}
export function SellerQuickStart({ initialLocale = "nl", intakeId, embed = false, modern = false }: { initialLocale?: Locale; intakeId?: string; embed?: boolean; modern?: boolean }) {
  const locale = initialLocale;
  const t = (text: Translation) => translate(locale, text);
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
  // Pending photos are queued per intake (or for the one not created yet), never shared between intakes.
  const photoScope = savedId || newIntakePhotos;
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
        const previous = readResume();
        const resume = previous && (!intakeId || previous.id === intakeId) ? previous : null;
        const id = intakeId ?? resume?.id;
        const pendingPhotos = await photoDraft(id ?? newIntakePhotos);
        if (active) setPhotos(pendingPhotos);
        if (id) {
          setSavedId(id); setAccess(resume); setShowChecklist(true); const current = await load(id, resume);
          const unsaved = localStorage.getItem(`${quickDraftKey}:${id}`);
          if (unsaved) { const pending = JSON.parse(unsaved); setDraft(pending); setDirty(true); if (pending.version !== current.version) setError(t({ nl: "Deze aanmelding is elders gewijzigd. Je lokale wijzigingen zijn bewaard. Laad de laatste gegevens voordat je opnieuw wijzigt.", en: "This registration was changed elsewhere. Your local changes have been kept. Load the latest details before you edit again.", de: "Diese Anmeldung wurde an anderer Stelle geändert. Ihre lokalen Änderungen wurden behalten. Laden Sie die neuesten Daten, bevor Sie erneut ändern.", fr: "Cette inscription a été modifiée ailleurs. Vos modifications locales sont conservées. Chargez les dernières données avant de modifier à nouveau." })); }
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
    catch { setNotice(t({ nl: "Automatisch bewaren op dit apparaat is niet beschikbaar. Houd deze pagina open tot je hebt opgeslagen.", en: "Saving automatically on this device is not available. Keep this page open until you have saved.", de: "Automatisches Speichern auf diesem Gerät ist nicht verfügbar. Lassen Sie diese Seite geöffnet, bis Sie gespeichert haben.", fr: "L’enregistrement automatique sur cet appareil n’est pas disponible. Gardez cette page ouverte jusqu’à l’enregistrement." })); }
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
    setNotice(t({ nl: "Je wijzigingen zijn opgeslagen.", en: "Your changes have been saved.", de: "Ihre Änderungen wurden gespeichert.", fr: "Vos modifications ont été enregistrées." }));
    await load(savedId, access, false);
  }
  useEffect(() => {
    if (!savedId || !dirty || busy || draft.version !== status?.version || status?.status !== "uploading" || !draft.seller.full_name.trim() || !isPhone(normalizePhone(draft.seller.phone, "+31")) || !draft.boat.make_or_description.trim()) return;
    const timer = setTimeout(() => { void run(saveChanges); }, 1200);
    return () => clearTimeout(timer);
  }, [draft, dirty, savedId, status?.status]);
  async function choosePhotos(files: File[]) {
    const next = [...photos, ...files];
    if (next.length > 50 || next.some(file => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 20 * megabyte)) { setError(t({ nl: "Kies maximaal 50 JPG-, PNG- of WebP-foto’s van maximaal 20 MB.", en: "Choose up to 50 JPG, PNG or WebP photos of at most 20 MB each.", de: "Wählen Sie bis zu 50 JPG-, PNG- oder WebP-Fotos mit jeweils höchstens 20 MB.", fr: "Choisissez au maximum 50 photos JPG, PNG ou WebP de 20 Mo maximum chacune." })); return; }
    setPhotos(next);
    try { await photoDraft(photoScope, next); setNotice(t({ nl: "Geselecteerde foto's zijn op dit apparaat bewaard, klaar om te uploaden.", en: "The selected photos are kept on this device, ready to upload.", de: "Die ausgewählten Fotos sind auf diesem Gerät gespeichert und bereit zum Hochladen.", fr: "Les photos sélectionnées sont conservées sur cet appareil, prêtes à être envoyées." })); }
    catch { setError(t({ nl: "Foto's konden niet op dit apparaat worden bewaard. Houd deze pagina open en probeer de upload.", en: "The photos could not be kept on this device. Keep this page open and try the upload.", de: "Die Fotos konnten nicht auf diesem Gerät gespeichert werden. Lassen Sie diese Seite geöffnet und versuchen Sie den Upload.", fr: "Les photos n’ont pas pu être conservées sur cet appareil. Gardez cette page ouverte et essayez l’envoi." })); }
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
      append("seller", { ...draft.seller, preferred_language: sellerLanguage(draft.seller.preferred_language), phone: normalizePhone(draft.seller.phone, "+31") }); append("boat", draft.boat);
      append("consent", 1); append("consent_version", "quick-start-v1"); append("attribution", consentedAttribution());
      // The initial endpoint accepts 20 files of 15 MiB each. Leave room for
      // multipart overhead under the 24 MiB production request limit.
      let initialBytes = 0;
      const initialPhotos = photos.filter(photo => {
        if (photo.size > 15 * megabyte || initialBytes + photo.size > 20 * megabyte) return false;
        initialBytes += photo.size;
        return true;
      }).slice(0, 20);
      const hashes = await Promise.all(initialPhotos.map(fileHash));
      initialPhotos.forEach(photo => body.append("photos[]", photo));
      const fingerprint = JSON.stringify({ draft, hashes });
      const { data } = await api<{ intake_id: string; resume_token: string | null; upload_status: string; photos: Completion["uploads"]["photos"]; thank_you: { title: string; body: string } }>("/seller-intakes/quick-start", { method: "POST", body, idempotencyKey: attemptKey("quick-create", fingerprint), headers: embed || process.env.NEXT_PUBLIC_PLATFORM_BRAND === "schepenkring" ? { "X-Brand-Channel": "schepenkring_embed" } : {} });
      setSavedId(data.intake_id); setThanks(true); setNotice(data.thank_you.body);
      if (data.resume_token) {
        const resume = { id: data.intake_id, token: data.resume_token };
        sessionStorage.setItem(resumeKey, JSON.stringify(resume)); setAccess(resume);
        const saved = new Set(initialPhotos.filter((_file, index) => data.photos.some(receipt => receipt.sha256 === hashes[index] && receipt.status === "saved")));
        const remaining = photos.filter(photo => !saved.has(photo));
        // The new intake now owns the photos that still have to be uploaded.
        setPhotos(remaining); await movePhotoDraft(data.intake_id, remaining);
        if (photos.length > initialPhotos.length) {
          setShowChecklist(true);
          setNotice(`${data.thank_you.body} ${t({ nl: "Upload de overige foto's bij je aanmelding.", en: "Upload the remaining photos with your registration.", de: "Laden Sie die übrigen Fotos zu Ihrer Anmeldung hoch.", fr: "Ajoutez les photos restantes à votre inscription." })}`);
        }
        localStorage.removeItem(quickDraftKey);
        await load(data.intake_id, resume);
      } else {
        // No access to the existing intake from here: keep the photos with the draft that was not created.
        setSavedId("");
        setNotice(t({ nl: "Er bestaat al een aanmelding. Open de beveiligde link in je e-mail om je gegevens en foto's te controleren. De geselecteerde foto's blijven op dit apparaat bewaard.", en: "A registration already exists. Open the secure link in your e-mail to check your details and photos. The selected photos stay on this device.", de: "Es gibt bereits eine Anmeldung. Öffnen Sie den sicheren Link in Ihrer E-Mail, um Ihre Angaben und Fotos zu prüfen. Die ausgewählten Fotos bleiben auf diesem Gerät gespeichert.", fr: "Une inscription existe déjà. Ouvrez le lien sécurisé de votre e-mail pour vérifier vos données et vos photos. Les photos sélectionnées restent sur cet appareil." }));
      }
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
      pending.shift(); setPhotos([...pending]); await photoDraft(savedId, pending);
    }
    await load(savedId, access); setNotice(t({ nl: "Foto's opgeslagen. De controle kan nog bezig zijn.", en: "Photos saved. The check may still be running.", de: "Fotos gespeichert. Die Prüfung kann noch laufen.", fr: "Photos enregistrées. La vérification peut être encore en cours." }));
  }
  const editable = !savedId || status?.status === "uploading";
  const sellerField = (key: "full_name" | "email" | "phone", label: string, type = "text") => <label>{label}<input type={type} required value={draft.seller[key]} disabled={!!savedId && key === "email"} maxLength={key === "email" ? 254 : 200} ref={key === "phone" ? input => input?.setCustomValidity(phoneProblem(draft.seller.phone, locale, { nationalPrefix: "+31" })) : undefined} inputMode={key === "phone" ? "tel" : undefined} placeholder={key === "phone" ? "+31 6 12345678" : undefined} onBlur={key === "phone" ? () => { const phone = normalizePhone(draft.seller.phone, "+31"); if (phone !== draft.seller.phone && isPhone(phone)) edit({ ...draft, seller: { ...draft.seller, phone } }); } : undefined} autoComplete={key === "full_name" ? "name" : key === "phone" ? "tel" : "email"} onChange={event => edit({ ...draft, seller: { ...draft.seller, [key]: event.target.value } })} /></label>;
  const optionalBoat: ["model" | "name" | "type", Translation][] = [
    ["model", { nl: "Model (optioneel)", en: "Model (optional)", de: "Modell (optional)", fr: "Modèle (facultatif)" }],
    ["name", { nl: "Bootnaam (optioneel)", en: "Boat name (optional)", de: "Bootsname (optional)", fr: "Nom du bateau (facultatif)" }],
    ["type", { nl: "Boottype (optioneel)", en: "Boat type (optional)", de: "Bootstyp (optional)", fr: "Type de bateau (facultatif)" }],
  ];
  return <main id="inhoud" className={`seller-page quick-start${modern ? " seller-modern" : ""}`} lang={locale}><div className="seller-intro"><p className="seller-eyebrow">{t({ nl: "Verkoop mijn boot", en: "Sell my boat", de: "Mein Boot verkaufen", fr: "Vendre mon bateau" })}</p><h1>{thanks ? t({ nl: "Bedankt! Je boot is aangemeld.", en: "Thank you! Your boat has been registered.", de: "Danke! Ihr Boot wurde angemeldet.", fr: "Merci ! Votre bateau est inscrit." }) : savedId ? t({ nl: "Mijn aanmelding", en: "My registration", de: "Meine Anmeldung", fr: "Mon inscription" }) : t({ nl: "Start in 1 minuut", en: "Start in 1 minute", de: "In 1 Minute starten", fr: "Commencez en 1 minute" })}</h1><p>{thanks ? notice : t({ nl: "Vertel kort over jezelf en je boot. Foto's zijn optioneel. Je aanmelding blijft privé tot de vereiste controles en goedkeuringen zijn afgerond.", en: "Tell us briefly about yourself and your boat. Photos are optional. Your registration stays private until the required checks and approvals are complete.", de: "Erzählen Sie kurz von sich und Ihrem Boot. Fotos sind optional. Ihre Anmeldung bleibt privat, bis die erforderlichen Prüfungen und Freigaben abgeschlossen sind.", fr: "Parlez-nous brièvement de vous et de votre bateau. Les photos sont facultatives. Votre inscription reste privée jusqu’à la fin des vérifications et approbations requises." })}</p></div>
    {loading ? <p role="status">{t({ nl: "Je aanmelding openen…", en: "Opening your registration…", de: "Ihre Anmeldung wird geöffnet…", fr: "Ouverture de votre inscription…" })}</p> : <section className="seller-card" aria-busy={busy}>
      {thanks && !showChecklist && <button onClick={() => setShowChecklist(true)}>{t({ nl: "Bekijk mijn aanmelding", en: "View my registration", de: "Meine Anmeldung ansehen", fr: "Voir mon inscription" })}</button>}
      {error && <p className="seller-error" role="alert">{error}</p>}
      {savedId && error && <Link href={`/m?resource_id=${savedId}&purpose=intake_completion`}>{t({ nl: "Nieuwe beveiligde link aanvragen", en: "Request a new secure link", de: "Neuen sicheren Link anfordern", fr: "Demander un nouveau lien sécurisé" })}</Link>}
      {!thanks && notice && <p role="status">{notice}</p>}
      {savedId && (showChecklist || !thanks) && <>
        {completion && <section aria-label={t({ nl: "Checklist", en: "Checklist", de: "Checkliste", fr: "Liste de contrôle" })}><h2>{t({ nl: "Wat ontbreekt nog?", en: "What is still missing?", de: "Was fehlt noch?", fr: "Que manque-t-il encore ?" })}</h2><p>{t({ nl: `${completion.progress.done} van ${completion.progress.total} vereiste onderdelen aanwezig`, en: `${completion.progress.done} of ${completion.progress.total} required items present`, de: `${completion.progress.done} von ${completion.progress.total} erforderlichen Angaben vorhanden`, fr: `${completion.progress.done} éléments requis sur ${completion.progress.total} présents` })}</p><progress max={100} value={completion.progress.percent} aria-label={t({ nl: "Voortgang aanmelding", en: "Registration progress", de: "Fortschritt der Anmeldung", fr: "Progression de l’inscription" })} />
          {[...new Set(completion.items.map(item => item.group))].map(group => <div key={group}><h3>{group === "photos" ? t({ nl: "Foto's", en: "Photos", de: "Fotos", fr: "Photos" }) : t({ nl: "Gegevens", en: "Details", de: "Angaben", fr: "Données" })}</h3><ul>{completion.items.filter(item => item.group === group && item.status !== "NOT_APPLICABLE").map(item => <li key={item.key}>{item.label}{item.count != null ? ` (${item.count})` : ""} · {statusLabels[item.status] ? t(statusLabels[item.status]) : item.status}</li>)}</ul></div>)}
          <p>{t({ nl: "AI-suggesties zijn geen geverifieerde feiten. Publicatie en ondertekening vereisen verdere goedkeuring.", en: "AI suggestions are not verified facts. Publication and signing require further approval.", de: "KI-Vorschläge sind keine geprüften Tatsachen. Veröffentlichung und Unterzeichnung erfordern weitere Freigaben.", fr: "Les suggestions IA ne sont pas des faits vérifiés. La publication et la signature nécessitent une approbation supplémentaire." })}</p>
          {completion.setup?.mandate && <p>{t({ nl: "Verkoopopdracht", en: "Sales mandate", de: "Verkaufsauftrag", fr: "Mandat de vente" })}: {completion.setup.mandate.status === "ready" ? t({ nl: "concept voorbereid", en: "draft prepared", de: "Entwurf vorbereitet", fr: "projet préparé" }) : t({ nl: "wordt voorbereid / beoordeling nodig", en: "being prepared / needs review", de: "wird vorbereitet / Prüfung nötig", fr: "en préparation / vérification nécessaire" })}. {t({ nl: "Nog niet ter ondertekening.", en: "Not yet ready to sign.", de: "Noch nicht zur Unterschrift.", fr: "Pas encore à signer." })}</p>}
          <IntakeFinance intakeId={savedId} token={access?.token} locale={locale} />
          <details><summary>{t({ nl: "Opgeslagen foto's", en: "Saved photos", de: "Gespeicherte Fotos", fr: "Photos enregistrées" })} ({assets.length})</summary><ul>{assets.map((asset, index) => <li key={asset.id}>{t({ nl: "Foto", en: "Photo", de: "Foto", fr: "Photo" })} {index + 1} · {asset.status}{asset.error_code ? ` · ${asset.error_code}` : ""}{editable && <button className="seller-secondary" disabled={busy || dirty} onClick={() => void run(async () => { const current = await load(savedId, access, false); await api(`/seller-intakes/${savedId}/assets/${asset.id}`, { method: "DELETE", headers: headers(access), version: current.version, idempotencyKey: attemptKey(`quick-remove:${asset.id}`, String(current.version)) }); await load(savedId, access); })}>{t({ nl: "Verwijderen", en: "Remove", de: "Entfernen", fr: "Supprimer" })}</button>}</li>)}</ul></details>
          {completion.uploads.photos.filter(photo => photo.status === "rejected").map(photo => <p className="seller-error" key={photo.sha256}>{photo.name}: {t({ nl: "niet opgeslagen / afgekeurd. Voeg deze foto opnieuw toe.", en: "not saved / rejected. Add this photo again.", de: "nicht gespeichert / abgelehnt. Fügen Sie dieses Foto erneut hinzu.", fr: "non enregistrée / refusée. Ajoutez de nouveau cette photo." })} {photo.error}</p>)}
        </section>}
        <button className="seller-secondary" disabled={busy} onClick={() => void run(async () => { await load(savedId, access, !dirty); })}>{t({ nl: "Status vernieuwen", en: "Refresh status", de: "Status aktualisieren", fr: "Actualiser le statut" })}</button>
        {dirty && error && <button className="seller-secondary" disabled={busy} onClick={() => void run(async () => { await load(savedId, access); setNotice(t({ nl: "De laatste servergegevens zijn geladen. Je eerdere lokale wijzigingen zijn nog op dit apparaat bewaard.", en: "The latest server details have been loaded. Your earlier local changes are still kept on this device.", de: "Die neuesten Serverdaten wurden geladen. Ihre früheren lokalen Änderungen sind weiterhin auf diesem Gerät gespeichert.", fr: "Les dernières données du serveur ont été chargées. Vos modifications locales précédentes restent sur cet appareil." })); })}>{t({ nl: "Laatste servergegevens laden", en: "Load the latest server details", de: "Neueste Serverdaten laden", fr: "Charger les dernières données du serveur" })}</button>}
        {status && status.status !== "uploading" && <Link href={`/${locale}/verkopen/beoordelen/${savedId}`}>{t({ nl: "Bootpresentatie beoordelen", en: "Review the boat presentation", de: "Bootspräsentation prüfen", fr: "Vérifier la présentation du bateau" })}</Link>}
      </>}
      {editable && (!thanks || showChecklist) && <form onSubmit={savedId ? event => { event.preventDefault(); void run(saveChanges); } : submit}>
        <fieldset disabled={busy}><legend>{savedId ? t({ nl: "Gegevens aanvullen", en: "Complete your details", de: "Angaben ergänzen", fr: "Compléter vos données" }) : t({ nl: "Jij en je boot", en: "You and your boat", de: "Sie und Ihr Boot", fr: "Vous et votre bateau" })}</legend><div className="seller-fields">{sellerField("full_name", t({ nl: "Volledige naam", en: "Full name", de: "Vollständiger Name", fr: "Nom complet" }))}{sellerField("email", t({ nl: "E-mailadres", en: "E-mail address", de: "E-Mail-Adresse", fr: "Adresse e-mail" }), "email")}{sellerField("phone", t({ nl: "Telefoonnummer", en: "Phone number", de: "Telefonnummer", fr: "Numéro de téléphone" }), "tel")}
          {!modern && <label>{t({ nl: "Voorkeurstaal voor e-mail", en: "Preferred language for e-mail", de: "Bevorzugte Sprache für E-Mails", fr: "Langue préférée pour les e-mails" })}<Select value={sellerLanguage(draft.seller.preferred_language)} onChange={event => edit({ ...draft, seller: { ...draft.seller, preferred_language: event.target.value as Locale } })}><option value="nl">Nederlands</option><option value="en">English</option><option value="de">Deutsch</option></Select></label>}
          <label>{t({ nl: "Merk of omschrijving van je boot", en: "Make or description of your boat", de: "Marke oder Beschreibung Ihres Boots", fr: "Marque ou description de votre bateau" })}<input required maxLength={200} value={draft.boat.make_or_description} onChange={event => edit({ ...draft, boat: { ...draft.boat, make_or_description: event.target.value } })} /></label>
        </div><details open={!!savedId}><summary>{t({ nl: "Meer bootgegevens, adres en ligplaats (optioneel)", en: "More boat details, address and mooring (optional)", de: "Weitere Bootsdaten, Adresse und Liegeplatz (optional)", fr: "Plus de données, adresse et emplacement (facultatif)" })}</summary><div className="seller-fields">
          {optionalBoat.map(([key, label]) => <label key={key}>{t(label)}<input maxLength={key === "type" ? 40 : 120} value={draft.boat[key] ?? ""} onChange={event => edit({ ...draft, boat: { ...draft.boat, [key]: event.target.value } })} /></label>)}
          <label>{t({ nl: "Bouwjaar (optioneel)", en: "Year built (optional)", de: "Baujahr (optional)", fr: "Année de construction (facultatif)" })}<input type="number" min={1850} max={new Date().getFullYear() + 1} value={draft.boat.year ?? ""} onChange={event => edit({ ...draft, boat: { ...draft.boat, year: event.target.value ? Number(event.target.value) : null } })} /></label>
          <label>{t({ nl: "Vraagprijs in EUR (optioneel)", en: "Asking price in EUR (optional)", de: "Preisvorstellung in EUR (optional)", fr: "Prix demandé en EUR (facultatif)" })}<input type="number" min={0} max={1000000000} step="0.01" value={draft.boat.asking_price_minor == null ? "" : draft.boat.asking_price_minor / 100} onChange={event => edit({ ...draft, boat: { ...draft.boat, asking_price_minor: event.target.value ? Math.round(Number(event.target.value) * 100) : null } })} /></label>
        </div><IntakePlaceSearch kind="address" embed={embed} locale={locale} value={draft.seller.address} onChange={address => edit({ ...draft, seller: { ...draft.seller, address } })} /><IntakePlaceSearch kind="marina" embed={embed} locale={locale} value={draft.boat.mooring} onChange={mooring => edit({ ...draft, boat: { ...draft.boat, mooring } })} />
        <label>{t({ nl: "Opmerkingen (optioneel)", en: "Comments (optional)", de: "Anmerkungen (optional)", fr: "Remarques (facultatif)" })}<textarea maxLength={4000} value={draft.boat.notes ?? ""} onChange={event => edit({ ...draft, boat: { ...draft.boat, notes: event.target.value } })} /></label>
        </details>
        {!savedId && <label className="seller-checkbox"><input type="checkbox" required />{t({ nl: "Ik geef toestemming om mijn aanmelding te verwerken en hierover contact met mij op te nemen.", en: "I consent to my registration being processed and to being contacted about it.", de: "Ich willige ein, dass meine Anmeldung verarbeitet und ich dazu kontaktiert werde.", fr: "J’accepte que mon inscription soit traitée et que l’on me contacte à ce sujet." })}</label>}
        <label>{t({ nl: "Foto's toevoegen (optioneel)", en: "Add photos (optional)", de: "Fotos hinzufügen (optional)", fr: "Ajouter des photos (facultatif)" })}<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={event => { void choosePhotos(Array.from(event.target.files ?? [])); event.target.value = ""; }} /></label>
        {photos.length > 0 && <ul>{photos.map((file, index) => <li key={index}><SelectedPhoto file={file} />{file.name}<button type="button" className="seller-secondary" onClick={() => { const next = photos.filter((_, i) => i !== index); setPhotos(next); void photoDraft(photoScope, next).catch(() => setError(t({ nl: "De fotokeuze kon niet worden bewaard.", en: "The photo selection could not be saved.", de: "Die Fotoauswahl konnte nicht gespeichert werden.", fr: "La sélection de photos n’a pas pu être enregistrée." }))); }}>{t({ nl: "Uit selectie verwijderen", en: "Remove from selection", de: "Aus der Auswahl entfernen", fr: "Retirer de la sélection" })}</button></li>)}</ul>}
        <button disabled={busy || (!!savedId && !dirty)}>{savedId ? t({ nl: "Wijzigingen opslaan", en: "Save changes", de: "Änderungen speichern", fr: "Enregistrer les modifications" }) : t({ nl: "Meld mijn boot aan", en: "Register my boat", de: "Mein Boot anmelden", fr: "Inscrire mon bateau" })}</button>
        {savedId && photos.length > 0 && <button type="button" disabled={busy} onClick={() => void run(upload)}>{t({ nl: "Geselecteerde foto's opslaan", en: "Save selected photos", de: "Ausgewählte Fotos speichern", fr: "Enregistrer les photos sélectionnées" })}</button>}
        </fieldset>
      </form>}
      {savedId && <p><Link href={`/verkopen/aanmelding/${savedId}?lang=${locale}`}>{t({ nl: "Later verdergaan", en: "Continue later", de: "Später fortfahren", fr: "Continuer plus tard" })}</Link> · {t({ nl: "Gebruik op een ander apparaat de beveiligde link uit je e-mail.", en: "On another device, use the secure link from your e-mail.", de: "Verwenden Sie auf einem anderen Gerät den sicheren Link aus Ihrer E-Mail.", fr: "Sur un autre appareil, utilisez le lien sécurisé de votre e-mail." })}</p>}
      {savedId && showChecklist && editable && <div><button disabled={busy || dirty || photos.length > 0 || !assets.some(asset => asset.kind === "image" && asset.status === "ready") || assets.some(asset => asset.status !== "ready")} onClick={() => void run(async () => {
        const current = await load(savedId, access, false);
        await api(`/seller-intakes/${savedId}/submit`, { method: "POST", body: {}, headers: headers(access), version: current.version, idempotencyKey: attemptKey(`quick-submit:${savedId}`, String(current.version)) });
        await load(savedId, access); setNotice(t({ nl: "Je bootpresentatie wordt voorbereid.", en: "Your boat presentation is being prepared.", de: "Ihre Bootspräsentation wird vorbereitet.", fr: "La présentation de votre bateau est en préparation." }));
      })}>{t({ nl: "Laat mijn bootpresentatie voorbereiden", en: "Prepare my boat presentation", de: "Meine Bootspräsentation vorbereiten lassen", fr: "Faire préparer la présentation de mon bateau" })}</button><p>{t({ nl: "Dit kan zodra je wijzigingen zijn opgeslagen en minimaal één foto en alle toegevoegde bestanden zijn gecontroleerd. Je eerste aanmelding is al bewaard.", en: "This is possible once your changes are saved and at least one photo and all added files have been checked. Your first registration has already been saved.", de: "Das ist möglich, sobald Ihre Änderungen gespeichert und mindestens ein Foto sowie alle hinzugefügten Dateien geprüft sind. Ihre erste Anmeldung ist bereits gespeichert.", fr: "C’est possible dès que vos modifications sont enregistrées et qu’au moins une photo et tous les fichiers ajoutés ont été vérifiés. Votre première inscription est déjà enregistrée." })}</p></div>}
    </section>}
  </main>;
}
