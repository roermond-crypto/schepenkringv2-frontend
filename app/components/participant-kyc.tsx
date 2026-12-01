"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, errorMessage, mutation, uploadEvidence } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { AddressMarinaPicker, type AddressAnswer } from "./address-marina-picker";
import { useSession } from "./session-workspace";
import type { Locale } from "../i18n";
import { translate } from "../i18n";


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

function answerLabel(value: Answer) {
  if (value === null) return "–";
  return typeof value === "string" ? value : JSON.stringify(value);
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

const statuses: Record<"nl" | "en" | "de", Record<string, string>> & { fr?: Record<string, string> } = {
  de: { not_started: "Nicht begonnen", in_progress: "In Bearbeitung", submitted: "Eingereicht", under_review: "In Prüfung", needs_correction: "Korrektur erforderlich", approved: "Genehmigt", rejected: "Abgelehnt", expired: "Abgelaufen", draft: "Entwurf", withdrawn: "Zurückgezogen" },
  en: { not_started: "Not started", in_progress: "In progress", submitted: "Submitted", under_review: "Under review", needs_correction: "Action required", approved: "Approved", rejected: "Rejected", expired: "Expired", draft: "Draft", withdrawn: "Withdrawn" },
  nl: { not_started: "Niet gestart", in_progress: "Bezig", submitted: "Ingediend", under_review: "In beoordeling", needs_correction: "Actie vereist", approved: "Goedgekeurd", rejected: "Afgewezen", expired: "Verlopen", draft: "Concept", withdrawn: "Ingetrokken" },
};

export function ParticipantKyc({ locale: initialLocale }: { locale: Locale }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const { activeRole } = useSession();
  const roles = activeRole?.key === "buyer" || activeRole?.key === "seller" ? [activeRole.key] : [];
  return <><section className="workspace-panel"><label>{locale === "de" ? "Sprache" : locale === "nl" ? "Taal" : "Language"}<select value={locale} onChange={event => setLocale(event.target.value as Locale)}><option value="nl">Nederlands</option><option value="en">English</option><option value="de">Deutsch</option></select></label><h1>{locale === "nl" ? "Identiteitscontrole" : locale === "de" ? "Identitätsprüfung" : "Identity verification"}</h1>
    {!roles.length && <p>{locale === "nl" ? "Geen kopers- of verkopersrol beschikbaar." : locale === "de" ? "Keine Käufer- oder Verkäuferrolle verfügbar." : "No Buyer or Seller role is available."}</p>}
  </section>{roles.map((role) => <RoleKyc key={role} role={role} locale={locale} />)}</>;
}

function RoleKyc({ role, locale }: { role: string; locale: Locale }) {
  const { account } = useSession();
  const status = useApi<KycStatus>("/kyc/status?role=" + role);
  const [selected, setSelected] = useState<string>();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<unknown>();
  const submission = useApi<Submission>(selected ? "/form-submissions/" + selected : null);
  const profile = status.result?.data;
  const nl = locale === "nl";
  const roleLabel = role === "buyer" ? (nl ? "Koper" : locale === "de" ? "Käufer" : "Buyer") : (nl ? "Verkoper" : locale === "de" ? "Verkäufer" : "Seller");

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

  return <section className="workspace-panel">
    <h2>{roleLabel}</h2>
    <ApiState error={status.error} retry={status.reload}>
      {profile && <>
        <p>{statuses[locale === "fr" ? "en" : locale][profile.status] ?? profile.status}</p>
        {profile.expires_at && <p>{nl ? "Geldig tot" : locale === "de" ? "Gültig bis" : "Expires"} {new Date(profile.expires_at).toLocaleDateString(locale)}</p>}
        {profile.submission_id ? <button type="button" onClick={() => selected ? setSelected(undefined) : setSelected(profile.submission_id ?? undefined)}>
          {selected ? (nl ? "Sluiten" : locale === "de" ? "Schließen" : "Close") : (nl ? "Aanvraag openen" : locale === "de" ? "Antrag öffnen" : "Open submission")}
        </button> : profile.available_form_id ? <button type="button" disabled={starting} onClick={() => void start(profile.available_form_id!)}>
          {nl ? "Aanvraag starten" : locale === "de" ? "Antrag starten" : "Start submission"}
        </button> : <p>{nl ? "Er is geen gepubliceerd formulier beschikbaar." : locale === "de" ? "Für diese Rolle ist kein veröffentlichtes Formular verfügbar." : "No published form is available for this role."}</p>}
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
  const { revision } = useSession();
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
    const answers = Object.entries({ ...changes, ...additional }).map(([field_key, value]) => ({ field_key, value }));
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
    setMessage(nl ? "Concept opgeslagen." : locale === "de" ? "Entwurf gespeichert." : "Draft saved.");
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
        throw new ApiError(422, "INVALID_FILE", nl ? "Dit bestandstype of deze grootte is niet toegestaan." : locale === "de" ? "Dieser Dateityp oder diese Dateigröße ist nicht erlaubt." : "This file type or size is not allowed.");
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
      setMessage(nl ? "Bestand ontvangen. De scan is aangevraagd." : locale === "de" ? "Datei empfangen. Die Prüfung wurde angefordert." : "File received. The scan has been queued.");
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

  return <div className="workspace-fields">
    <h3>{expired ? statuses[locale === "fr" ? "en" : locale].expired : statuses[locale === "fr" ? "en" : locale][submission.status] ?? submission.status}</h3>
    {draft && <p role="status">{nl ? "Nog verplichte velden" : locale === "de" ? "Noch erforderliche Felder" : "Required fields remaining"}: {missing.length} · {dirty ? (nl ? "Niet-opgeslagen wijzigingen" : locale === "de" ? "Ungespeicherte Änderungen" : "Unsaved changes") : (nl ? "Opgeslagen" : locale === "de" ? "Gespeichert" : "Saved")}</p>}
    {!online && <p role="alert">{nl ? "U bent offline. Automatisch opslaan is niet beschikbaar. Open het laatst opgeslagen concept nadat u opnieuw verbinding hebt gemaakt." : locale === "de" ? "Sie sind offline. Automatisches Speichern ist nicht verfügbar. Öffnen Sie den zuletzt gespeicherten Entwurf nach dem Verbinden." : "You are offline. Autosave is unavailable. Reconnect and reopen your last saved draft."}</p>}
    {["submitted", "under_review"].includes(submission.status) && <p>{nl ? "Ingediend is nog niet goedgekeurd." : locale === "de" ? "Eingereicht bedeutet noch nicht genehmigt." : "Submitted does not mean approved."}</p>}
    {!draft && submission.answers.length > 0 && <dl>{submission.answers.map(({ field_key, value }) => {
      const field = schema?.fields.find((item) => item.key === field_key);
      const rows = answerRows(value);
      return <div key={field_key}><dt>{label(field?.label_i18n, locale, schema?.default_locale ?? "nl", field_key)}</dt>
        <dd>{field && repeatedKeys.has(field.section_key) ? (rows.length ? <ol>{rows.map((row) => <li key={row.row_key}>{answerLabel(row.value)}</li>)}</ol> : "–")
          : answerLabel(value as Answer)}</dd></div>;
    })}</dl>}
    {draft && schema?.sections.map((section) => {
      const fields = schema.fields.filter((field) => field.section_key === section.key && (section.repeatable || visible.includes(field.key)));
      if (!fields.length) return null;
      const rowKeys = [...new Set(fields.flatMap((field) => answerRows(values[field.key]).map((row) => row.row_key)))];
      const rowSetEditable = fields.some((field) => writable(field, submission.role_key) &&
        (field.key in values || field.classification !== "sensitive")) &&
        !fields.some((field) => submission.redacted_fields.includes(field.key));
      return <fieldset key={section.key} disabled={pending}>
        <legend>{label(section.label_i18n, locale, schema.default_locale, section.key)}</legend>
        {section.repeatable ? <>
          <div id={"field-" + submission.id + "-" + section.key}>
            {rowKeys.map((rowKey, index) => <fieldset key={rowKey}>
              <legend>{nl ? "Rij" : locale === "de" ? "Zeile" : "Row"} {index + 1}</legend>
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
                  }}>{offset < 0 ? (nl ? "Omhoog" : locale === "de" ? "Nach oben" : "Move up") : (nl ? "Omlaag" : locale === "de" ? "Nach unten" : "Move down")}</button>)}
                <button type="button" onClick={() => changeRows(fields, rowKeys.filter((key) => key !== rowKey))}>{nl ? "Rij verwijderen" : locale === "de" ? "Zeile entfernen" : "Remove row"}</button>
              </div>}
            </fieldset>)}
          </div>
          {rowSetEditable ? <button type="button" onClick={() => changeRows(fields, [...rowKeys, newRowKey()])}>{nl ? "Rij toevoegen" : locale === "de" ? "Zeile hinzufügen" : "Add row"}</button>
            : <p>{nl ? "Rijen zijn beschermd of kunnen in deze sectie niet worden toegevoegd." : locale === "de" ? "Zeilen sind geschützt oder können hier nicht hinzugefügt werden." : "Rows are protected or cannot be added in this section."}</p>}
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
    {evidence.length > 0 && <ul>{evidence.map((item) => <li key={item.id}>
      {item.field_key.replaceAll("_", " ")} · {item.processing_status.replaceAll("_", " ")}{" "}
      <EvidenceStatus path={path + "/evidence/" + item.id} locale={locale} />
    </li>)}</ul>}
    {submission.reviews.length > 0 && <ul>{submission.reviews.map((review) => <li key={review.id}>
      {statuses[locale === "fr" ? "en" : locale][review.decision] ?? review.decision} · {review.reason_code.replaceAll("_", " ")}
      {review.field_keys.length > 0 && " · " + review.field_keys.join(", ")}
    </li>)}</ul>}
    {message && <p role="status">{message}</p>}
    {error !== undefined && <div><ApiState error={error} />
      {details.length > 0 && <ul aria-label={nl ? "Validatiefouten" : locale === "de" ? "Validierungsfehler" : "Validation errors"}>{details.map(([key, codes]) => {
        const [fieldKey, rowKey] = key.split(".");
        const field = schema?.fields.find((item) => item.key === fieldKey);
        const target = rowKey && repeatedKeys.has(field?.section_key ?? "") ? fieldKey + "." + rowKey : fieldKey;
        return <li key={key}><a href={"#field-" + submission.id + "-" + target}>
          {label(field?.label_i18n, locale, schema?.default_locale ?? "nl", key)}</a>: {codes.join(", ")}</li>;
      })}</ul>}
      {error instanceof ApiError && error.status === 409 && <button type="button" onClick={() => onChanged(submission.id)}>{nl ? "Laatste versie laden" : locale === "de" ? "Aktuelle Version laden" : "Load latest version"}</button>}
    </div>}
    <div className="workspace-actions">
      {draft && <>
        <button type="button" disabled={pending || !dirty} onClick={() => void run(async () => { await save(); })}>{nl ? "Concept opslaan" : locale === "de" ? "Entwurf speichern" : "Save draft"}</button>
        <button type="button" disabled={pending || addressNeedsConfirmation} onClick={() => void run(async () => {
          const current = await save();
          await mutation(path + "/submit", "POST", { locale }, current);
          onChanged(submission.id);
        })}>{nl ? "Indienen ter beoordeling" : locale === "de" ? "Zur Prüfung einreichen" : "Submit for review"}</button>
        {addressNeedsConfirmation && <small role="status">{nl ? "Bevestig of negeer de adreswijzigingen voordat u het formulier indient." : locale === "de" ? "Bestätigen oder verwerfen Sie die Adressänderungen vor dem Einreichen." : "Confirm or discard the address edits before submitting."}</small>}
      </>}
      {(expired || submission.status === "needs_correction" || submission.status === "rejected") && <button type="button" disabled={pending} onClick={() => void run(async () => {
        const { data } = await mutation<Submission>(path + "/correct", "POST", { locale }, version);
        onChanged(data.id);
      })}>{expired ? (nl ? "Opnieuw verifiëren" : locale === "de" ? "Erneut prüfen" : "Verify again") : (nl ? "Correctie starten" : locale === "de" ? "Korrektur starten" : "Start correction")}</button>}
    </div>
  </div>;
}

function EvidenceStatus({ path, locale }: { path: string; locale: Locale }) {
  const [check, setCheck] = useState(false);
  const state = useApi<Evidence>(check ? path : null);
  return <><button type="button" onClick={() => { setCheck(true); state.reload(); }}>{locale === "nl" ? "Scanstatus controleren" : locale === "de" ? "Prüfstatus anzeigen" : "Check scan status"}</button>
    {check && <ApiState error={state.error} retry={state.reload}>{state.result && <span role="status">{state.result.data.status.replaceAll("_", " ")}</span>}</ApiState>}
  </>;
}

export function FormInput({ field, value, locale, fallback, required, redacted, readOnly, onChange, onFile, onAddressPending }: {
  field: Field; value: Answer; locale: Locale; fallback: string; required: boolean; redacted: boolean; readOnly: boolean;
  onChange: (value: Answer) => void; onFile: (file: File) => void; onAddressPending: (pending: boolean) => void;
}) {
  const name = label(field.label_i18n, locale, fallback, field.key);
  // Visual asterisk only; assistive technology hears "(required)" in the interface language.
  const title = required ? <>{name}<span aria-hidden="true"> *</span><span className="workspace-visually-hidden"> ({translate(locale, {nl: "verplicht", en: "required", de: "erforderlich"})})</span></> : name;
  const help = label(field.help_i18n, locale, fallback, "");
  const scalar = typeof value === "string" || typeof value === "number" ? value : "";
  const object = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const nl = locale === "nl";
  if (field.type === "readonly_text" || readOnly) return <p>{title}{scalar !== "" && ": " + scalar}{help && " — " + help}</p>;
  if (field.type === "boolean") return <label>{title}<select value={value === null ? "" : String(value)} onChange={(event) => onChange(event.target.value ? event.target.value === "true" : null)}>
    <option value="">—</option><option value="true">{nl ? "Ja" : locale === "de" ? "Ja" : "Yes"}</option><option value="false">{nl ? "Nee" : locale === "de" ? "Nein" : "No"}</option>
  </select></label>;
  if (field.type === "consent") return <label className="workspace-checkbox"><input type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />{title}</label>;
  if (field.type === "single_select" || field.type === "multi_select") return <label>{title}
    {field.type === "multi_select" ? <select multiple value={Array.isArray(value) ? value : []}
      onChange={(event) => onChange(Array.from(event.target.selectedOptions, (option) => option.value))}>
      {field.options?.map((item) => <option key={item.key} value={item.key}>{label(item.label_i18n, locale, fallback, item.key)}</option>)}
    </select> : <select value={scalar} onChange={(event) => onChange(event.target.value || null)}>
      <option value="">—</option>{field.options?.map((item) => <option key={item.key} value={item.key}>{label(item.label_i18n, locale, fallback, item.key)}</option>)}
    </select>}
  </label>;
  if (field.type === "file" || field.type === "image") return <label>{title}<input type="file"
    accept={field.validation?.file_mimes?.join(",") || (field.type === "image" ? "image/jpeg,image/png,image/webp" : "application/pdf,image/jpeg,image/png,image/webp")}
    onChange={(event) => { const file = event.target.files?.[0]; if (file) onFile(file); event.target.value = ""; }} /></label>;
  if (field.type === "address") return <>
    <AddressMarinaPicker kind="address" title={name + (required ? " *" : "")} locale={locale} value={object} onConfirm={onChange} onPendingChange={onAddressPending} />
    {help && <small>{help}</small>}
  </>;
  if (field.type === "money") return <fieldset><legend>{title}</legend>
    <label>{nl ? "Bedrag in centen" : locale === "de" ? "Betrag in Cent" : "Amount in minor units"}<input type="number" step="1" value={String(object.amount_minor ?? "")}
      onChange={(event) => onChange(event.target.value === "" ? null : { amount_minor: event.target.valueAsNumber, currency: String(object.currency ?? "EUR") })} /></label>
    <label>{nl ? "Valuta" : locale === "de" ? "Währung" : "Currency"}<input value={String(object.currency ?? "EUR")} maxLength={3}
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
    {redacted && <small>{nl ? "Opgeslagen waarde is afgeschermd." : locale === "de" ? "Der gespeicherte Wert ist geschützt." : "The saved value is protected."}</small>}
    {help && <small>{help}</small>}
  </label>;
}
