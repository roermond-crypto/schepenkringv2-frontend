"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useEffect, useState, type FormEvent } from "react";
import { mutation, signedApiPath } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { answerLabel } from "./participant-kyc";
import { useLocale } from "./locale-context";
import { KycResearch } from "./kyc-research";
import { AdminStatus } from "./admin-module";
import { intlLocale, translator, type Locale } from "../i18n";
import { humanize, statusLabel, term } from "../i18n-terms";
import { BadgeCheck, Building2, ChevronRight, Clock, Download, FileCheck2, Lock, ShieldAlert, ShieldCheck, User, XCircle, PencilLine, CheckCircle2 } from "lucide-react";
import { Avatar, EmptyState, Skeleton, StatusBadge, statusTone } from "./ui";
import "../admin-center.css";

type Subject = { subject_type?: "user" | "organization" | "yacht"; subject_id?: string };
type QueueItem = Subject & { submission_id: string; role_key: string; status: string; submitted_at: string | null };
type Review = QueueItem & {
  version: number;
  reviewer_id: number | string | null;
  schema?: { fields: { key: string; label_i18n?: Record<string, string>; options?: { key: string; label_i18n: Record<string, string> }[] }[] };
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
  return item.subject_type === "organization" ? t({ nl: "Bedrijf", en: "Company", de: "Unternehmen", fr: "Entreprise" }) : t({ nl: "Persoon", en: "Person", de: "Person", fr: "Personne" });
}

