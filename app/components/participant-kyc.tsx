"use client";

import { Select } from "./ui-select";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, errorMessage, mutation, uploadEvidence } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { AddressMarinaPicker, type AddressAnswer } from "./address-marina-picker";
import { useSession } from "./session-workspace";
import { Clock3, FileCheck2, Lock, ShieldCheck } from "lucide-react";
import { contentLocale, intlLocale, translate, type Locale, type Translation } from "../i18n";
import { StatusBadge } from "./ui";
import "../customer-home.css";


type Labels = Record<string, string>;
export type Answer = string | number | boolean | string[] | AddressAnswer | null;
type Row = { row_key: string; value: Answer };
type FieldAnswer = Answer | { rows: Row[] };
export type Field = {
  key: string;
  section_key: string;
  type: string;
  classification?: string;
  label_i18n: Labels;
  help_i18n?: Labels;
  access_rule?: { write_roles?: string[] };
  options?: { key: string; label_i18n: Labels }[];
  validation?: { file_mimes?: string[]; max_file_bytes?: number };
};
type KycStatus = { role_key: string; status: string; available_form_id?: string; submission_id: string | null; expires_at: string | null };
export type Submission = {
  id: string; role_key: string; status: string; version: number;
  schema: { default_locale: string; sections: { key: string; label_i18n: Labels; repeatable: boolean }[]; fields: Field[] } | null;
  answers: { field_key: string; value: FieldAnswer }[];
  visible_fields: string[];
  redacted_fields: string[];
  missing_required: string[];
  reviews: { id: string; decision: string; reason_code: string; field_keys: string[] }[];
};
type Evidence = { id: string; field_key: string; row_key?: string; status: string; processing_status: string; submission_version: number; upload_url: string | null };

function answerRows(value: FieldAnswer | undefined): Row[] {
  return value && typeof value === "object" && "rows" in value && Array.isArray(value.rows) ? value.rows : [];
}

/**
 * Identity verification is the core step of a customer's onboarding: once it is submitted, the role's onboarding
 * trajectory is started too (when it has not been), so its verification step completes on this submission instead of
 * waiting for a separate "start onboarding" click. Best effort: the dashboard still offers the start.
 */
async function ensureOnboarding(role: string, accountId: string) {
  try {
    const { data } = await api<{ available: { workflow_id: string; category: string }[]; instances: unknown[] }>("/workflow-instances?" + new URLSearchParams({ role_key: role }));
    const workflow = data.available.find((item) => item.category === "onboarding");
    if (data.instances.length === 0 && workflow) await mutation("/workflow-instances", "POST", { workflow_id: workflow.workflow_id, role_key: role, subject_type: "user", subject_id: accountId, change_reason: "Identity verification submitted" });
  } catch { /* not fatal for the submission */ }
}

/** A readable sentence for an API validation code (the code itself stays visible only when unknown). */
function validationText(code: string, type: string | undefined, locale: Locale) {
  const texts: Record<string, Translation> = {
    INVALID_VALUE: type === "phone" ? { nl: "vul een geldig telefoonnummer in, bijvoorbeeld +31612345678", en: "enter a valid phone number, for example +31612345678", de: "geben Sie eine gültige Telefonnummer ein, z. B. +31612345678", fr: "saisissez un numéro valide, par exemple +31612345678" }
      : type === "email" ? { nl: "vul een geldig e-mailadres in", en: "enter a valid e-mail address", de: "geben Sie eine gültige E-Mail-Adresse ein", fr: "saisissez une adresse e-mail valide" }
      : { nl: "deze waarde is niet geldig", en: "this value is not valid", de: "dieser Wert ist ungültig", fr: "cette valeur n’est pas valide" },
    REQUIRED: { nl: "dit veld is verplicht", en: "this field is required", de: "dieses Feld ist erforderlich", fr: "ce champ est obligatoire" },
    TOO_LONG: { nl: "de invoer is te lang", en: "the input is too long", de: "die Eingabe ist zu lang", fr: "la saisie est trop longue" },
  };
  return texts[code] ? translate(locale, texts[code]) : code;
}

export function answerLabel(value: Answer, field?: Pick<Field, "options">, locale: Locale = "nl", fallback = "nl") {
  if (value === null || value === undefined || value === "") return "–";
  const option = (key: unknown) => { const item = field?.options?.find((entry) => entry.key === key); return item ? label(item.label_i18n, locale, fallback, item.key) : String(key); };
  if (typeof value === "string") return field?.options?.length ? option(value) : value;
  if (typeof value === "boolean") return translate(locale, value ? { nl: "Ja", en: "Yes", de: "Ja", fr: "Oui" } : { nl: "Nee", en: "No", de: "Nein", fr: "Non" });
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(option).join(", ") || "–";
  // Address answers read as one postal line instead of raw JSON.
  const address = value as Record<string, unknown>;
  if (typeof address === "object" && ("street" in address || "city" in address || "postal_code" in address)) {
    const text = (key: string) => typeof address[key] === "string" ? (address[key] as string).trim() : "";
    const street = [text("street"), [text("house_number"), text("addition")].filter(Boolean).join(" ")].filter(Boolean).join(" ");
    return [text("recipient_or_company"), street, text("address_line2"), [text("postal_code"), text("city")].filter(Boolean).join(" "), text("administrative_area"), text("country")].filter(Boolean).join(", ") || "–";
  }
  return JSON.stringify(value);
}

export function newRowKey() {
  const alphabet = "0123456789abcdefghjkmnpqrstvwxyz";
  let timestamp = Date.now();
  let prefix = "";
  for (let index = 0; index < 10; index++) {
    prefix = alphabet[timestamp % 32] + prefix;
    timestamp = Math.floor(timestamp / 32);
  }
  const random = crypto.getRandomValues(new Uint8Array(16));
  return prefix + Array.from(random, (byte) => alphabet[byte & 31]).join("");
}

function writable(field: Field, role: string) {
  return field.type !== "readonly_text" && (!field.access_rule?.write_roles || field.access_rule.write_roles.includes(role));
}

