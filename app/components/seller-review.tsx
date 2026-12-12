"use client";

import { Select } from "./ui-select";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, ApiError, errorMessage, mutation } from "../api-client";
import { mediaPath } from "../cms";
import { intlLocale, isUiLocale, localeNames, locales, translate, type Locale, type Translation } from "../i18n";
import "../seller-intake.css";

type Field = { id: string; key: string; type: string; label_i18n: Record<string, string>; repeatable?: boolean; conditional?: boolean };
type Photo = { id: string; kind: string; group: string; confidence: number | null; tags: string[] };
type I18n = Record<string, string>;
type CanonicalSpec = { field_key: string; repeat_instance_key: string | null; label_i18n: I18n; value: unknown; unknown: boolean; unit: string | null; value_label_i18n: I18n | I18n[] | null };
type CanonicalMedia = { media_asset_id: string; usage: string; alt_i18n: I18n; caption_i18n: I18n; preview_url?: string | null };
type Canonical = { snapshot: {
  listing: { slug: string; locale: string; title: string; description: string | null; asking_price_minor: number | null; currency: string | null; location: string | null };
  yacht: { make: string | null; model: string | null; name: string | null; vessel_type: string | null; build_year: number | null; loa_cm: number | null; beam_cm: number | null; draft_cm: number | null; hull_material: string | null };
  specifications: { section_key: string; label_i18n: I18n; fields: CanonicalSpec[] }[];
  public_documents: { media_asset_id: string; document_type: string }[];
  media: CanonicalMedia[];
} };
type Snapshot = { core: { name?: string; make?: string; model?: string }; copy: { nl?: string; en?: string }; values: Record<string, unknown>; gallery: Photo[]; field_manifest: { fields: Field[] }; canonical_reapproval?: boolean; canonical_presentation?: Canonical };
type ChangeRequest = { topic: "copy" | "field" | "photos" | "other"; field_id: string | null; reason: string; requested_at?: string };
type Review = { id: string; version: number; status: string; snapshot_hash: string | null; snapshot: Snapshot | null; workflow_instance_id: string | null; approval_submission_id: string | null; seller_change_requests?: ChangeRequest[] };
type Suggestion = { id: string; field_id: string; row_key?: string; value: unknown; confidence: number | null; blockers: string[]; review_status: string };
type Submission = { id: string; version: number; status: string };

const photoGroups: Record<string, Translation> = {
  exterior: { nl: "Exterieur", en: "Exterior", de: "Außen", fr: "Extérieur" },
  interior: { nl: "Interieur", en: "Interior", de: "Innenraum", fr: "Intérieur" },
  engine: { nl: "Motor", en: "Engine", de: "Motor", fr: "Moteur" },
  helm: { nl: "Stuurstand", en: "Helm", de: "Steuerstand", fr: "Poste de pilotage" },
  galley: { nl: "Kombuis", en: "Galley", de: "Pantry", fr: "Cuisine" },
  cabin: { nl: "Hutten", en: "Cabins", de: "Kabinen", fr: "Cabines" },
  equipment: { nl: "Uitrusting", en: "Equipment", de: "Ausrüstung", fr: "Équipement" },
  document: { nl: "Documenten", en: "Documents", de: "Dokumente", fr: "Documents" },
  unknown: { nl: "Nog indelen", en: "Not yet grouped", de: "Noch einzuordnen", fr: "À classer" },
};
const topics: Record<Exclude<ChangeRequest["topic"], "field">, Translation> = {
  copy: { nl: "Presentatietekst", en: "Presentation text", de: "Präsentationstext", fr: "Texte de présentation" },
  photos: { nl: "Foto's", en: "Photos", de: "Fotos", fr: "Photos" },
  other: { nl: "Iets anders", en: "Something else", de: "Etwas anderes", fr: "Autre chose" },
};

/** The page language: the URL locale when there is one, otherwise the document/browser language (dashboard links carry none). */
function initialLocale(locale?: Locale): Locale {
  if (locale) return locale;
  if (typeof document !== "undefined") {
    const lang = document.documentElement.lang.slice(0, 2);
    if (isUiLocale(lang)) return lang;
    const browser = navigator.language.slice(0, 2);
    if (isUiLocale(browser)) return browser;
  }
  return "nl";
}

const local = (values: I18n | null | undefined, locale: Locale) => values?.[locale] ?? values?.en ?? values?.nl ?? Object.values(values ?? {})[0];

