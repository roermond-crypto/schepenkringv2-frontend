"use client";

import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useEffect, useState, type FormEvent } from "react";
import { mutation, signedApiPath } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { useLocale } from "./locale-context";
import { KycResearch } from "./kyc-research";
import { AdminStatus } from "./admin-module";
import { intlLocale, translator, type Locale } from "../i18n";
import { humanize, term } from "../i18n-terms";

type Subject = { subject_type?: "user" | "organization" | "yacht"; subject_id?: string };
type QueueItem = Subject & { submission_id: string; role_key: string; status: string; submitted_at: string | null };
type Review = QueueItem & {
  version: number;
  reviewer_id: number | string | null;
  schema?: { fields: { key: string; label_i18n?: Record<string, string> }[] };
  answers: { field_key: string; value: unknown }[];
  evidence: { id: string; field_key: string; row_key?: string; status: string }[];
  reviews: { id: string; decision: string; reason_code: string; field_keys: string[]; reviewed_at: string }[];
};
type CompanyReview = { decision: string; reason: string; expires_at: string | null; created_at: string } | null;

const reasons = {
  verified: { nl: "Geverifieerd", en: "Verified", de: "Verifiziert" },
  missing_information: { nl: "Informatie ontbreekt", en: "Missing information", de: "Fehlende Angaben" },
  document_unreadable: { nl: "Document onleesbaar", en: "Document unreadable", de: "Dokument unleserlich" },
  information_mismatch: { nl: "Gegevens komen niet overeen", en: "Information mismatch", de: "Angaben stimmen nicht überein" },
  not_eligible: { nl: "Komt niet in aanmerking", en: "Not eligible", de: "Nicht berechtigt" },
} as const;

/** Who an application is about: a person (personal KYC) or a company (KYB). */
function subjectLabel(locale: Locale, item: Subject) {
  const t = translator(locale);
  return item.subject_type === "organization" ? t({ nl: "Bedrijf", en: "Company", de: "Unternehmen" }) : t({ nl: "Persoon", en: "Person", de: "Person" });
}

export function KycReviews() {
  const locale = useLocale();
  const t = translator(locale);
  const route=useResourcePage("forms/reviews");
  const selected=route.id;
  const setSelected=(value?:string)=>{if(value)route.open(value);};
  useEffect(() => { const id = new URLSearchParams(window.location.search).get("submission"); if (!selected && id && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id)) route.saved(id); }, []);
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page), per_page: "25" });
  if (role) params.set("role", role);
  if (status) params.set("status", status);
  const list = useApi<QueueItem[]>("/kyc/reviews?" + params);
  const detail = useApi<Review>(selected ? "/kyc/reviews/" + selected : null);
  const date = new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short", year: "numeric" });

  if(selected) return <ResourcePage title={t({ nl: "KYC-beoordeling", en: "KYC review", de: "KYC-Prüfung" })} back={route.href()} edit={!route.editing ? route.href(selected,true) : undefined}><ApiState error={detail.error} retry={detail.reload}>{detail.result && <ReviewDetails key={selected+":"+detail.result.data.version} review={detail.result.data} editable={route.editing} reload={detail.reload}/>}</ApiState></ResourcePage>;
  return <>
    <section className="workspace-panel">
      <FilterPanel><div className="workspace-actions">
        <label>{t({ nl: "Rol", en: "Role", de: "Rolle" })} <select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); setSelected(undefined); }}>
          <option value="">{t({ nl: "Alle", en: "All", de: "Alle" })}</option><option value="buyer">{term(locale, "role", "buyer")}</option><option value="seller">{term(locale, "role", "seller")}</option>
        </select></label>
        <label>Status <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setSelected(undefined); }}>
          <option value="">{t({ nl: "Open (ingediend of in beoordeling)", en: "Open (submitted or under review)", de: "Offen (eingereicht oder in Prüfung)" })}</option>
          {["submitted", "under_review", "needs_correction", "approved", "rejected"].map(value => <option key={value} value={value}><StatusText value={value} locale={locale} /></option>)}
        </select></label>
      </div></FilterPanel>
      <ApiState error={list.error} retry={list.reload}>
        {list.result && <>
          {list.result.data.length ? <div className="workspace-table"><table>
            <thead><tr><th>{t({ nl: "Aanvraag", en: "Submission", de: "Antrag" })}</th><th>{t({ nl: "Over", en: "About", de: "Betrifft" })}</th><th>{t({ nl: "Rol", en: "Role", de: "Rolle" })}</th><th>Status</th><th>{t({ nl: "Ingediend", en: "Submitted", de: "Eingereicht" })}</th></tr></thead>
            <tbody>{list.result.data.map((item) => <tr key={item.submission_id}>
              <td><Link href={route.href(item.submission_id)}>#{item.submission_id.slice(-8)}</Link></td>
              <td>{subjectLabel(locale, item)}</td>
              <td>{term(locale, "role", item.role_key)}</td><td><AdminStatus value={item.status} /></td>
              <td>{item.submitted_at ? date.format(new Date(item.submitted_at)) : "–"}</td>
            </tr>)}</tbody>
          </table></div> : <p>{t({ nl: "Geen aanvragen gevonden.", en: "No reviews match.", de: "Keine Anträge gefunden." })}</p>}
          <div className="workspace-actions">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t({ nl: "Vorige pagina", en: "Previous page", de: "Vorherige Seite" })}</button>
            <span>{t({ nl: "Pagina", en: "Page", de: "Seite" })} {page}</span>
            <button type="button" disabled={page >= (list.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t({ nl: "Volgende pagina", en: "Next page", de: "Nächste Seite" })}</button>
          </div>
        </>}
      </ApiState>
    </section>
  </>;
}

