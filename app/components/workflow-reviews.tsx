"use client";

import { useState } from "react";
import { mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import "../workflows.css";
import { useLocale } from "./locale-context";
import { translate } from "../i18n";

const useT = () => { const locale = useLocale(); return (nl: string, en: string, de: string) => translate(locale, { nl, en, de }); };

type Review = { id: string; role_key: string; subject_id: string; version: number; status: string; active_step_key: string; allowed_actions: string[]; active_step?: { label_i18n: Record<string, string> }; review_context?: {submission_id: string; form_version_id: string}[]; history: { id: string; step_key: string; status: string }[] };
export function WorkflowReviews() {
  const { account, scopeQuery, revision } = useSession();
  return <><Reviews key={scopeQuery + revision} allowed={account.capabilities.includes("workflow_instances.approve")} scope={scopeQuery} />{account.capabilities.includes("workflow_instances.migrate") && <Migration key={"migration" + scopeQuery + revision} />}</>;
}

function Migration() {
  const t = useT();
  const [instance, setInstance] = useState("");
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [requestId, setRequestId] = useState("");
  const [preview, setPreview] = useState<{impact_token?: string; token?: string} & Record<string, unknown>>();
  const [result, setResult] = useState<unknown>();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [lookup, setLookup] = useState("");
  const detail = useApi<Review>(lookup ? `/workflow-instances/${lookup}` : null);
  const plans = useApi<unknown[]>(lookup ? `/workflow-instances/${lookup}/migration-requests` : null);
  async function act(operation: "preview" | "request" | "approve") {
    setBusy(true); setError(undefined);
    try {
      const {data} = await mutation<Record<string, unknown>>(`/workflow-instances/${lookup}/${operation === "preview" ? "migration-preview" : "migrate"}`, "POST", operation === "preview" ? {target_version_id: target} : operation === "request" ? {operation, target_version_id: target, impact_token: preview?.impact_token ?? preview?.token, change_reason: reason} : {operation, request_id: requestId, change_reason: reason}, detail.result?.data.version);
      if (operation === "preview") setPreview(data); else { setResult(data); setPreview(undefined); detail.reload(); plans.reload(); }
    } catch (failure) { setError(failure); setPreview(undefined); } finally { setBusy(false); }
  }
  return <section className="flow-studio"><h2>{t("Gecontroleerde migratie van een instantie", "Reviewed instance migration", "Geprüfte Migration einer Instanz")}</h2><p>{t("Bekijk een compatibele gepubliceerde revisie, vraag migratie aan en laat een andere Super Admin goedkeuren. De bestaande historie blijft bewaard; de opvolger begint opnieuw.", "Preview a compatible published revision, request migration, then have a different Super Admin approve it. Existing history is retained; the successor begins fresh.", "Sehen Sie sich eine kompatible veröffentlichte Revision an, beantragen Sie die Migration und lassen Sie sie von einem anderen Super Admin freigeben. Der bestehende Verlauf bleibt erhalten; der Nachfolger beginnt neu.")}</p>
    <label>{t("Instantie-ID", "Instance ID", "Instanz-ID")}<input value={instance} onChange={e => { setInstance(e.target.value); setLookup(""); setPreview(undefined); }} /></label><button disabled={busy || !/^[0-9a-hjkmnp-tv-z]{26}$/i.test(instance)} onClick={() => { setLookup(instance); setResult(undefined); }}>{t("Instantie laden", "Load instance", "Instanz laden")}</button>
    {lookup && <ApiState error={detail.error} retry={detail.reload}>{detail.result && <><p>{t("Huidige versie", "Current version", "Aktuelle Version")} {detail.result.data.version} · {detail.result.data.status}</p><label>{t("ID van gepubliceerde doelrevisie", "Target published revision ID", "ID der veröffentlichten Zielrevision")}<input value={target} onChange={e => { setTarget(e.target.value); setPreview(undefined); }} /></label><button disabled={busy || !/^[0-9a-hjkmnp-tv-z]{26}$/i.test(target)} onClick={() => void act("preview")}>{t("Impact van migratie bekijken", "Preview migration impact", "Auswirkungen der Migration ansehen")}</button>
      {preview && <><pre className="workspace-json">{JSON.stringify(preview, null, 2)}</pre><p>{t("Aanvragen migreert deze instantie nog niet. Een andere bevoegde Super Admin moet goedkeuren.", "Requesting does not migrate this instance. A different authorized Super Admin must approve.", "Die Beantragung migriert diese Instanz noch nicht. Ein anderer berechtigter Super Admin muss freigeben.")}</p></>}
      <label>{t("Reden voor migratie", "Migration reason", "Migrationsgrund")}<input value={reason} minLength={3} maxLength={500} onChange={e => setReason(e.target.value)} /></label><button disabled={busy || !preview || reason.trim().length < 3} onClick={() => void act("request")}>{t("Onafhankelijke goedkeuring aanvragen", "Request independent approval", "Unabhängige Freigabe beantragen")}</button>
      <label>{t("ID van bestaande migratieaanvraag", "Existing migration request ID", "ID des bestehenden Migrationsantrags")}<input value={requestId} onChange={e => setRequestId(e.target.value)} /></label><button disabled={busy || !/^[0-9a-hjkmnp-tv-z]{26}$/i.test(requestId) || reason.trim().length < 3} onClick={() => void act("approve")}>{t("Aanvraag van een andere beheerder goedkeuren", "Approve another admin’s request", "Antrag eines anderen Admins freigeben")}</button>
      <ApiState error={plans.error} retry={plans.reload}>{plans.result && <details><summary>{t("Historie van migratieaanvragen", "Migration request history", "Verlauf der Migrationsanträge")}</summary><pre className="workspace-json">{JSON.stringify(plans.result.data, null, 2)}</pre></details>}</ApiState>
    </>}</ApiState>}{result != null && <pre className="workspace-json" role="status">{JSON.stringify(result, null, 2)}</pre>}{error != null && <ApiState error={error} />}
  </section>;
}
function Reviews({ allowed, scope }: {allowed: boolean; scope: string}) {
  const t = useT();
  const [page, setPage] = useState(1);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const params = new URLSearchParams(scope); params.set("page", String(page)); params.set("per_page", "25");
  const queue = useApi<Review[]>(allowed ? "/workflow-instances/reviews?" + params : null);
  async function decide(review: Review, decision: string) {
    setBusy(true); setError(undefined); setNotice("");
    try { await mutation(`/workflow-instances/${review.id}/approve`, "POST", { decision, change_reason: reason }, review.version); setReason(""); setNotice(t("Besluit vastgelegd.", "Decision recorded.", "Entscheidung gespeichert.")); queue.reload(); }
    catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  if (!allowed) return <p>{t("Je hebt in deze rol geen recht om workflows te beoordelen.", "You do not have workflow review permission in this role.", "Sie haben in dieser Rolle keine Berechtigung, Workflows zu prüfen.")}</p>;
  return <section className="flow-studio"><p>{t("Bekijk het toegestane bewijs voordat je besluit. Je kunt je eigen traject niet goedkeuren.", "Review the authorized evidence before deciding. You cannot approve your own journey.", "Prüfen Sie die freigegebenen Nachweise vor Ihrer Entscheidung. Ihren eigenen Ablauf können Sie nicht freigeben.")}</p><label>{t("Reden van besluit", "Decision reason", "Entscheidungsgrund")}<input minLength={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>
    <ApiState error={queue.error} retry={queue.reload}>{queue.result && <>{queue.result.data.length === 0 && <p>{t("Geen beoordelingen op deze pagina.", "No eligible reviews on this page.", "Keine Prüfungen auf dieser Seite.")}</p>}{queue.result.data.map(review => <article className="flow-review" key={review.id}><h3>{review.active_step?.label_i18n.en ?? review.active_step?.label_i18n.nl ?? review.active_step_key}</h3><p>{review.role_key} · {t("Betrokkene", "Subject", "Betroffene Person")} {review.subject_id} · {review.status.replaceAll("_", " ")}</p><div className="workspace-actions"><a href={`/workflow-instances/${encodeURIComponent(review.id)}`}>{t("Gekozen workflow openen", "Open selected workflow", "Ausgewählten Workflow öffnen")}</a>{review.review_context?.map(context => <a key={context.submission_id} href={`/admin/forms/reviews?submission=${encodeURIComponent(context.submission_id)}`}>{t("Inzending beoordelen", "Review submission", "Einreichung prüfen")} {context.submission_id}</a>)}</div>{!review.review_context?.length && <p>{t("Er is geen toegestaan KYC-bewijs aan deze instantie gekoppeld.", "No authorized KYC evidence is linked to this instance.", "Mit dieser Instanz ist kein freigegebener KYC-Nachweis verknüpft.")}</p>}<details><summary>{t("Staphistorie", "Step history", "Schrittverlauf")}</summary><ol>{review.history.map(run => <li key={run.id}>{run.step_key} · {run.status}</li>)}</ol></details><div className="workspace-actions">{review.allowed_actions.includes("approve") && <button disabled={busy || reason.trim().length < 3} onClick={() => void decide(review, "approved")}>{t("Goedkeuren", "Approve", "Freigeben")}</button>}{review.allowed_actions.includes("reject") && <button disabled={busy || reason.trim().length < 3} onClick={() => void decide(review, "rejected")}>{t("Afwijzen / correctie vragen", "Reject / request correction", "Ablehnen / Korrektur anfordern")}</button>}</div></article>)}<div className="workspace-actions"><button disabled={page === 1} onClick={() => setPage(page - 1)}>{t("Vorige pagina", "Previous page", "Vorherige Seite")}</button><span>{t("Pagina", "Page", "Seite")} {page}</span><button disabled={page >= (queue.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t("Volgende pagina", "Next page", "Nächste Seite")}</button><button onClick={queue.reload}>{t("Wachtrij vernieuwen", "Refresh queue", "Warteschlange aktualisieren")}</button></div></>}</ApiState>
    {error != null && <ApiState error={error} retry={queue.reload} />}{notice && <p role="status">{notice}</p>}
  </section>;
}