function label(labels: Labels | undefined, locale: Locale, fallback: string, key: string) {
  return labels?.[locale] ?? labels?.[fallback] ?? key.replaceAll("_", " ");
}

/** Language a label is actually shown in: the requested one, the form's default, or none (technical key only). */
function labelLanguage(labels: Labels | undefined, locale: Locale, fallback: string): string | null {
  return labels?.[locale] ? locale : labels?.[fallback] ? fallback : null;
}

function languageName(locale: Locale, code: string): string {
  try { return new Intl.DisplayNames([intlLocale[locale]], { type: "language" }).of(code) ?? code.toUpperCase(); } catch { return code.toUpperCase(); }
}

/** Visible marker when a question is not translated into the participant's language (instead of a silent fallback). */
function Untranslated({ labels, locale, fallback }: { labels: Labels | undefined; locale: Locale; fallback: string }) {
  const shown = labelLanguage(labels, locale, fallback);
  if (shown === locale) return null;
  const language = shown ? languageName(locale, shown) : null;
  return <small className="kyc-untranslated" title={language ? translate(locale, { nl: `Getoond in het ${language}`, en: `Shown in ${language}`, de: `Angezeigt auf ${language}`, fr: `Affiché en ${language}` }) : undefined}>
    {" "}({language
      ? translate(locale, { nl: `nog niet vertaald, getoond in het ${language}`, en: `not translated yet, shown in ${language}`, de: `noch nicht übersetzt, angezeigt auf ${language}`, fr: `pas encore traduit, affiché en ${language}` })
      : translate(locale, { nl: "nog niet vertaald", en: "not translated yet", de: "noch nicht übersetzt", fr: "pas encore traduit" })})
  </small>;
}

/** Number of section, question, help and option texts of a form that have no text in `locale`. */
function untranslatedCount(schema: NonNullable<Submission["schema"]>, locale: Locale): number {
  const missing = (labels?: Labels) => !!labels && Object.values(labels).some(Boolean) && !labels[locale];
  return schema.sections.filter(section => !section.label_i18n?.[locale]).length
    + schema.fields.reduce((total, field) => total + (field.label_i18n?.[locale] ? 0 : 1) + (missing(field.help_i18n) ? 1 : 0) + (field.options ?? []).filter(option => !option.label_i18n?.[locale]).length, 0);
}

const statuses: Record<Locale, Record<string, string>> = {
  fr: { not_started: "Pas commencée", in_progress: "En cours", submitted: "Soumise", under_review: "En cours d’examen", needs_correction: "Action requise", approved: "Approuvée", rejected: "Refusée", expired: "Expirée", draft: "Brouillon", withdrawn: "Retirée" },
  de: { not_started: "Nicht begonnen", in_progress: "In Bearbeitung", submitted: "Eingereicht", under_review: "In Prüfung", needs_correction: "Korrektur erforderlich", approved: "Genehmigt", rejected: "Abgelehnt", expired: "Abgelaufen", draft: "Entwurf", withdrawn: "Zurückgezogen" },
  en: { not_started: "Not started", in_progress: "In progress", submitted: "Submitted", under_review: "Under review", needs_correction: "Action required", approved: "Approved", rejected: "Rejected", expired: "Expired", draft: "Draft", withdrawn: "Withdrawn" },
  nl: { not_started: "Niet gestart", in_progress: "Bezig", submitted: "Ingediend", under_review: "In beoordeling", needs_correction: "Actie vereist", approved: "Goedgekeurd", rejected: "Afgewezen", expired: "Verlopen", draft: "Concept", withdrawn: "Ingetrokken" },
};

const evidenceStates: Record<string, Translation> = {
  pending: { nl: "Wordt gecontroleerd", en: "Being checked", de: "Wird geprüft", fr: "En cours de vérification" },
  uploading: { nl: "Uploaden", en: "Uploading", de: "Wird hochgeladen", fr: "Envoi" },
  scanning: { nl: "Veiligheidscontrole", en: "Security check", de: "Sicherheitsprüfung", fr: "Contrôle de sécurité" },
  queued: { nl: "In de wachtrij", en: "Queued", de: "In Warteschlange", fr: "En file d’attente" },
  clean: { nl: "Ontvangen en veilig", en: "Received and safe", de: "Empfangen und sicher", fr: "Reçu et sûr" },
  accepted: { nl: "Geaccepteerd", en: "Accepted", de: "Akzeptiert", fr: "Accepté" },
  attached: { nl: "Toegevoegd", en: "Attached", de: "Angehängt", fr: "Joint" },
  rejected: { nl: "Niet geaccepteerd — upload opnieuw", en: "Not accepted — upload again", de: "Nicht akzeptiert — erneut hochladen", fr: "Refusé — renvoyez le fichier" },
  infected: { nl: "Geblokkeerd door de veiligheidscontrole", en: "Blocked by the security check", de: "Von der Sicherheitsprüfung blockiert", fr: "Bloqué par le contrôle de sécurité" },
  failed: { nl: "Mislukt — probeer opnieuw", en: "Failed — try again", de: "Fehlgeschlagen — erneut versuchen", fr: "Échec — réessayez" },
};
const evidenceLabel = (locale: Locale, value: string) => evidenceStates[value] ? translate(locale, evidenceStates[value]) : value.replaceAll("_", " ");
const reviewReasons: Record<string, Translation> = {
  verified: { nl: "Geverifieerd", en: "Verified", de: "Verifiziert", fr: "Vérifié" },
  missing_information: { nl: "Informatie ontbreekt", en: "Missing information", de: "Fehlende Angaben", fr: "Informations manquantes" },
  document_unreadable: { nl: "Document onleesbaar", en: "Document unreadable", de: "Dokument unleserlich", fr: "Document illisible" },
  information_mismatch: { nl: "Gegevens komen niet overeen", en: "Information mismatch", de: "Angaben stimmen nicht überein", fr: "Informations incohérentes" },
  not_eligible: { nl: "Komt niet in aanmerking", en: "Not eligible", de: "Nicht berechtigt", fr: "Non éligible" },
};
const humanize = (value: string) => { const text = value.replaceAll("_", " ").trim(); return text.charAt(0).toUpperCase() + text.slice(1); };