function Value({ value, locale }: { value: unknown; locale: Locale }): ReactNode {
  const t = (text: Translation) => translate(locale, text);
  if (value === null || value === undefined || value === "") return <span className="seller-uncertain">{t({ nl: "Nog onbekend", en: "Not yet known", de: "Noch unbekannt", fr: "Encore inconnu" })}</span>;
  if (typeof value === "boolean") return value ? t({ nl: "Ja", en: "Yes", de: "Ja", fr: "Oui" }) : t({ nl: "Nee", en: "No", de: "Nein", fr: "Non" });
  if (typeof value !== "object") return String(value);
  if (Array.isArray(value)) return <ul>{value.map((item, index) => <li key={index}><Value value={item} locale={locale} /></li>)}</ul>;
  return <dl>{Object.entries(value).filter(([key]) => key !== "row_key").map(([key, item]) => <div key={key}><dt>{key === "rows" ? t({ nl: "Motoren / onderdelen", en: "Engines / parts", de: "Motoren / Teile", fr: "Moteurs / éléments" }) : key === "value" ? t({ nl: "Waarde", en: "Value", de: "Wert", fr: "Valeur" }) : key.replaceAll("_", " ")}</dt><dd><Value value={item} locale={locale} /></dd></div>)}</dl>;
}

function PrivatePhoto({ path, photo, locale }: { path: string; photo: Photo; locale: Locale }) {
  const [failed, setFailed] = useState(false);
  const t = (text: Translation) => translate(locale, text);
  return failed ? <div className="seller-photo-placeholder"><p>{t({ nl: "Foto kan niet worden geladen.", en: "This photo could not be loaded.", de: "Dieses Foto konnte nicht geladen werden.", fr: "Cette photo n’a pas pu être chargée." })}</p><button className="seller-secondary" onClick={() => setFailed(false)}>{t({ nl: "Foto opnieuw laden", en: "Reload photo", de: "Foto neu laden", fr: "Recharger la photo" })}</button></div>
    : <img src={`/api/v1${path}/photos/${encodeURIComponent(photo.id)}/download`} loading="lazy" decoding="async" referrerPolicy="no-referrer" alt={t(photoGroups[photo.group] ?? photoGroups.unknown)} onError={() => setFailed(true)} />;
}