/** "3 days ago" in the interface language. */
function ago(locale: Locale, iso: string | null) {
  if (!iso) return "–";
  const minutes = Math.round((Date.parse(iso) - Date.now()) / 60000), format = new Intl.RelativeTimeFormat(intlLocale[locale], { numeric: "auto" });
  if (Math.abs(minutes) < 60) return format.format(minutes, "minute");
  if (Math.abs(minutes) < 1440) return format.format(Math.round(minutes / 60), "hour");
  return format.format(Math.round(minutes / 1440), "day");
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
    <section>
      <div className="ag-toolbar" style={{ marginBottom: 14 }}>
        <nav className="ag-seg" aria-label={t({ nl: "Status", en: "Status", de: "Status", fr: "Statut" })}>{["", "submitted", "under_review", "needs_correction", "approved", "rejected"].map(value => <button key={value || "open"} type="button" aria-pressed={status === value} onClick={() => { setStatus(value); setPage(1); }}>{value ? <StatusText value={value} locale={locale} /> : t({ nl: "Open", en: "Open", de: "Offen", fr: "Ouvertes" })}</button>)}</nav>
        <Select className="ag-select" value={role} aria-label={t({ nl: "Rol", en: "Role", de: "Rolle", fr: "Rôle" })} onChange={(event) => { setRole(event.target.value); setPage(1); }}>
          <option value="">{t({ nl: "Alle rollen", en: "All roles", de: "Alle Rollen", fr: "Tous les rôles" })}</option><option value="buyer">{term(locale, "role", "buyer")}</option><option value="seller">{term(locale, "role", "seller")}</option>
        </Select>
      </div>
      <ApiState error={list.error} retry={list.reload}>
        {!list.result && !list.error && <Skeleton rows={4} height={48} />}
        {list.result && <>
          {list.result.data.length ? <div className="ag-list" style={{ ["--ag-cols" as string]: "minmax(0,2fr) minmax(0,1fr) minmax(0,1fr) 150px 24px" }}>
            <div className="ag-list-head" aria-hidden="true"><span>{t({ nl: "Aanvraag", en: "Application", de: "Antrag", fr: "Demande" })}</span><span>{t({ nl: "Rol", en: "Role", de: "Rolle", fr: "Rôle" })}</span><span>{t({ nl: "Ingediend", en: "Submitted", de: "Eingereicht", fr: "Soumise" })}</span><span>Status</span><span /></div>
            {list.result.data.map((item) => <Link className="ag-list-row" key={item.submission_id} href={route.href(item.submission_id)}>
              <span className="ag-person"><span className={`ag-tile-icon ui-chip-${item.subject_type === "organization" ? "violet" : "sky"}`} aria-hidden="true">{item.subject_type === "organization" ? <Building2 size={18} /> : <User size={18} />}</span><span style={{ minWidth: 0 }}><strong>{subjectLabel(locale, item)} · {term(locale, "role", item.role_key)}</strong><span className="ag-muted">#{item.submission_id.slice(-8)}</span></span></span>
              <span className="ag-cell">{term(locale, "role", item.role_key)}</span>
              <span className="ag-cell" title={item.submitted_at ? date.format(new Date(item.submitted_at)) : undefined}><Clock size={13} aria-hidden="true" style={{ verticalAlign: -2, marginRight: 5 }} />{ago(locale, item.submitted_at)}</span>
              <span><StatusBadge tone={statusTone(item.status)}><StatusText value={item.status} locale={locale} /></StatusBadge></span>
              <ChevronRight size={16} className="ag-chevron" aria-hidden="true" />
            </Link>)}
          </div> : <EmptyState icon={<BadgeCheck size={22} />} title={t({ nl: "Geen aanvragen in deze wachtrij", en: "Nothing in this queue", de: "Keine Anträge in dieser Warteschlange", fr: "Aucune demande dans cette file" })}>{t({ nl: "Nieuwe KYC-aanvragen van kopers en verkopers verschijnen hier.", en: "New KYC applications from buyers and sellers appear here.", de: "Neue KYC-Anträge von Käufern und Verkäufern erscheinen hier.", fr: "Les nouvelles demandes KYC des acheteurs et vendeurs apparaissent ici." })}</EmptyState>}
          {(list.result.meta?.last_page ?? 1) > 1 && <div className="ag-pager ui-card" style={{ marginTop: 12 }}>
            <button type="button" className="ag-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t({ nl: "Vorige", en: "Previous", de: "Zurück", fr: "Précédent" })}</button>
            <span>{t({ nl: "Pagina", en: "Page", de: "Seite", fr: "Page" })} {page} / {list.result.meta?.last_page}</span>
            <button type="button" className="ag-btn" disabled={page >= (list.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t({ nl: "Volgende", en: "Next", de: "Weiter", fr: "Suivant" })}</button>
          </div>}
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
  const answers = (revealed ?? review).answers;
  const choices = [
    { value: "approved", icon: CheckCircle2, tone: "success", label: t({ nl: "Goedkeuren", en: "Approve", de: "Genehmigen", fr: "Approuver" }) },
    ...(!company ? [{ value: "needs_correction", icon: PencilLine, tone: "warning", label: t({ nl: "Correctie vragen", en: "Request correction", de: "Korrektur anfordern", fr: "Demander une correction" }) }] : []),
    { value: "rejected", icon: XCircle, tone: "danger", label: t({ nl: "Afwijzen", en: "Reject", de: "Ablehnen", fr: "Rejeter" }) },
  ];
  return <div className="ag-stack">
    <div className="ag-hero">
      <span className={`ag-hero-icon ui-chip-${company ? "violet" : "sky"}`} aria-hidden="true">{company ? <Building2 size={24} /> : <User size={24} />}</span>
      <div className="ag-hero-main"><h2 className="ag-title">{subjectLabel(locale, review)} · {term(locale, "role", review.role_key)}</h2>
        <div className="ag-hero-meta"><StatusBadge tone={statusTone(review.status)}><StatusText value={review.status} locale={locale} /></StatusBadge>{review.submitted_at && <span className="ag-muted"><Clock size={13} aria-hidden="true" style={{ verticalAlign: -2 }} /> {t({ nl: "Ingediend", en: "Submitted", de: "Eingereicht", fr: "Soumise" })} {date.format(new Date(review.submitted_at))}</span>}<span className="ag-code">#{review.submission_id.slice(-8)} · v{review.version}</span></div></div>
      {editable && !company && review.status === "submitted" && <button type="button" className="ag-btn ag-btn-primary" disabled={pending} onClick={() => void act(async () => {
        await mutation(path + "/claim", "POST", {}, review.version);
        reload();
      })}><ShieldCheck size={16} aria-hidden="true" />{t({ nl: "Beoordeling oppakken", en: "Claim review", de: "Prüfung übernehmen", fr: "Prendre en charge" })}</button>}
    </div>
    <div className="kyc-layout">
      <div className="ag-stack">
        {company && <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><Building2 size={17} /></span><div className="ui-card-titles"><h2>{t({ nl: "Bedrijfsverificatie (KYB)", en: "Company verification (KYB)", de: "Unternehmensprüfung (KYB)", fr: "Vérification de l’entreprise (KYB)" })}</h2></div></header>
          <div className="ui-card-body">{companyReview ? <div className="ag-row"><StatusBadge tone={statusTone(companyReview.decision)}>{statusLabel(locale, companyReview.decision)}</StatusBadge><span className="ag-cell">{companyReview.reason}</span>{companyReview.expires_at && <span className="ag-muted">{t({ nl: "geldig tot", en: "valid until", de: "gültig bis", fr: "valable jusqu’au" })} {date.format(new Date(companyReview.expires_at))}</span>}</div>
            : <p className="ag-muted" style={{ margin: 0 }}>{t({ nl: "Nog geen besluit over dit bedrijf.", en: "No decision for this company yet.", de: "Noch keine Entscheidung zu diesem Unternehmen.", fr: "Aucune décision pour cette entreprise." })}</p>}</div></section>}
        <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><User size={17} /></span><div className="ui-card-titles"><h2>{t({ nl: "Opgegeven gegevens", en: "Submitted information", de: "Angegebene Daten", fr: "Informations fournies" })}</h2><p>{revealed ? t({ nl: "Gevoelige antwoorden zichtbaar — deze inzage wordt gelogd.", en: "Sensitive answers visible — this access is logged.", de: "Sensible Antworten sichtbar — dieser Zugriff wird protokolliert.", fr: "Réponses sensibles visibles — cet accès est journalisé." }) : t({ nl: "Gevoelige antwoorden blijven afgeschermd.", en: "Sensitive answers stay masked.", de: "Sensible Antworten bleiben verborgen.", fr: "Les réponses sensibles restent masquées." })}</p></div>
          {canReadSensitive && !company && <div className="ui-card-action">{revealed ? <button type="button" className="ag-btn" onClick={() => setRevealed(undefined)}><Lock size={15} aria-hidden="true" />{t({ nl: "Verbergen", en: "Hide", de: "Ausblenden", fr: "Masquer" })}</button>
            : <button type="button" className="ag-btn" disabled={pending} onClick={() => void act(async () => {
              const { data } = await mutation<Review>(path + "/sensitive-read", "POST", { reason_code: "kyc_review" });
              setRevealed(data);
            })}><ShieldAlert size={15} aria-hidden="true" />{t({ nl: "Tonen voor beoordeling", en: "Reveal for review", de: "Zur Prüfung anzeigen", fr: "Afficher pour l’examen" })}</button>}</div>}</header>
          <div className="ui-card-body">{answers.length ? <dl className="ag-meta-grid">{answers.map(({ field_key, value }) =>
            <div className="ui-meta" key={field_key}><dt>{label(field_key)}</dt><dd>{typeof value === "boolean" ? (value ? "✓" : "—") : answerLabel(value as Parameters<typeof answerLabel>[0], review.schema?.fields.find((field) => field.key === field_key) as Parameters<typeof answerLabel>[1], locale)}</dd></div>)}</dl>
            : <p className="ag-muted" style={{ margin: 0 }}>{t({ nl: "Geen leesbare antwoorden.", en: "No readable answers.", de: "Keine lesbaren Antworten.", fr: "Aucune réponse lisible." })}</p>}</div></section>
        <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><FileCheck2 size={17} /></span><div className="ui-card-titles"><h2>{t({ nl: "Bewijsstukken", en: "Evidence", de: "Nachweise", fr: "Pièces justificatives" })}</h2><p>{t({ nl: "Privé opgeslagen en gescand op beveiliging.", en: "Stored privately and security-scanned.", de: "Privat gespeichert und auf Sicherheit geprüft.", fr: "Stockées en privé et analysées." })}</p></div></header>
          <div className="ui-card-body">{review.evidence.length ? review.evidence.map((item) => <div className="ag-assign" key={item.id}>
            <span className={`ag-tile-icon ui-chip-${item.status === "ready" ? "emerald" : "amber"}`} aria-hidden="true"><FileCheck2 size={18} /></span>
            <span style={{ flex: 1, minWidth: 0 }}><strong>{label(item.field_key)}</strong>{item.row_key && <span className="ag-muted"> · {t({ nl: "Regel", en: "Row", de: "Zeile", fr: "Ligne" })} {item.row_key}</span>}</span>
            <StatusBadge tone={statusTone(item.status === "ready" ? "verified" : item.status)}>{statusLabel(locale, item.status)}</StatusBadge>
            {canReadSensitive && item.status === "ready" && <button type="button" className="ag-btn" disabled={pending} onClick={() => void act(async () => {
              const evidencePath = path + "/evidence/" + item.id;
              const { data } = await mutation<{ download_url: string }>(evidencePath + "/download-intents", "POST", { reason_code: "kyc_review" });
              const link = document.createElement("a");
              link.href = signedApiPath(data.download_url, evidencePath + "/download");
              link.click();
            })}><Download size={15} aria-hidden="true" />{t({ nl: "Downloaden", en: "Download", de: "Herunterladen", fr: "Télécharger" })}</button>}
          </div>) : <p className="ag-muted" style={{ margin: 0 }}>{t({ nl: "Geen bewijsstukken toegevoegd.", en: "No evidence attached.", de: "Keine Nachweise angehängt.", fr: "Aucune pièce jointe." })}</p>}</div></section>
        <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><Clock size={17} /></span><div className="ui-card-titles"><h2>{t({ nl: "Besluitgeschiedenis", en: "Decision history", de: "Entscheidungsverlauf", fr: "Historique des décisions" })}</h2></div></header>
          <div className="ui-card-body">{review.reviews.length ? <ol className="kyc-timeline">{review.reviews.map((item) => <li key={item.id}>
            <StatusBadge tone={statusTone(item.decision)}>{statusLabel(locale, item.decision)}</StatusBadge> <span className="ag-cell">{item.reason_code in reasons ? t(reasons[item.reason_code as keyof typeof reasons]) : humanize(item.reason_code)}</span> <span className="ag-muted">· {date.format(new Date(item.reviewed_at))}</span>
            {item.field_keys.length > 0 && <div className="ag-muted">{item.field_keys.map(label).join(", ")}</div>}
          </li>)}</ol> : <p className="ag-muted" style={{ margin: 0 }}>{t({ nl: "Nog geen besluiten.", en: "No decisions yet.", de: "Noch keine Entscheidungen.", fr: "Aucune décision pour l’instant." })}</p>}</div></section>
        {!company && <KycResearch submissionId={review.submission_id} />}
      </div>
      <aside className="ui-card kyc-decision">
        <header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><ShieldCheck size={17} /></span><div className="ui-card-titles"><h2>{t({ nl: "Besluit", en: "Decision", de: "Entscheidung", fr: "Décision" })}</h2></div></header>
        <div className="ui-card-body">
          {editable && canDecide ? <form className="ag-stack" style={{ gap: 14 }} onSubmit={decide} onChange={()=>setDirty(true)}>
            <div className="kyc-choices" role="radiogroup" aria-label={t({ nl: "Besluit", en: "Decision", de: "Entscheidung", fr: "Décision" })}>{choices.map(choice => { const Icon = choice.icon;
              return <button key={choice.value} type="button" role="radio" aria-checked={decision === choice.value} className={`kyc-choice kyc-choice-${choice.tone}`} onClick={() => setDecision(choice.value)}><Icon size={17} aria-hidden="true" />{choice.label}</button>; })}</div>
            {company ? <label className="kyc-field">{t({ nl: "Toelichting", en: "Reason", de: "Begründung", fr: "Motif" })}<input name="reason" required minLength={5} maxLength={500} pattern="[^<>]*" /></label>
              : <label className="kyc-field">{t({ nl: "Reden", en: "Reason", de: "Grund", fr: "Motif" })}<Select name="reason" key={decision} required>
                {decision === "approved" ? <option value="verified">{t(reasons.verified)}</option>
                  : (["missing_information", "document_unreadable", "information_mismatch", "not_eligible"] as const).map((reason) => <option value={reason} key={reason}>{t(reasons[reason])}</option>)}
              </Select></label>}
            {!company && decision === "needs_correction" && review.schema && <fieldset className="kyc-field"><legend>{t({ nl: "Te corrigeren velden", en: "Fields to correct", de: "Zu korrigierende Felder", fr: "Champs à corriger" })}</legend>
              <div className="kyc-fieldlist">{review.schema.fields.map((field) => <label className="ag-toggle" key={field.key}><input type="checkbox" name="field_keys" value={field.key} />{label(field.key)}</label>)}</div>
            </fieldset>}
            {decision === "approved" && (company
              ? <label className="kyc-field">{t({ nl: "Geldig tot (verplicht, max. 1 jaar)", en: "Valid until (required, max. 1 year)", de: "Gültig bis (erforderlich, max. 1 Jahr)", fr: "Valable jusqu’au (obligatoire, 1 an max.)" })}<input name="expires" type="date" required min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} max={maxExpiry} /></label>
              : <label className="kyc-field">{t({ nl: "Vervaldatum (optioneel)", en: "Expiry (optional)", de: "Ablaufdatum (optional)", fr: "Expiration (facultatif)" })}<input name="expires" type="datetime-local" /></label>)}
            {!company && <label className="kyc-field">{t({ nl: "Privénotities (optioneel)", en: "Private notes (optional)", de: "Interne Notizen (optional)", fr: "Notes privées (facultatif)" })}<textarea name="notes" maxLength={4000} /></label>}
            {evidenceNotReady && decision === "approved" && <p className="ag-note ag-note-warn" role="status">{t({ nl: "Goedkeuren kan pas als alle bewijsstukken zijn gecontroleerd.", en: "Approval is blocked until all evidence scans are ready.", de: "Die Genehmigung ist erst möglich, wenn alle Nachweise geprüft sind.", fr: "L’approbation est bloquée tant que toutes les pièces n’ont pas été analysées." })}</p>}
            <button className="ag-btn ag-btn-primary" disabled={pending || (decision === "approved" && evidenceNotReady)}>{t({ nl: "Besluit vastleggen", en: "Record decision", de: "Entscheidung speichern", fr: "Enregistrer la décision" })}</button>
          </form> : <p className="ag-note">{review.status === "submitted" ? t({ nl: "Pak de beoordeling eerst op. Je kunt nooit je eigen aanvraag beoordelen.", en: "Claim the review first. You can never decide your own application.", de: "Übernehmen Sie die Prüfung zuerst. Eigene Anträge können Sie nie entscheiden.", fr: "Prenez d’abord l’examen en charge. Vous ne pouvez jamais décider de votre propre demande." })
            : ["approved", "rejected"].includes(review.status) ? t({ nl: "Over deze aanvraag is al besloten.", en: "This application has been decided.", de: "Über diesen Antrag wurde entschieden.", fr: "Cette demande a déjà été traitée." })
            : t({ nl: "Een andere beoordelaar behandelt deze aanvraag, of je hebt geen beslisrecht.", en: "Another reviewer handles this application, or you lack decision rights.", de: "Ein anderer Prüfer bearbeitet diesen Antrag, oder Ihnen fehlt das Entscheidungsrecht.", fr: "Un autre examinateur traite cette demande, ou vous n’avez pas le droit de décider." })}</p>}
          {error !== undefined && <ApiState error={error} retry={reload} />}
        </div>
      </aside>
    </div>
  </div>;
}