const kycIntro: Translation = { nl: "Bij de aan- en verkoop van een jacht zijn we wettelijk verplicht te controleren wie je bent. Dit doe je één keer; daarna kun je bieden, tekenen en betalen zonder extra stappen.", en: "When buying or selling a yacht we are legally required to check who you are. You do this once; after that you can make offers, sign and pay without extra steps.", de: "Beim Kauf oder Verkauf einer Yacht sind wir gesetzlich verpflichtet, Ihre Identität zu prüfen. Das machen Sie einmal; danach können Sie ohne weitere Schritte bieten, unterschreiben und bezahlen.", fr: "Lors de l’achat ou de la vente d’un yacht, nous sommes légalement tenus de vérifier votre identité. Vous le faites une fois ; ensuite vous pouvez faire une offre, signer et payer sans étape supplémentaire." };

export function ParticipantKyc({ locale }: { locale: Locale }) {
  const { activeRole } = useSession();
  const t = (text: Translation) => translate(locale, text);
  const roles = activeRole?.key === "buyer" || activeRole?.key === "seller" ? [activeRole.key] : [];
  return <div className="kyc">
    <header className="kyc-hero">
      <span className="kyc-hero-icon" aria-hidden="true"><ShieldCheck size={22} /></span>
      <div><h1>{t({ nl: "Identiteitsverificatie", en: "Identity verification", de: "Identitätsprüfung", fr: "Vérification d’identité" })}</h1><p>{t(kycIntro)}</p></div>
    </header>
    <ul className="kyc-promises">
      <li><Lock size={16} aria-hidden="true" /><span><strong>{t({ nl: "Privé en versleuteld", en: "Private and encrypted", de: "Privat und verschlüsselt", fr: "Privé et chiffré" })}</strong>{t({ nl: "Alleen bevoegde medewerkers zien je documenten.", en: "Only authorised staff can see your documents.", de: "Nur befugte Mitarbeiter sehen Ihre Dokumente.", fr: "Seul le personnel autorisé voit vos documents." })}</span></li>
      <li><Clock3 size={16} aria-hidden="true" /><span><strong>{t({ nl: "Ongeveer 5 minuten", en: "About 5 minutes", de: "Etwa 5 Minuten", fr: "Environ 5 minutes" })}</strong>{t({ nl: "Je voortgang wordt automatisch bewaard.", en: "Your progress is saved automatically.", de: "Ihr Fortschritt wird automatisch gespeichert.", fr: "Votre progression est enregistrée automatiquement." })}</span></li>
      <li><FileCheck2 size={16} aria-hidden="true" /><span><strong>{t({ nl: "Beoordeling binnen 1 werkdag", en: "Reviewed within 1 business day", de: "Prüfung innerhalb 1 Werktags", fr: "Examen sous 1 jour ouvré" })}</strong>{t({ nl: "Je krijgt een e-mail zodra het klaar is.", en: "You’ll get an email when it’s done.", de: "Sie erhalten eine E-Mail, sobald es fertig ist.", fr: "Vous recevrez un e-mail une fois terminé." })}</span></li>
    </ul>
    {!roles.length && <div className="kyc-card"><p>{t({ nl: "Kies bovenaan de rol koper of verkoper om je verificatie te zien.", en: "Choose the buyer or seller role at the top to see your verification.", de: "Wählen Sie oben die Rolle Käufer oder Verkäufer, um Ihre Prüfung zu sehen.", fr: "Choisissez le rôle acheteur ou vendeur en haut pour voir votre vérification." })}</p></div>}
    {roles.map((role) => <RoleKyc key={role} role={role} locale={locale} />)}
  </div>;
}