function StatusText({ value, locale }: { value: string; locale: Locale }) {
  const t = translator(locale);
  const labels: Record<string, string> = {
    submitted: t({ nl: "Ingediend", en: "Submitted", de: "Eingereicht" }), under_review: t({ nl: "In beoordeling", en: "Under review", de: "In Prüfung" }),
    needs_correction: t({ nl: "Correctie nodig", en: "Needs correction", de: "Korrektur nötig" }), approved: t({ nl: "Goedgekeurd", en: "Approved", de: "Genehmigt" }),
    rejected: t({ nl: "Afgewezen", en: "Rejected", de: "Abgelehnt" }),
  };
  return <>{labels[value] ?? humanize(value)}</>;
}

function ReviewDetails({ review, reload, editable=true }: { review: Review; reload: () => void; editable?: boolean }) {
  const locale = useLocale();
  const t = translator(locale);
  const { account } = useSession();
  const [revealed, setRevealed] = useState<Review>();
  const [decision, setDecision] = useState("approved");
  const [pending, setPending] = useState(false);
  const [dirty,setDirty]=useState(false);
  useUnsavedChanges(dirty, locale === "nl");
  const [error, setError] = useState<unknown>();
  const company = review.subject_type === "organization" && !!review.subject_id;
  const path = "/kyc/reviews/" + review.submission_id;
  // Company (KYB) applications are decided through the organization seller verification, not personal KYC.
  const companyPath = company ? `/organizations/${encodeURIComponent(review.subject_id!)}/seller-verification` : null;
  const companyState = useApi<{ organization_id: string; review: CompanyReview }>(companyPath ? companyPath + "?submission_id=" + encodeURIComponent(review.submission_id) : null);
  const label = (key: string) => {
    const labels = review.schema?.fields.find((field) => field.key === key)?.label_i18n;
    return labels?.[locale] ?? labels?.nl ?? labels?.en ?? humanize(key);
  };
  const canDecide = company ? ["submitted", "approved"].includes(review.status) : review.status === "under_review" && String(review.reviewer_id) === account.id;
  const evidenceNotReady = review.evidence.some(item => item.status !== "ready");
  const canReadSensitive = account.capabilities.includes("kyc.sensitive.read") || account.roles.some(({ key }) => key === "super_admin");
  const date = new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short", year: "numeric" });
  const maxExpiry = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);

  async function act(operation: () => Promise<void>) {
    setPending(true);
    setError(undefined);
    try { await operation(); }
    catch (failure) { setError(failure); }
    finally { setPending(false); }
  }

  function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void act(async () => {
      const expires = String(form.get("expires") ?? "");
      const expiresAt = expires ? new Date(expires).toISOString().replace(/\.\d{3}Z$/, "Z") : undefined;
      if (companyPath) {
        await mutation(companyPath, "POST", {
          submission_id: review.submission_id, decision, reason: String(form.get("reason") ?? ""), ...(decision === "approved" && expiresAt ? { expires_at: expiresAt } : {}),
        }, review.version);
        companyState.reload();
      } else {
        await mutation(path + "/decision", "POST", {
          decision, expected_version: review.version, reason_code: form.get("reason"),
          ...(form.get("notes") ? { notes: form.get("notes") } : {}),
          ...(decision === "needs_correction" ? { field_keys: form.getAll("field_keys") } : {}),
          ...(expiresAt ? { expires_at: expiresAt } : {}),
        }, review.version);
      }
      setDirty(false);reload();
    });
  }

  const companyReview = companyState.result?.data.review;
  return <section className="workspace-panel">
    <h2>{t({ nl: "Beoordelingsdetails", en: "Review details", de: "Prüfungsdetails" })}</h2>
    <p>{subjectLabel(locale, review)} · {term(locale, "role", review.role_key)} · <AdminStatus value={review.status} /> · {t({ nl: "versie", en: "revision", de: "Version" })} {review.version}</p>
    {company && <div className="ns-company-review" role="status">
      <strong>{t({ nl: "Bedrijfsverificatie (KYB)", en: "Company verification (KYB)", de: "Unternehmensprüfung (KYB)" })}</strong>
      <span>{companyReview ? <><AdminStatus value={companyReview.decision} /> · {companyReview.reason}{companyReview.expires_at && <> · {t({ nl: "geldig tot", en: "valid until", de: "gültig bis" })} {date.format(new Date(companyReview.expires_at))}</>}</>
        : t({ nl: "Nog geen besluit over dit bedrijf.", en: "No decision for this company yet.", de: "Noch keine Entscheidung zu diesem Unternehmen." })}</span>
    </div>}
    <h3>{t({ nl: "Antwoorden", en: "Answers", de: "Antworten" })}</h3>
    {(revealed ?? review).answers.length ? <dl>{(revealed ?? review).answers.map(({ field_key, value }) =>
      <div key={field_key}><dt>{label(field_key)}</dt><dd>{typeof value === "string" ? value : JSON.stringify(value)}</dd></div>)}</dl> : <p>{t({ nl: "Geen leesbare antwoorden.", en: "No readable answers.", de: "Keine lesbaren Antworten." })}</p>}
    {canReadSensitive && !company && <div className="workspace-actions">
      {revealed ? <button type="button" onClick={() => setRevealed(undefined)}>{t({ nl: "Gevoelige antwoorden verbergen", en: "Hide sensitive answers", de: "Sensible Antworten ausblenden" })}</button>
        : <button type="button" disabled={pending} onClick={() => void act(async () => {
          const { data } = await mutation<Review>(path + "/sensitive-read", "POST", { reason_code: "kyc_review" });
          setRevealed(data);
        })}>{t({ nl: "Tonen voor KYC-beoordeling", en: "Reveal for KYC review", de: "Für KYC-Prüfung anzeigen" })}</button>}
    </div>}
    <h3>{t({ nl: "Bewijsstukken", en: "Evidence", de: "Nachweise" })}</h3>
    {review.evidence.length ? <ul>{review.evidence.map((item) =>
      <li key={item.id}>{label(item.field_key)}{item.row_key && " · " + t({ nl: "Regel", en: "Row", de: "Zeile" }) + " " + item.row_key} · <AdminStatus value={item.status} />{" "}
        {canReadSensitive && item.status === "ready" && <button type="button" disabled={pending} onClick={() => void act(async () => {
          const evidencePath = path + "/evidence/" + item.id;
          const { data } = await mutation<{ download_url: string }>(evidencePath + "/download-intents", "POST", { reason_code: "kyc_review" });
          const link = document.createElement("a");
          link.href = signedApiPath(data.download_url, evidencePath + "/download");
          link.click();
        })}>{t({ nl: "Downloaden voor beoordeling", en: "Download for review", de: "Zur Prüfung herunterladen" })}</button>}
      </li>)}</ul> : <p>{t({ nl: "Geen bewijsstukken toegevoegd.", en: "No evidence attached.", de: "Keine Nachweise angehängt." })}</p>}
    {review.reviews.length > 0 && <><h3>{t({ nl: "Besluitgeschiedenis", en: "Decision history", de: "Entscheidungsverlauf" })}</h3><ul>{review.reviews.map((item) => <li key={item.id}>
      <AdminStatus value={item.decision} /> · {item.reason_code in reasons ? t(reasons[item.reason_code as keyof typeof reasons]) : humanize(item.reason_code)} · {date.format(new Date(item.reviewed_at))}
    </li>)}</ul></>}
    {editable && !company && review.status === "submitted" && <button type="button" disabled={pending} onClick={() => void act(async () => {
      await mutation(path + "/claim", "POST", {}, review.version);
      reload();
    })}>{t({ nl: "Beoordeling oppakken", en: "Claim review", de: "Prüfung übernehmen" })}</button>}
    {editable && canDecide && <form className="workspace-fields" onSubmit={decide} onChange={()=>setDirty(true)}>
      <label>{t({ nl: "Besluit", en: "Decision", de: "Entscheidung" })} <select value={decision} onChange={(event) => setDecision(event.target.value)}>
        <option value="approved">{t({ nl: "Goedkeuren", en: "Approve", de: "Genehmigen" })}</option>
        {!company && <option value="needs_correction">{t({ nl: "Correctie vragen", en: "Request correction", de: "Korrektur anfordern" })}</option>}
        <option value="rejected">{t({ nl: "Afwijzen", en: "Reject", de: "Ablehnen" })}</option>
      </select></label>
      {company ? <label>{t({ nl: "Toelichting", en: "Reason", de: "Begründung" })}<input name="reason" required minLength={5} maxLength={500} pattern="[^<>]*" /></label>
        : <label>{t({ nl: "Reden", en: "Reason", de: "Grund" })} <select name="reason" key={decision} required>
          {decision === "approved" ? <option value="verified">{t(reasons.verified)}</option>
            : (["missing_information", "document_unreadable", "information_mismatch", "not_eligible"] as const).map((reason) => <option value={reason} key={reason}>{t(reasons[reason])}</option>)}
        </select></label>}
      {!company && decision === "needs_correction" && review.schema && <fieldset><legend>{t({ nl: "Te corrigeren velden", en: "Fields to correct", de: "Zu korrigierende Felder" })}</legend>
        {review.schema.fields.map((field) => <label className="workspace-checkbox" key={field.key}><input type="checkbox" name="field_keys" value={field.key} />{label(field.key)}</label>)}
      </fieldset>}
      {decision === "approved" && (company
        ? <label>{t({ nl: "Geldig tot (verplicht, max. 1 jaar)", en: "Valid until (required, max. 1 year)", de: "Gültig bis (erforderlich, max. 1 Jahr)" })}<input name="expires" type="date" required min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} max={maxExpiry} /></label>
        : <label>{t({ nl: "Vervaldatum (optioneel, lokale tijd)", en: "Expiry (optional, local time)", de: "Ablaufdatum (optional, Ortszeit)" })}<input name="expires" type="datetime-local" /></label>)}
      {!company && <label>{t({ nl: "Privénotities (optioneel)", en: "Private notes (optional)", de: "Interne Notizen (optional)" })}<textarea name="notes" maxLength={4000} /></label>}
      {evidenceNotReady && decision === "approved" && <p role="status">{t({ nl: "Goedkeuren kan pas als alle bewijsstukken zijn gecontroleerd.", en: "Approval is blocked until all evidence scans are ready.", de: "Die Genehmigung ist erst möglich, wenn alle Nachweise geprüft sind." })}</p>}
      <button disabled={pending || (decision === "approved" && evidenceNotReady)}>{t({ nl: "Besluit vastleggen", en: "Record decision", de: "Entscheidung speichern" })}</button>
    </form>}
    {error !== undefined && <ApiState error={error} retry={reload} />}
    {!company && <KycResearch submissionId={review.submission_id} />}
  </section>;
}