/** The complete changed advert the seller re-approves: listing text, price, location, specifications and public photos. */
function CanonicalPreview({ presentation, locale }: { presentation: Canonical; locale: Locale }) {
  const t = (text: Translation) => translate(locale, text);
  const { listing, yacht, specifications, media, public_documents: documents } = presentation.snapshot;
  const metres = (cm: number | null) => cm == null ? null : new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: 2 }).format(cm / 100) + " m";
  const price = listing.asking_price_minor == null || !listing.currency ? t({ nl: "Prijs op aanvraag", en: "Price on request", de: "Preis auf Anfrage", fr: "Prix sur demande" })
    : new Intl.NumberFormat(intlLocale[locale], { style: "currency", currency: listing.currency, maximumFractionDigits: 0 }).format(listing.asking_price_minor / 100);
  const core: [Translation, string | number | null][] = [
    [{ nl: "Merk", en: "Make", de: "Marke", fr: "Marque" }, yacht.make], [{ nl: "Model", en: "Model", de: "Modell", fr: "Modèle" }, yacht.model],
    [{ nl: "Bootnaam", en: "Boat name", de: "Bootsname", fr: "Nom du bateau" }, yacht.name], [{ nl: "Type", en: "Type", de: "Typ", fr: "Type" }, yacht.vessel_type],
    [{ nl: "Bouwjaar", en: "Year built", de: "Baujahr", fr: "Année de construction" }, yacht.build_year], [{ nl: "Lengte", en: "Length", de: "Länge", fr: "Longueur" }, metres(yacht.loa_cm)],
    [{ nl: "Breedte", en: "Beam", de: "Breite", fr: "Largeur" }, metres(yacht.beam_cm)], [{ nl: "Diepgang", en: "Draught", de: "Tiefgang", fr: "Tirant d’eau" }, metres(yacht.draft_cm)],
    [{ nl: "Rompmateriaal", en: "Hull material", de: "Rumpfmaterial", fr: "Matériau de coque" }, yacht.hull_material],
  ];
  const images = media.map(item => ({ ...item, src: mediaPath(item.preview_url) })).filter(item => item.src);
  return <section className="seller-card" aria-label={t({ nl: "Advertentie zoals die wordt gepubliceerd", en: "Advert as it will be published", de: "Anzeige, wie sie veröffentlicht wird", fr: "Annonce telle qu’elle sera publiée" })}>
    <p className="seller-eyebrow">{t({ nl: "GEWIJZIGDE ADVERTENTIE", en: "CHANGED ADVERT", de: "GEÄNDERTE ANZEIGE", fr: "ANNONCE MODIFIÉE" })}</p>
    <h2>{listing.title}</h2>
    <p><strong>{price}</strong>{listing.location ? " · " + listing.location : ""}</p>
    {listing.description ? <p className="seller-copy" lang={listing.locale}>{listing.description}</p> : <p className="seller-uncertain">{t({ nl: "Geen advertentietekst.", en: "No advert text.", de: "Kein Anzeigentext.", fr: "Aucun texte d’annonce." })}</p>}
    {images.length > 0 ? <div className="seller-gallery">{images.map((item, index) => <figure key={item.media_asset_id}><img src={item.src} loading="lazy" decoding="async" alt={local(item.alt_i18n, locale) ?? t({ nl: "Foto", en: "Photo", de: "Foto", fr: "Photo" }) + " " + (index + 1)} />{local(item.caption_i18n, locale) && <figcaption>{local(item.caption_i18n, locale)}</figcaption>}</figure>)}</div>
      : <p>{t({ nl: "Er staan geen openbare foto's in deze versie.", en: "This version has no public photos.", de: "Diese Version enthält keine öffentlichen Fotos.", fr: "Cette version ne contient aucune photo publique." })}</p>}
    {images.length < media.length && <p className="seller-confidence">{t({ nl: "Niet alle foto's kunnen hier als voorbeeld worden getoond; ze maken wel deel uit van deze versie.", en: "Not every photo can be previewed here; they are still part of this version.", de: "Nicht alle Fotos können hier angezeigt werden; sie gehören dennoch zu dieser Version.", fr: "Toutes les photos ne peuvent pas être prévisualisées ici ; elles font néanmoins partie de cette version." })}</p>}
    <h3>{t({ nl: "Bootgegevens", en: "Boat details", de: "Bootsdaten", fr: "Données du bateau" })}</h3>
    <dl className="seller-specs">{core.filter(([, value]) => value != null && value !== "").map(([label, value]) => <div key={label.en}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl>
    {specifications.map(group => <section key={group.section_key}><h3>{local(group.label_i18n, locale) ?? group.section_key}</h3><dl className="seller-specs">{group.fields.map(spec => {
      const option = Array.isArray(spec.value_label_i18n) ? spec.value_label_i18n.map(item => local(item, locale)).join(", ") : local(spec.value_label_i18n, locale);
      return <div key={spec.field_key + ":" + (spec.repeat_instance_key ?? "")}><dt>{local(spec.label_i18n, locale) ?? spec.field_key}</dt><dd>{spec.unknown ? <Value value={null} locale={locale} /> : option ?? <><Value value={spec.value} locale={locale} />{spec.unit ? " " + spec.unit : ""}</>}</dd></div>;
    })}</dl></section>)}
    {documents.length > 0 && <p>{t({ nl: "Openbare documenten", en: "Public documents", de: "Öffentliche Dokumente", fr: "Documents publics" })}: {documents.length}</p>}
  </section>;
}

export function SellerReview({ id, workflow, locale: routeLocale }: { id: string; workflow?: string; locale?: Locale }) {
  const path = "/ai-intake-sessions/" + encodeURIComponent(id);
  const [locale, setLocale] = useState<Locale>(routeLocale ?? "nl");
  useEffect(() => setLocale(initialLocale(routeLocale)), [routeLocale]);
  const t = (text: Translation) => translate(locale, text);
  const [review, setReview] = useState<Review>();
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [subject, setSubject] = useState("");
  const [reason, setReason] = useState("");
  const [requests, setRequests] = useState<ChangeRequest[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const expectedWorkflow = useRef(workflow);
  const keys = useRef(new Map<string, string>());

  async function load(signal?: AbortSignal) {
    const [{ data }, { data: fields }] = await Promise.all([api<Review>(path, { signal }), api<Suggestion[]>(path + "/suggestions", { signal })]);
    if (expectedWorkflow.current && data.workflow_instance_id !== expectedWorkflow.current) throw new ApiError(409, "INTAKE_REVIEW_SUPERSEDED", t({ nl: "Deze beoordelingslink is vervangen. Open de nieuwste link uit je bericht.", en: "This review link has been replaced. Open the latest link from your message.", de: "Dieser Prüflink wurde ersetzt. Öffnen Sie den neuesten Link aus Ihrer Nachricht.", fr: "Ce lien de vérification a été remplacé. Ouvrez le lien le plus récent de votre message." }));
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
  const canonical = snapshot?.canonical_reapproval ? snapshot.canonical_presentation : undefined;
  const fields = snapshot?.field_manifest.fields ?? [];
  const photos = snapshot?.gallery ?? [];
  const reviewing = review?.status === "broker_ready";
  // A changed published advert keeps its photos on the listing: those are corrected through a change request, not regrouped here.
  const photoEditable = reviewing && !snapshot?.canonical_reapproval;
  const dirty = Object.keys(changes).length > 0;
  const unavailable = loading || !!error || busy;
  const label = (field: Field) => field.label_i18n[locale] ?? field.label_i18n.en ?? field.label_i18n.nl ?? field.key;
  const fieldName = (fieldId: string | null) => { const field = fields.find(item => item.id === fieldId); return field ? label(field) : t({ nl: "Gegeven", en: "Detail", de: "Angabe", fr: "Donnée" }); };
  const topicName = (request: ChangeRequest) => request.topic === "field" ? fieldName(request.field_id) : t(topics[request.topic]);
  const uncertain = fields.filter(field => !field.conditional && !field.repeatable && snapshot?.values[field.id] == null);
  const needsLogin = error instanceof ApiError && error.status === 401;
  const copy = snapshot ? (locale === "nl" ? snapshot.copy.nl ?? snapshot.copy.en : snapshot.copy.en ?? snapshot.copy.nl) : undefined;
  const otherCopy = snapshot ? (locale === "nl" ? snapshot.copy.en : snapshot.copy.nl) : undefined;
  const selfPath = workflow ? `/dashboard/intakes/${id}/review/${workflow}` : `/${locale}/verkopen/beoordelen/${id}`;
  const percent = (value: number) => new Intl.NumberFormat(intlLocale[locale], { style: "percent" }).format(value);

  function addRequest() {
    const text = reason.trim();
    if (!subject || !text) return;
    const [topic, fieldId] = subject.split(":") as [ChangeRequest["topic"], string | undefined];
    setRequests(previous => [...previous, { topic, field_id: topic === "field" ? fieldId ?? null : null, reason: text }]);
    setSubject(""); setReason(""); setConfirmed(false);
  }

  return <main id="inhoud" className="seller-page" lang={locale}>
    <div className="seller-intro">
      <p className="seller-eyebrow">{t({ nl: "Privé bootpresentatie", en: "Private boat presentation", de: "Private Bootspräsentation", fr: "Présentation privée du bateau" })}</p>
      <h1>{t({ nl: "Bekijk je bootpresentatie", en: "Review your boat presentation", de: "Prüfen Sie Ihre Bootspräsentation", fr: "Vérifiez la présentation de votre bateau" })}</h1>
      <p>{t({ nl: "Controleer de tekst, gegevens en foto's. Jij bepaalt of deze presentatie klopt.", en: "Check the text, details and photos. You decide whether this presentation is correct.", de: "Prüfen Sie Text, Angaben und Fotos. Sie entscheiden, ob diese Präsentation stimmt.", fr: "Vérifiez le texte, les données et les photos. C’est vous qui décidez si cette présentation est correcte." })}</p>
      <label>{t({ nl: "Taal", en: "Language", de: "Sprache", fr: "Langue" })}<Select value={locale} onChange={event => setLocale(event.target.value as Locale)}>{locales.map(code => <option key={code} value={code}>{localeNames[code]}</option>)}</Select></label>
    </div>
    {loading && <p role="status">{t({ nl: "Je beveiligde concept openen…", en: "Opening your secure draft…", de: "Ihr geschützter Entwurf wird geöffnet…", fr: "Ouverture de votre brouillon sécurisé…" })}</p>}
    {error != null && <div className="seller-card seller-error" role="alert"><p>{errorMessage(error)}</p>{needsLogin ? <><p>{t({ nl: "Log in met het verkopersaccount waarvoor deze link is bedoeld.", en: "Sign in with the seller account this link was sent to.", de: "Melden Sie sich mit dem Verkäuferkonto an, für das dieser Link bestimmt ist.", fr: "Connectez-vous avec le compte vendeur auquel ce lien est destiné." })}</p><a href={`/${locale}/auth?return=intake&next=` + encodeURIComponent(selfPath)}>{t({ nl: "Inloggen", en: "Sign in", de: "Anmelden", fr: "Se connecter" })}</a></> : <button disabled={busy} onClick={() => void run(async () => { await load(); })}>{t({ nl: "Nieuwste versie laden", en: "Load the latest version", de: "Neueste Version laden", fr: "Charger la dernière version" })}</button>}</div>}
    {review && snapshot && <>
      <div className="seller-review-banner"><span>{t({ nl: "Concept · versie", en: "Draft · version", de: "Entwurf · Version", fr: "Brouillon · version" })} {review.version}</span><span>{t({ nl: "Alleen zichtbaar voor bevoegde betrokkenen", en: "Only visible to authorised parties", de: "Nur für berechtigte Beteiligte sichtbar", fr: "Visible uniquement par les personnes autorisées" })}</span></div>
      {canonical ? <>
        <section className="seller-card"><h2>{t({ nl: "Je bestaande advertentie is gewijzigd", en: "Your existing advert has changed", de: "Ihre bestehende Anzeige wurde geändert", fr: "Votre annonce existante a été modifiée" })}</h2><p>{t({ nl: "Hieronder staat de volledige advertentie zoals die na jouw akkoord online komt. Klopt iets niet? Vraag hieronder een wijziging aan.", en: "Below is the complete advert as it goes online after your approval. Is something wrong? Request a change below.", de: "Unten sehen Sie die vollständige Anzeige, wie sie nach Ihrer Zustimmung online geht. Stimmt etwas nicht? Beantragen Sie unten eine Änderung.", fr: "Voici l’annonce complète telle qu’elle sera mise en ligne après votre accord. Quelque chose ne va pas ? Demandez une modification ci-dessous." })}</p></section>
        <CanonicalPreview presentation={canonical} locale={locale} />
      </> : <section className="seller-card"><h2>{[snapshot.core.make, snapshot.core.model].filter(Boolean).join(" ")}</h2><h3>{snapshot.core.name}</h3><p className="seller-copy" lang={locale === "nl" && snapshot.copy.nl ? "nl" : "en"}>{copy}</p>
        {otherCopy && otherCopy !== copy && <details><summary>{t({ nl: "Engelse presentatietekst bekijken", en: "View the Dutch presentation text", de: "Niederländischen Präsentationstext ansehen", fr: "Voir le texte de présentation en néerlandais" })}</summary><p className="seller-copy" lang={locale === "nl" ? "en" : "nl"}>{otherCopy}</p></details>}
        <h3>{t({ nl: "Gegevens in deze presentatie", en: "Details in this presentation", de: "Angaben in dieser Präsentation", fr: "Données de cette présentation" })}</h3><dl className="seller-specs">{fields.filter(field => Object.hasOwn(snapshot.values, field.id)).map(field => {
          const source = suggestions.find(item => item.field_id === field.id);
          return <div key={field.id}><dt>{label(field)}</dt><dd><Value value={snapshot.values[field.id]} locale={locale} />{source?.confidence != null && <p className="seller-confidence">{t({ nl: "AI-bronzekerheid", en: "AI source confidence", de: "KI-Quellensicherheit", fr: "Fiabilité de la source IA" })} {percent(source.confidence)} · {t({ nl: "menselijk beoordeeld", en: "reviewed by a person", de: "von einer Person geprüft", fr: "vérifié par une personne" })}</p>}</dd></div>;
        })}</dl>
      </section>}
      {!canonical && <section className="seller-card"><h2>{t({ nl: "Fotogalerij", en: "Photo gallery", de: "Fotogalerie", fr: "Galerie photos" })}</h2><p>{t({ nl: "Dit zijn de foto's in je concept. Staat een foto in de verkeerde groep? Pas de groep aan en sla je wijzigingen op voordat je akkoord geeft.", en: "These are the photos in your draft. Is a photo in the wrong group? Change the group and save before you approve.", de: "Das sind die Fotos in Ihrem Entwurf. Ist ein Foto in der falschen Gruppe? Ändern Sie die Gruppe und speichern Sie, bevor Sie zustimmen.", fr: "Voici les photos de votre brouillon. Une photo est dans le mauvais groupe ? Modifiez le groupe et enregistrez avant de donner votre accord." })}</p>
        {!photos.length && <p>{t({ nl: "Er zijn geen foto's opgenomen in deze presentatie.", en: "No photos are included in this presentation.", de: "Diese Präsentation enthält keine Fotos.", fr: "Aucune photo n’est incluse dans cette présentation." })}</p>}
        {Object.keys(photoGroups).filter(group => photos.some(photo => photo.group === group)).map(group => <section key={group} className="seller-photo-section"><h3>{t(photoGroups[group])}</h3><div className="seller-gallery">{photos.filter(photo => photo.group === group).map((photo, index) => <figure key={photo.id}><PrivatePhoto path={path} photo={photo} locale={locale} /><figcaption>
          <span>{t({ nl: "Foto", en: "Photo", de: "Foto", fr: "Photo" })} {index + 1}{photo.confidence != null && <> · {t({ nl: "AI-zekerheid", en: "AI confidence", de: "KI-Sicherheit", fr: "Fiabilité IA" })} {percent(photo.confidence)}</>}</span>
          {photoEditable && <label>{t({ nl: "Fotogroep", en: "Photo group", de: "Fotogruppe", fr: "Groupe de photos" })}<Select disabled={unavailable} value={changes[photo.id] ?? photo.group} onChange={event => {
            const value = event.target.value; setConfirmed(false); setChanges(previous => { const next = { ...previous }; if (value === photo.group) delete next[photo.id]; else next[photo.id] = value; return next; });
          }}>{Object.entries(photoGroups).map(([value, name]) => <option key={value} value={value}>{t(name)}</option>)}</Select></label>}
        </figcaption></figure>)}</div></section>)}
        {dirty && <button disabled={unavailable} onClick={() => void run(async () => {
          const current = await change("photos/seller-corrections", { snapshot_hash: review.snapshot_hash, photos: Object.entries(changes).map(([asset_id, group]) => ({ asset_id, group, ...(group === "document" ? { tags: ["document"] } : {}) })) }, review);
          setReview(current); setChanges({}); setConfirmed(false);
          expectedWorkflow.current = current.workflow_instance_id ?? undefined;
          // Corrections intentionally create a new review workflow. Keep the secure link current.
          if (current.workflow_instance_id && workflow) window.history.replaceState(null, "", window.location.pathname.replace(/\/review\/[^/]+$/, "/review/" + current.workflow_instance_id));
          setMessage(t({ nl: "Fotogroepen opgeslagen. Controleer de bijgewerkte presentatie voordat je akkoord geeft.", en: "Photo groups saved. Check the updated presentation before you approve.", de: "Fotogruppen gespeichert. Prüfen Sie die aktualisierte Präsentation, bevor Sie zustimmen.", fr: "Groupes de photos enregistrés. Vérifiez la présentation mise à jour avant de donner votre accord." }));
        })}>{t({ nl: "Fotogroepen opslaan", en: "Save photo groups", de: "Fotogruppen speichern", fr: "Enregistrer les groupes de photos" })}</button>}
      </section>}
      {!canonical && <section className="seller-card"><h2>{t({ nl: "Wat vraagt nog aandacht?", en: "What still needs attention?", de: "Was braucht noch Aufmerksamkeit?", fr: "Qu’est-ce qui demande encore de l’attention ?" })}</h2><p>{t({ nl: "Onbekende gegevens worden niet als feiten gepresenteerd. AI-zekerheid is geen bevestiging van de actuele staat van je boot.", en: "Unknown details are not presented as facts. AI confidence does not confirm the current condition of your boat.", de: "Unbekannte Angaben werden nicht als Tatsachen dargestellt. KI-Sicherheit bestätigt nicht den aktuellen Zustand Ihres Boots.", fr: "Les données inconnues ne sont pas présentées comme des faits. La fiabilité IA ne confirme pas l’état actuel de votre bateau." })}</p>
        {uncertain.length ? <ul>{uncertain.map(field => <li key={field.id}>{label(field)}: {t({ nl: "nog onbekend", en: "not yet known", de: "noch unbekannt", fr: "encore inconnu" })}</li>)}</ul> : <p>{t({ nl: "Er zijn geen onbekende enkelvoudige velden in dit concept.", en: "There are no unknown single fields in this draft.", de: "In diesem Entwurf gibt es keine unbekannten Einzelfelder.", fr: "Ce brouillon ne contient aucun champ simple inconnu." })}</p>}
        {suggestions.filter(item => item.blockers.length > 0 || (item.confidence != null && item.confidence < .7)).map(item => <p key={item.id}>{fieldName(item.field_id)}: {item.confidence == null ? t({ nl: "menselijke controle nodig", en: "needs a human check", de: "menschliche Prüfung nötig", fr: "vérification humaine nécessaire" }) : `${t({ nl: "AI-zekerheid", en: "AI confidence", de: "KI-Sicherheit", fr: "Fiabilité IA" })} ${percent(item.confidence)}`}. {item.blockers.length > 0 && t({ nl: "Dit voorstel vraagt aanvullende controle.", en: "This suggestion needs an extra check.", de: "Dieser Vorschlag braucht eine zusätzliche Prüfung.", fr: "Cette suggestion demande une vérification supplémentaire." })}</p>)}
      </section>}
      {!!review.seller_change_requests?.length && <section className="seller-card"><h2>{t({ nl: "Je eerdere wijzigingsverzoeken", en: "Your earlier change requests", de: "Ihre früheren Änderungswünsche", fr: "Vos demandes de modification précédentes" })}</h2><ul>{review.seller_change_requests.slice(-10).map((request, index) => <li key={index}><strong>{topicName(request)}</strong>: {request.reason}</li>)}</ul></section>}
      {reviewing && <section className="seller-card"><h2>{t({ nl: "Iets laten aanpassen", en: "Ask for a change", de: "Eine Änderung beantragen", fr: "Demander une modification" })}</h2><p>{t({ nl: "Kies wat er niet klopt — de tekst, een gegeven, de foto's of iets anders — en beschrijf wat er moet veranderen. Je verzoek gaat terug naar de makelaar.", en: "Choose what is wrong — the text, a detail, the photos or something else — and describe what should change. Your request goes back to the broker.", de: "Wählen Sie, was nicht stimmt — der Text, eine Angabe, die Fotos oder etwas anderes — und beschreiben Sie die Änderung. Ihr Wunsch geht an den Makler zurück.", fr: "Choisissez ce qui ne va pas — le texte, une donnée, les photos ou autre chose — et décrivez la modification. Votre demande est renvoyée au courtier." })}</p>
        <form onSubmit={event => { event.preventDefault(); addRequest(); }}>
          <label>{t({ nl: "Wat klopt er niet?", en: "What is wrong?", de: "Was stimmt nicht?", fr: "Qu’est-ce qui ne va pas ?" })}<Select value={subject} required disabled={unavailable || dirty} onChange={event => setSubject(event.target.value)}>
            <option value="">{t({ nl: "Maak een keuze", en: "Make a choice", de: "Bitte wählen", fr: "Faites un choix" })}</option>
            <option value="copy">{t(topics.copy)}</option>
            {fields.length > 0 && <optgroup label={t({ nl: "Gegevens", en: "Details", de: "Angaben", fr: "Données" })}>{fields.map(field => <option key={field.id} value={"field:" + field.id}>{label(field)}</option>)}</optgroup>}
            <option value="photos">{t(topics.photos)}</option>
            <option value="other">{t(topics.other)}</option>
          </Select></label>
          <label>{t({ nl: "Wat moet er veranderen?", en: "What should change?", de: "Was soll sich ändern?", fr: "Que faut-il modifier ?" })}<textarea required maxLength={4000} value={reason} onChange={event => setReason(event.target.value)} rows={3} disabled={unavailable || dirty} /></label>
          <button className="seller-secondary" disabled={unavailable || dirty || !subject || !reason.trim()}>{t({ nl: "Aan mijn verzoek toevoegen", en: "Add to my request", de: "Zu meinem Wunsch hinzufügen", fr: "Ajouter à ma demande" })}</button>
        </form>
        {requests.length > 0 && <><ul>{requests.map((request, index) => <li key={index}><strong>{topicName(request)}</strong>: {request.reason} <button type="button" className="seller-secondary" disabled={unavailable} onClick={() => setRequests(previous => previous.filter((_, i) => i !== index))}>{t({ nl: "Verwijderen", en: "Remove", de: "Entfernen", fr: "Supprimer" })}</button></li>)}</ul>
          <button disabled={unavailable || dirty} onClick={() => void run(async () => {
            const current = await change("request-changes", { snapshot_hash: review.snapshot_hash, notes: requests.map(({ topic, field_id, reason: text }) => ({ topic, ...(field_id ? { field_id } : {}), reason: text })) }, review);
            setReview(current); setRequests([]); setConfirmed(false);
            setMessage(t({ nl: "Je wijzigingsverzoek is verstuurd. De makelaar past de presentatie aan; je ontvangt een nieuwe link om opnieuw te controleren.", en: "Your change request has been sent. The broker will update the presentation; you will receive a new link to check it again.", de: "Ihr Änderungswunsch wurde gesendet. Der Makler passt die Präsentation an; Sie erhalten einen neuen Link zur erneuten Prüfung.", fr: "Votre demande de modification a été envoyée. Le courtier mettra la présentation à jour ; vous recevrez un nouveau lien pour la vérifier." }));
          })}>{t({ nl: "Wijzigingsverzoek versturen", en: "Send change request", de: "Änderungswunsch senden", fr: "Envoyer la demande de modification" })} ({requests.length})</button>
          <p>{t({ nl: "Je kunt niet tegelijk akkoord geven en wijzigingen aanvragen.", en: "You cannot approve and request changes at the same time.", de: "Sie können nicht gleichzeitig zustimmen und Änderungen beantragen.", fr: "Vous ne pouvez pas approuver et demander des modifications en même temps." })}</p></>}
      </section>}
      <section className="seller-card seller-consent"><h2>{review.status === "seller_approved" || review.status === "committed" ? t({ nl: "Je goedkeuring is opgeslagen", en: "Your approval has been saved", de: "Ihre Zustimmung wurde gespeichert", fr: "Votre accord a été enregistré" }) : t({ nl: "Klaar om akkoord te geven?", en: "Ready to approve?", de: "Bereit zuzustimmen?", fr: "Prêt à donner votre accord ?" })}</h2>
        <p>{t({ nl: "Goedkeuring geldt voor deze exacte presentatie. Publicatie volgt pas als ook alle vereiste stappen en controles zijn afgerond.", en: "Approval applies to this exact presentation. Publication only follows once every required step and check is complete.", de: "Die Zustimmung gilt für genau diese Präsentation. Veröffentlicht wird erst, wenn alle erforderlichen Schritte und Prüfungen abgeschlossen sind.", fr: "L’accord vaut pour cette présentation exacte. La publication n’a lieu qu’une fois toutes les étapes et vérifications requises terminées." })}</p>
        {reviewing && <><label className="seller-checkbox"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={unavailable || dirty || requests.length > 0} />{t({ nl: "Ik heb deze presentatie gecontroleerd en keur deze goed.", en: "I have checked this presentation and approve it.", de: "Ich habe diese Präsentation geprüft und stimme ihr zu.", fr: "J’ai vérifié cette présentation et je l’approuve." })}</label><button disabled={unavailable || dirty || requests.length > 0 || !confirmed} onClick={() => void run(async () => {
          let current = review;
          if (!current.approval_submission_id) { current = await change("approval-form", {}, current); setReview(current); }
          if (!current.approval_submission_id) throw new ApiError(409, "CONSENT_UNAVAILABLE", t({ nl: "Het goedkeuringsformulier is niet beschikbaar. Laad de nieuwste versie.", en: "The approval form is unavailable. Load the latest version.", de: "Das Zustimmungsformular ist nicht verfügbar. Laden Sie die neueste Version.", fr: "Le formulaire d’accord n’est pas disponible. Chargez la dernière version." }));
          const formLocale = locale;
          const root = "/form-submissions/" + encodeURIComponent(current.approval_submission_id);
          let submission = (await api<Submission>(root + "?locale=" + formLocale)).data;
          if (submission.status === "draft") {
            submission = (await mutation<Submission>(root, "PATCH", { answers: [{ field_key: "snapshot_hash", value: current.snapshot_hash }, { field_key: "approve_presentation", value: true }], locale: formLocale }, submission.version)).data;
            await mutation(root + "/submit", "POST", { locale: formLocale }, submission.version);
          } else if (submission.status !== "submitted") throw new ApiError(409, "CONSENT_UNAVAILABLE", t({ nl: "De goedkeuring kan niet worden verstuurd. Laad de nieuwste versie.", en: "The approval cannot be sent. Load the latest version.", de: "Die Zustimmung kann nicht gesendet werden. Laden Sie die neueste Version.", fr: "L’accord ne peut pas être envoyé. Chargez la dernière version." }));
          current = await change("seller-approval", { snapshot_hash: current.snapshot_hash }, current);
          setReview(current); setConfirmed(false); setMessage(t({ nl: "Je goedkeuring is opgeslagen.", en: "Your approval has been saved.", de: "Ihre Zustimmung wurde gespeichert.", fr: "Votre accord a été enregistré." }));
        })}>{t({ nl: "Ik keur deze presentatie goed", en: "I approve this presentation", de: "Ich stimme dieser Präsentation zu", fr: "J’approuve cette présentation" })}</button>
          {dirty && <p>{t({ nl: "Sla eerst je gewijzigde fotogroepen op.", en: "Save your changed photo groups first.", de: "Speichern Sie zuerst Ihre geänderten Fotogruppen.", fr: "Enregistrez d’abord vos groupes de photos modifiés." })}</p>}
          {requests.length > 0 && <p>{t({ nl: "Verstuur of verwijder eerst je wijzigingsverzoek.", en: "Send or remove your change request first.", de: "Senden oder entfernen Sie zuerst Ihren Änderungswunsch.", fr: "Envoyez ou supprimez d’abord votre demande de modification." })}</p>}</>}
        {review.status === "review_ready" && <p>{t({ nl: "De makelaar verwerkt je wijzigingen. Je ontvangt een nieuwe link wanneer het concept klaarstaat.", en: "The broker is processing your changes. You will receive a new link when the draft is ready.", de: "Der Makler bearbeitet Ihre Änderungen. Sie erhalten einen neuen Link, sobald der Entwurf bereit ist.", fr: "Le courtier traite vos modifications. Vous recevrez un nouveau lien lorsque le brouillon sera prêt." })}</p>}
      </section>
    </>}
    {!loading && review && !snapshot && <section className="seller-card"><h2>{t({ nl: "Je presentatie is nog niet klaar voor goedkeuring", en: "Your presentation is not ready for approval yet", de: "Ihre Präsentation ist noch nicht zur Zustimmung bereit", fr: "Votre présentation n’est pas encore prête pour accord" })}</h2><p>{t({ nl: "Je ontvangt een link zodra je concept klaarstaat.", en: "You will receive a link as soon as your draft is ready.", de: "Sie erhalten einen Link, sobald Ihr Entwurf bereit ist.", fr: "Vous recevrez un lien dès que votre brouillon sera prêt." })}</p></section>}
    {message && <div className="seller-notice" role="status">{message}</div>}
  </main>;
}