function RoleKyc({ role, locale }: { role: string; locale: Locale }) {
  const { account } = useSession();
  const status = useApi<KycStatus>("/kyc/status?role=" + role);
  const [selected, setSelected] = useState<string>();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<unknown>();
  const submission = useApi<Submission>(selected ? "/form-submissions/" + selected : null);
  const profile = status.result?.data;
  const t = (text: Translation) => translate(locale, text);
  const roleLabel = role === "buyer" ? t({ nl: "Als koper", en: "As a buyer", de: "Als Käufer", fr: "En tant qu’acheteur" }) : t({ nl: "Als verkoper", en: "As a seller", de: "Als Verkäufer", fr: "En tant que vendeur" });
  useEffect(() => { if (profile?.submission_id && !selected && ["draft", "in_progress", "needs_correction"].includes(profile.status)) setSelected(profile.submission_id); }, [profile, selected]);

  async function start(formId: string) {
    setStarting(true);
    setError(undefined);
    try {
      const { data } = await mutation<Submission>("/form-submissions", "POST", {
        form_id: formId, subject_type: "user", subject_id: account.id, role_key: role, locale,
      });
      setSelected(data.id);
      status.reload();
    } catch (failure) { setError(failure); }
    finally { setStarting(false); }
  }

  const tone = profile?.status === "approved" ? "success" : ["submitted", "under_review"].includes(profile?.status ?? "") ? "warning" : ["needs_correction", "rejected", "expired"].includes(profile?.status ?? "") ? "danger" : "neutral";
  const explain: Record<string, Translation> = {
    not_started: { nl: "Je hebt nog niets ingevuld. Start wanneer het je uitkomt; je kunt tussendoor stoppen.", en: "You haven’t started yet. Begin whenever suits you; you can stop in between.", de: "Sie haben noch nicht begonnen. Starten Sie, wann es passt; Sie können zwischendurch pausieren.", fr: "Vous n’avez pas encore commencé. Commencez quand vous voulez ; vous pouvez faire une pause." },
    draft: { nl: "Je concept is bewaard. Vul de ontbrekende onderdelen aan en dien in.", en: "Your draft is saved. Complete the missing parts and submit.", de: "Ihr Entwurf ist gespeichert. Ergänzen Sie die fehlenden Teile und reichen Sie ein.", fr: "Votre brouillon est enregistré. Complétez les éléments manquants et soumettez." },
    submitted: { nl: "Ingediend. Een medewerker bekijkt je gegevens — ingediend betekent nog niet goedgekeurd.", en: "Submitted. A colleague is reviewing your details — submitted does not yet mean approved.", de: "Eingereicht. Ein Mitarbeiter prüft Ihre Angaben — eingereicht heißt noch nicht genehmigt.", fr: "Soumise. Un collaborateur examine vos informations — soumise ne signifie pas encore approuvée." },
    under_review: { nl: "Je gegevens worden nu beoordeeld. Je krijgt bericht zodra het klaar is.", en: "Your details are being reviewed. We’ll let you know when it’s done.", de: "Ihre Angaben werden geprüft. Wir melden uns, sobald es fertig ist.", fr: "Vos informations sont en cours d’examen. Nous vous préviendrons." },
    needs_correction: { nl: "We hebben iets extra’s nodig. Hieronder staat precies wat.", en: "We need something extra. You’ll find exactly what below.", de: "Wir benötigen noch etwas. Unten steht genau, was.", fr: "Il nous manque un élément. Vous trouverez le détail ci-dessous." },
    approved: { nl: "Je bent geverifieerd. Je hoeft niets meer te doen.", en: "You’re verified. Nothing else to do.", de: "Sie sind verifiziert. Sie müssen nichts mehr tun.", fr: "Vous êtes vérifié. Plus rien à faire." },
    rejected: { nl: "Je verificatie is afgewezen. Start een correctie of neem contact op met je makelaar.", en: "Your verification was rejected. Start a correction or contact your broker.", de: "Ihre Prüfung wurde abgelehnt. Starten Sie eine Korrektur oder kontaktieren Sie Ihren Makler.", fr: "Votre vérification a été refusée. Lancez une correction ou contactez votre courtier." },
    expired: { nl: "Je verificatie is verlopen. Verifieer opnieuw om verder te gaan.", en: "Your verification has expired. Verify again to continue.", de: "Ihre Prüfung ist abgelaufen. Prüfen Sie erneut, um fortzufahren.", fr: "Votre vérification a expiré. Vérifiez à nouveau pour continuer." },
  };

  return <section className="kyc-card">
    <header className="kyc-card-head">
      <div><p className="kyc-eyebrow">{roleLabel}</p><h2>{profile ? statuses[locale][profile.status] ?? humanize(profile.status) : t({ nl: "Status laden…", en: "Loading status…", de: "Status wird geladen…", fr: "Chargement du statut…" })}</h2></div>
      {profile && <StatusBadge tone={tone}>{statuses[locale][profile.status] ?? humanize(profile.status)}</StatusBadge>}
    </header>
    <ApiState error={status.error} retry={status.reload}>
      {profile && <>
        <p className="kyc-explain">{t(explain[profile.status === "in_progress" ? "draft" : profile.status] ?? explain.not_started)}</p>
        {profile.expires_at && <p className="kyc-meta">{t({ nl: "Geldig tot", en: "Valid until", de: "Gültig bis", fr: "Valable jusqu’au" })} {new Date(profile.expires_at).toLocaleDateString(locale)}</p>}
        <div className="kyc-actions">
          {profile.submission_id ? <button type="button" className={selected ? "kyc-button-secondary" : "kyc-button"} onClick={() => selected ? setSelected(undefined) : setSelected(profile.submission_id ?? undefined)}>
            {selected ? t({ nl: "Inklappen", en: "Collapse", de: "Einklappen", fr: "Réduire" }) : profile.status === "approved" || profile.status === "submitted" || profile.status === "under_review" ? t({ nl: "Mijn gegevens bekijken", en: "View my details", de: "Meine Angaben ansehen", fr: "Voir mes informations" }) : t({ nl: "Verder gaan", en: "Continue", de: "Fortfahren", fr: "Continuer" })}
          </button> : profile.available_form_id ? <button type="button" className="kyc-button" disabled={starting} onClick={() => void start(profile.available_form_id!)}>
            {starting ? t({ nl: "Starten…", en: "Starting…", de: "Wird gestartet…", fr: "Démarrage…" }) : t({ nl: "Verificatie starten", en: "Start verification", de: "Prüfung starten", fr: "Commencer la vérification" })}
          </button> : <p className="kyc-muted">{t({ nl: "Je makelaar zet deze verificatie voor je klaar. Je krijgt een e-mail zodra je kunt beginnen.", en: "Your broker is preparing this verification. You’ll get an email when you can start.", de: "Ihr Makler bereitet diese Prüfung vor. Sie erhalten eine E-Mail, sobald Sie beginnen können.", fr: "Votre courtier prépare cette vérification. Vous recevrez un e-mail dès que vous pourrez commencer." })}</p>}
        </div>
      </>}
    </ApiState>
    {error !== undefined && <ApiState error={error} />}
    {selected && <ApiState error={submission.error} retry={submission.reload}>
      {submission.result && <SubmissionEditor key={selected + ":" + submission.result.data.version} submission={submission.result.data} locale={locale}
        expired={profile?.status === "expired"}
        onChanged={(id) => { setSelected(id); status.reload(); submission.reload(); }} />}
    </ApiState>}
  </section>;
}

export function SubmissionEditor({ submission, locale, expired, onChanged }: { submission: Submission; locale: Locale; expired: boolean; onChanged: (id?: string) => void }) {
  const [values, setValues] = useState<Record<string, FieldAnswer>>(() => Object.fromEntries(submission.answers.map((answer) => [answer.field_key, answer.value])));
  const [changes, setChanges] = useState<Record<string, FieldAnswer>>({});
  const [version, setVersion] = useState(submission.version);
  const [visible, setVisible] = useState(submission.visible_fields);
  const [missing, setMissing] = useState(submission.missing_required);
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const [online, setOnline] = useState(true);
  const [message, setMessage] = useState("");
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [pendingAddresses, setPendingAddresses] = useState<Set<string>>(() => new Set());
  const { revision, account } = useSession();
  const path = "/form-submissions/" + submission.id;
  const draft = submission.status === "draft";
  const schema = submission.schema;
  const repeatedKeys = new Set(schema?.sections.filter((section) => section.repeatable).map((section) => section.key));
  const nl = locale === "nl";
  const details = error instanceof ApiError && error.details && typeof error.details === "object" && !Array.isArray(error.details)
    ? Object.entries(error.details).filter((entry): entry is [string, string[]] =>
      Array.isArray(entry[1]) && entry[1].every((item) => typeof item === "string")) : [];
  const dirty = Object.keys(changes).length > 0;
  const addressNeedsConfirmation = visible.some((key) => pendingAddresses.has(key));
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update(); window.addEventListener("online", update); window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function trackAddress(key: string, awaitingConfirmation: boolean) {
    setPendingAddresses((current) => {
      const next = new Set(current);
      if (awaitingConfirmation) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  const save = useCallback(async (additional: Record<string, FieldAnswer> = {}) => {
    // Phone numbers as people type them ("+31 6 12 34 56 78", "0031-6…") are stored in the international form the API expects.
    const phone = (key: string, value: FieldAnswer) => schema?.fields.find((field) => field.key === key)?.type === "phone" && typeof value === "string" ? value.replace(/[\s().-]/g, "").replace(/^00/, "+") : value;
    const answers = Object.entries({ ...changes, ...additional }).map(([field_key, value]) => ({ field_key, value: phone(field_key, value) }));
    if (answers.length === 0) return version;
    const { data } = await mutation<Submission>(path, "PATCH", { answers, locale }, version);
    setChanges({});
    setVersion(data.version);
    setVisible(data.visible_fields);
    setMissing(data.missing_required);
    setValues((current) => Object.fromEntries(Object.entries({ ...current, ...additional }).flatMap(([key, value]) => {
      const field = submission.schema?.fields.find((item) => item.key === key);
      if (submission.schema?.sections.some((section) => section.repeatable && section.key === field?.section_key)) {
        return [[key, { rows: answerRows(value).map((row) => ({
          ...row, value: data.visible_fields.includes(key + "." + row.row_key) ? row.value : null,
        })) }]];
      }
      return data.visible_fields.includes(key) ? [[key, value]] : [];
    })));
    setMessage(translate(locale, { nl: "Concept opgeslagen.", en: "Draft saved.", de: "Entwurf gespeichert.", fr: "Brouillon enregistré." }));
    return data.version;
  }, [changes, locale, nl, path, submission.schema, version]);

  const run = useCallback(async (operation: () => Promise<void>) => {
    setPending(true);
    setError(undefined);
    try { await operation(); }
    catch (failure) { setError(failure); }
    finally { setPending(false); }
  }, []);

  useEffect(() => {
    if (!draft || !dirty || pending || error || !online) return;
    const id = window.setTimeout(() => void run(async () => { await save(); }), 1500);
    return () => window.clearTimeout(id);
  }, [draft, dirty, error, online, pending, revision, run, save]);

  function edit(key: string, value: FieldAnswer) {
    setValues((current) => ({ ...current, [key]: value }));
    setChanges((current) => ({ ...current, [key]: value }));
    setError(undefined);
    setMessage("");
  }

  function attach(field: Field, file: File, rowKey?: string) {
    void run(async () => {
      const limit = field.validation?.max_file_bytes ?? 20 * 1024 * 1024;
      if (file.size < 1 || file.size > limit || (field.validation?.file_mimes?.length && !field.validation.file_mimes.includes(file.type))) {
        throw new ApiError(422, "INVALID_FILE", translate(locale, { nl: "Dit bestandstype of deze grootte is niet toegestaan.", en: "This file type or size is not allowed.", de: "Dieser Dateityp oder diese Dateigröße ist nicht erlaubt.", fr: "Ce type ou cette taille de fichier n’est pas autorisé." }));
      }
      const current = await save();
      const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
      const sha256 = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
      const root = path + "/evidence";
      const { data: intent } = await mutation<Evidence>(root + "/upload-intents", "POST", {
        field_key: field.key, mime: file.type, bytes: file.size, sha256, ...(rowKey ? { row_key: rowKey } : {}),
      }, current);
      setVersion(intent.submission_version);
      setEvidence((items) => [...items.filter((item) => item.id !== intent.id), intent]);
      if (intent.upload_url) await uploadEvidence(intent.upload_url, root + "/" + intent.id + "/upload", file);
      const { data } = await mutation<Evidence>(root + "/" + intent.id + "/finalize", "POST", {}, intent.submission_version);
      setVersion(data.submission_version);
      setEvidence((items) => items.map((item) => item.id === data.id ? data : item));
      setMessage(translate(locale, { nl: "Bestand ontvangen. De scan is aangevraagd.", en: "File received. The scan has been queued.", de: "Datei empfangen. Die Prüfung wurde angefordert.", fr: "Fichier reçu. Le contrôle de sécurité est en cours." }));
    });
  }

  function changeRows(fields: Field[], rowKeys: string[]) {
    const editable = fields.filter((field) => writable(field, submission.role_key) && !submission.redacted_fields.includes(field.key));
    const existing = editable.filter((field) => field.key in values);
    const anchor = editable.find((field) => field.classification !== "sensitive");
    const carriers = existing.length ? existing : anchor ? [anchor] : [];
    if (!carriers.length) return;
    const payload = Object.fromEntries(carriers.map((field) => [field.key, {
      rows: rowKeys.map((row_key) => ({ row_key, value: answerRows(values[field.key]).find((row) => row.row_key === row_key)?.value ?? null })),
    }]));
    void run(async () => {
      await save(payload);
      const sectionKeys = new Set(fields.map((field) => field.key));
      setEvidence((items) => items.filter((item) => !sectionKeys.has(item.field_key) || !item.row_key || rowKeys.includes(item.row_key)));
    });
  }

  return <div className="workspace-fields kyc-editor">
    <h3>{expired ? statuses[locale].expired : statuses[locale][submission.status] ?? submission.status}</h3>
    {draft && <p role="status">{translate(locale, { nl: "Nog verplichte velden", en: "Required fields remaining", de: "Noch erforderliche Felder", fr: "Champs obligatoires restants" })}: {missing.length} · {dirty ? translate(locale, { nl: "Niet-opgeslagen wijzigingen", en: "Unsaved changes", de: "Ungespeicherte Änderungen", fr: "Modifications non enregistrées" }) : translate(locale, { nl: "Opgeslagen", en: "Saved", de: "Gespeichert", fr: "Enregistré" })}</p>}
    {!online && <p role="alert">{translate(locale, { nl: "U bent offline. Automatisch opslaan is niet beschikbaar. Open het laatst opgeslagen concept nadat u opnieuw verbinding hebt gemaakt.", en: "You are offline. Autosave is unavailable. Reconnect and reopen your last saved draft.", de: "Sie sind offline. Automatisches Speichern ist nicht verfügbar. Öffnen Sie den zuletzt gespeicherten Entwurf nach dem Verbinden.", fr: "Vous êtes hors ligne. L’enregistrement automatique est indisponible. Reconnectez-vous et rouvrez votre dernier brouillon." })}</p>}
    {draft && schema && untranslatedCount(schema, locale) > 0 && <p role="note" className="kyc-untranslated-note">{translate(locale, {
      nl: `${untranslatedCount(schema, locale)} teksten in dit formulier zijn nog niet in het Nederlands beschikbaar. Ze worden getoond in de standaardtaal van het formulier en zijn gemarkeerd met “nog niet vertaald”.`,
      en: `${untranslatedCount(schema, locale)} texts in this form are not available in English yet. They are shown in the form’s default language and marked “not translated yet”.`,
      de: `${untranslatedCount(schema, locale)} Texte in diesem Formular sind noch nicht auf Deutsch verfügbar. Sie werden in der Standardsprache des Formulars angezeigt und mit „noch nicht übersetzt“ markiert.`,
      fr: `${untranslatedCount(schema, locale)} textes de ce formulaire ne sont pas encore disponibles en français. Ils s’affichent dans la langue par défaut du formulaire, avec la mention « pas encore traduit ».`,
    })}</p>}
    {["submitted", "under_review"].includes(submission.status) && <p>{translate(locale, { nl: "Ingediend is nog niet goedgekeurd.", en: "Submitted does not mean approved.", de: "Eingereicht bedeutet noch nicht genehmigt.", fr: "Soumis ne signifie pas approuvé." })}</p>}
    {!draft && submission.answers.length > 0 && <dl>{submission.answers.map(({ field_key, value }) => {
      const field = schema?.fields.find((item) => item.key === field_key);
      const rows = answerRows(value);
      return <div key={field_key}><dt>{label(field?.label_i18n, locale, schema?.default_locale ?? "nl", field_key)}</dt>
        <dd>{field && repeatedKeys.has(field.section_key) ? (rows.length ? <ol>{rows.map((row) => <li key={row.row_key}>{answerLabel(row.value, field, locale, schema?.default_locale ?? "nl")}</li>)}</ol> : "–")
          : answerLabel(value as Answer, field, locale, schema?.default_locale ?? "nl")}</dd></div>;
    })}</dl>}
    {draft && schema?.sections.map((section) => {
      const fields = schema.fields.filter((field) => field.section_key === section.key && (section.repeatable || visible.includes(field.key)));
      if (!fields.length) return null;
      const rowKeys = [...new Set(fields.flatMap((field) => answerRows(values[field.key]).map((row) => row.row_key)))];
      const rowSetEditable = fields.some((field) => writable(field, submission.role_key) &&
        (field.key in values || field.classification !== "sensitive")) &&
        !fields.some((field) => submission.redacted_fields.includes(field.key));
      return <fieldset key={section.key} disabled={pending}>
        <legend>{label(section.label_i18n, locale, schema.default_locale, section.key)}<Untranslated labels={section.label_i18n} locale={locale} fallback={schema.default_locale} /></legend>
        {section.repeatable ? <>
          <div id={"field-" + submission.id + "-" + section.key}>
            {rowKeys.map((rowKey, index) => <fieldset key={rowKey}>
              <legend>{translate(locale, { nl: "Rij", en: "Row", de: "Zeile", fr: "Ligne" })} {index + 1}</legend>
              {fields.filter((field) => visible.includes(field.key + "." + rowKey)).map((field) => <div
                key={field.key} id={"field-" + submission.id + "-" + field.key + "." + rowKey}>
                <FormInput field={field} value={answerRows(values[field.key]).find((row) => row.row_key === rowKey)?.value ?? null}
                  locale={locale} fallback={schema.default_locale} required={missing.includes(field.key + "." + rowKey)}
                  readOnly={!writable(field, submission.role_key)} redacted={submission.redacted_fields.includes(field.key)}
                  onAddressPending={(pending) => trackAddress(field.key + "." + rowKey, pending)}
                  onChange={(value) => edit(field.key, { rows: rowKeys.map((row_key) => ({
                    row_key, value: row_key === rowKey ? value : answerRows(values[field.key]).find((row) => row.row_key === row_key)?.value ?? null,
                  })) })}
                  onFile={(file) => attach(field, file, rowKey)} />
              </div>)}
              {rowSetEditable && <div className="workspace-actions">
                {[-1, 1].map((offset) => <button key={offset} type="button" disabled={index + offset < 0 || index + offset >= rowKeys.length}
                  onClick={() => {
                    const order = [...rowKeys];
                    [order[index], order[index + offset]] = [order[index + offset], order[index]];
                    changeRows(fields, order);
                  }}>{offset < 0 ? translate(locale, { nl: "Omhoog", en: "Move up", de: "Nach oben", fr: "Monter" }) : translate(locale, { nl: "Omlaag", en: "Move down", de: "Nach unten", fr: "Descendre" })}</button>)}
                <button type="button" onClick={() => changeRows(fields, rowKeys.filter((key) => key !== rowKey))}>{translate(locale, { nl: "Rij verwijderen", en: "Remove row", de: "Zeile entfernen", fr: "Supprimer la ligne" })}</button>
              </div>}
            </fieldset>)}
          </div>
          {rowSetEditable ? <button type="button" onClick={() => changeRows(fields, [...rowKeys, newRowKey()])}>{translate(locale, { nl: "Rij toevoegen", en: "Add row", de: "Zeile hinzufügen", fr: "Ajouter une ligne" })}</button>
            : <p>{translate(locale, { nl: "Rijen zijn beschermd of kunnen in deze sectie niet worden toegevoegd.", en: "Rows are protected or cannot be added in this section.", de: "Zeilen sind geschützt oder können hier nicht hinzugefügt werden.", fr: "Les lignes sont protégées ou ne peuvent pas être ajoutées ici." })}</p>}
        </>
          : fields.map((field) => <div key={field.key} id={"field-" + submission.id + "-" + field.key}>
            <FormInput field={field} value={(values[field.key] ?? null) as Answer} locale={locale} fallback={schema.default_locale}
              required={missing.includes(field.key)} redacted={submission.redacted_fields.includes(field.key)}
              readOnly={!writable(field, submission.role_key)}
              onAddressPending={(pending) => trackAddress(field.key, pending)}
              onChange={(value) => edit(field.key, value)} onFile={(file) => attach(field, file)} />
          </div>)}
      </fieldset>;
    })}
    {evidence.length > 0 && <ul className="kyc-evidence">{evidence.map((item) => <li key={item.id}>
      <strong>{label(schema?.fields.find((field) => field.key === item.field_key)?.label_i18n, locale, schema?.default_locale ?? "nl", item.field_key)}</strong> · {evidenceLabel(locale, item.processing_status)}{" "}
      <EvidenceStatus path={path + "/evidence/" + item.id} locale={locale} />
    </li>)}</ul>}
    {submission.reviews.length > 0 && <div className="kyc-reviews"><h4>{translate(locale, { nl: "Opmerkingen van de beoordelaar", en: "Reviewer feedback", de: "Rückmeldung der Prüfung", fr: "Retour de l’examinateur" })}</h4><ul>{submission.reviews.map((review) => <li key={review.id} className={review.decision === "needs_correction" ? "kyc-review-action" : undefined}>
      <strong>{statuses[locale][review.decision] ?? humanize(review.decision)}</strong> — {reviewReasons[review.reason_code] ? translate(locale, reviewReasons[review.reason_code]) : humanize(review.reason_code)}
      {review.field_keys.length > 0 && <> · {review.field_keys.map((key) => label(schema?.fields.find((field) => field.key === key.split(".")[0])?.label_i18n, locale, schema?.default_locale ?? "nl", key)).join(", ")}</>}
    </li>)}</ul></div>}
    {message && <p role="status">{message}</p>}
    {error !== undefined && <div><ApiState error={error} />
      {details.length > 0 && <ul aria-label={translate(locale, { nl: "Validatiefouten", en: "Validation errors", de: "Validierungsfehler", fr: "Erreurs de validation" })}>{details.map(([key, codes]) => {
        const [fieldKey, rowKey] = key.split(".");
        const field = schema?.fields.find((item) => item.key === fieldKey);
        const target = rowKey && repeatedKeys.has(field?.section_key ?? "") ? fieldKey + "." + rowKey : fieldKey;
        return <li key={key}><a href={"#field-" + submission.id + "-" + target}>
          {label(field?.label_i18n, locale, schema?.default_locale ?? "nl", key)}</a>: {codes.map((code) => validationText(code, field?.type, locale)).join(", ")}</li>;
      })}</ul>}
      {error instanceof ApiError && error.status === 409 && <button type="button" onClick={() => onChanged(submission.id)}>{translate(locale, { nl: "Laatste versie laden", en: "Load latest version", de: "Aktuelle Version laden", fr: "Charger la dernière version" })}</button>}
    </div>}
    <div className="workspace-actions">
      {draft && <>
        <button type="button" disabled={pending || !dirty} onClick={() => void run(async () => { await save(); })}>{translate(locale, { nl: "Concept opslaan", en: "Save draft", de: "Entwurf speichern", fr: "Enregistrer le brouillon" })}</button>
        <button type="button" disabled={pending || addressNeedsConfirmation} onClick={() => void run(async () => {
          const current = await save();
          await mutation(path + "/submit", "POST", { locale }, current);
          if (["buyer", "seller"].includes(submission.role_key)) await ensureOnboarding(submission.role_key, String(account.id));
          onChanged(submission.id);
        })}>{translate(locale, { nl: "Indienen ter beoordeling", en: "Submit for review", de: "Zur Prüfung einreichen", fr: "Soumettre pour examen" })}</button>
        {addressNeedsConfirmation && <small role="status">{translate(locale, { nl: "Bevestig of negeer de adreswijzigingen voordat u het formulier indient.", en: "Confirm or discard the address edits before submitting.", de: "Bestätigen oder verwerfen Sie die Adressänderungen vor dem Einreichen.", fr: "Confirmez ou annulez les modifications d’adresse avant de soumettre." })}</small>}
      </>}
      {(expired || submission.status === "needs_correction" || submission.status === "rejected") && <button type="button" disabled={pending} onClick={() => void run(async () => {
        const { data } = await mutation<Submission>(path + "/correct", "POST", { locale }, version);
        onChanged(data.id);
      })}>{expired ? translate(locale, { nl: "Opnieuw verifiëren", en: "Verify again", de: "Erneut prüfen", fr: "Vérifier à nouveau" }) : translate(locale, { nl: "Correctie starten", en: "Start correction", de: "Korrektur starten", fr: "Commencer la correction" })}</button>}
    </div>
  </div>;
}

function EvidenceStatus({ path, locale }: { path: string; locale: Locale }) {
  const [check, setCheck] = useState(false);
  const state = useApi<Evidence>(check ? path : null);
  return <><button type="button" onClick={() => { setCheck(true); state.reload(); }}>{translate(locale, { nl: "Scanstatus controleren", en: "Check scan status", de: "Prüfstatus anzeigen", fr: "Vérifier l’état du contrôle" })}</button>
    {check && <ApiState error={state.error} retry={state.reload}>{state.result && <span role="status">{evidenceLabel(locale, state.result.data.status)}</span>}</ApiState>}
  </>;
}

export function FormInput({ field, value, locale, fallback, required, redacted, readOnly, onChange, onFile, onAddressPending }: {
  field: Field; value: Answer; locale: Locale; fallback: string; required: boolean; redacted: boolean; readOnly: boolean;
  onChange: (value: Answer) => void; onFile: (file: File) => void; onAddressPending: (pending: boolean) => void;
}) {
  const name = label(field.label_i18n, locale, fallback, field.key);
  const nameLanguage = labelLanguage(field.label_i18n, locale, fallback);
  // Visual asterisk only; assistive technology hears "(required)" in the interface language.
  const shownName = <><span lang={nameLanguage && nameLanguage !== locale ? nameLanguage : undefined}>{name}</span><Untranslated labels={field.label_i18n} locale={locale} fallback={fallback} /></>;
  const title = required ? <>{shownName}<span aria-hidden="true"> *</span><span className="workspace-visually-hidden"> ({translate(locale, {nl: "verplicht", en: "required", de: "erforderlich", fr: "obligatoire"})})</span></> : shownName;
  const helpText = label(field.help_i18n, locale, fallback, "");
  const helpLanguage = labelLanguage(field.help_i18n, locale, fallback);
  const help = helpText && <><span lang={helpLanguage && helpLanguage !== locale ? helpLanguage : undefined}>{helpText}</span>{helpLanguage !== locale && <Untranslated labels={field.help_i18n} locale={locale} fallback={fallback} />}</>;
  const scalar = typeof value === "string" || typeof value === "number" ? value : "";
  const object = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const nl = locale === "nl";
  const optionText = (labels: Labels, key: string) => label(labels, locale, fallback, key) + (labels?.[locale] ? "" : " (" + translate(locale, { nl: "niet vertaald", en: "not translated", de: "nicht übersetzt", fr: "non traduit" }) + ")");
  if (field.type === "readonly_text" || readOnly) return <p>{title}{scalar !== "" && ": " + scalar}{help && <> — {help}</>}</p>;
  if (field.type === "boolean") return <label>{title}<Select value={value === null ? "" : String(value)} onChange={(event) => onChange(event.target.value ? event.target.value === "true" : null)}>
    <option value="">—</option><option value="true">{translate(locale, { nl: "Ja", en: "Yes", de: "Ja", fr: "Oui" })}</option><option value="false">{translate(locale, { nl: "Nee", en: "No", de: "Nein", fr: "Non" })}</option>
  </Select></label>;
  if (field.type === "consent") return <label className="workspace-checkbox"><input type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />{title}</label>;
  if (field.type === "single_select" || field.type === "multi_select") return <label>{title}
    {field.type === "multi_select" ? <select multiple value={Array.isArray(value) ? value : []}
      onChange={(event) => onChange(Array.from(event.target.selectedOptions, (option) => option.value))}>
      {field.options?.map((item) => <option key={item.key} value={item.key}>{optionText(item.label_i18n, item.key)}</option>)}
    </select> : <Select value={scalar} onChange={(event) => onChange(event.target.value || null)}>
      <option value="">—</option>{field.options?.map((item) => <option key={item.key} value={item.key}>{optionText(item.label_i18n, item.key)}</option>)}
    </Select>}
  </label>;
  if (field.type === "file" || field.type === "image") return <label>{title}<input type="file"
    accept={field.validation?.file_mimes?.join(",") || (field.type === "image" ? "image/jpeg,image/png,image/webp" : "application/pdf,image/jpeg,image/png,image/webp")}
    onChange={(event) => { const file = event.target.files?.[0]; if (file) onFile(file); event.target.value = ""; }} /></label>;
  if (field.type === "address") return <>
    <AddressMarinaPicker kind="address" title={name + (nameLanguage !== locale ? " (" + translate(locale, { nl: "niet vertaald", en: "not translated", de: "nicht übersetzt", fr: "non traduit" }) + ")" : "") + (required ? " *" : "")} locale={locale} value={object} onConfirm={onChange} onPendingChange={onAddressPending} />
    {help && <small>{help}</small>}
  </>;
  if (field.type === "money") return <fieldset><legend>{title}</legend>
    <label>{translate(locale, { nl: "Bedrag in centen", en: "Amount in minor units", de: "Betrag in Cent", fr: "Montant en centimes" })}<input type="number" step="1" value={String(object.amount_minor ?? "")}
      onChange={(event) => onChange(event.target.value === "" ? null : { amount_minor: event.target.valueAsNumber, currency: String(object.currency ?? "EUR") })} /></label>
    <label>{translate(locale, { nl: "Valuta", en: "Currency", de: "Währung", fr: "Devise" })}<input value={String(object.currency ?? "EUR")} maxLength={3}
      onChange={(event) => { if (typeof object.amount_minor === "number") onChange({ ...object, currency: event.target.value.toUpperCase() }); }} /></label>
  </fieldset>;
  const numeric = field.type === "number" || field.type === "integer";
  const inputType = numeric ? "number" : field.type === "phone" ? "tel" : ["date", "email"].includes(field.type) ? field.type : "text";
  return <label>{title}
    {field.type === "long_text" ? <textarea value={scalar} onChange={(event) => onChange(event.target.value || null)} />
      : <input type={inputType} value={scalar} step={numeric ? (field.type === "integer" ? 1 : "any") : undefined}
        maxLength={field.type === "country" ? 2 : undefined}
        onChange={(event) => {
          const text = event.target.value;
          onChange(!text ? null : numeric ? event.target.valueAsNumber : field.type === "country" ? text.toUpperCase() : text);
        }} />}
    {redacted && <small>{translate(locale, { nl: "Opgeslagen waarde is afgeschermd.", en: "The saved value is protected.", de: "Der gespeicherte Wert ist geschützt.", fr: "La valeur enregistrée est protégée." })}</small>}
    {help && <small>{help}</small>}
  </label>;
}
