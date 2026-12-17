"use client";

import { useState } from "react";
import { mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { LookupSelect } from "./lookup-select";
import { useSession } from "./session-workspace";
import "../workflows.css";
import { useLocale } from "./locale-context";
import { translate } from "../i18n";

const useT = () => { const locale = useLocale(); return (nl: string, en: string, de: string, fr?: string) => translate(locale, { nl, en, de, fr }); };

type Review = { id: string; role_key: string; subject_id: string; version: number; status: string; active_step_key: string; allowed_actions: string[]; active_step?: { label_i18n: Record<string, string>; assigned_to?: number | null }; review_context?: {submission_id: string; form_version_id: string}[]; history: { id: string; step_key: string; status: string }[] };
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
  return <section className="flow-studio"><h2>{t("Gecontroleerde migratie van een instantie", "Reviewed instance migration", "Geprüfte Migration einer Instanz", "Migration d’instance contrôlée")}</h2><p>{t("Bekijk een compatibele gepubliceerde revisie, vraag migratie aan en laat een andere Super Admin goedkeuren. De bestaande historie blijft bewaard; de opvolger begint opnieuw.", "Preview a compatible published revision, request migration, then have a different Super Admin approve it. Existing history is retained; the successor begins fresh.", "Sehen Sie sich eine kompatible veröffentlichte Revision an, beantragen Sie die Migration und lassen Sie sie von einem anderen Super Admin freigeben. Der bestehende Verlauf bleibt erhalten; der Nachfolger beginnt neu.", "Prévisualisez une révision publiée compatible, demandez la migration, puis faites-la approuver par un autre Super Admin. L’historique existant est conservé ; le successeur repart de zéro.")}</p>
    <label>{t("Instantie-ID", "Instance ID", "Instanz-ID", "ID de l’instance")}<input value={instance} onChange={e => { setInstance(e.target.value); setLookup(""); setPreview(undefined); }} /></label><button disabled={busy || !/^[0-9a-hjkmnp-tv-z]{26}$/i.test(instance)} onClick={() => { setLookup(instance); setResult(undefined); }}>{t("Instantie laden", "Load instance", "Instanz laden", "Charger l’instance")}</button>
    {lookup && <ApiState error={detail.error} retry={detail.reload}>{detail.result && <><p>{t("Huidige versie", "Current version", "Aktuelle Version", "Version actuelle")} {detail.result.data.version} · {detail.result.data.status}</p><label>{t("ID van gepubliceerde doelrevisie", "Target published revision ID", "ID der veröffentlichten Zielrevision", "ID de la révision publiée cible")}<input value={target} onChange={e => { setTarget(e.target.value); setPreview(undefined); }} /></label><button disabled={busy || !/^[0-9a-hjkmnp-tv-z]{26}$/i.test(target)} onClick={() => void act("preview")}>{t("Impact van migratie bekijken", "Preview migration impact", "Auswirkungen der Migration ansehen", "Aperçu de l’impact de la migration")}</button>
      {preview && <><pre className="workspace-json">{JSON.stringify(preview, null, 2)}</pre><p>{t("Aanvragen migreert deze instantie nog niet. Een andere bevoegde Super Admin moet goedkeuren.", "Requesting does not migrate this instance. A different authorized Super Admin must approve.", "Die Beantragung migriert diese Instanz noch nicht. Ein anderer berechtigter Super Admin muss freigeben.", "La demande ne migre pas cette instance. Un autre Super Admin autorisé doit approuver.")}</p></>}
      <label>{t("Reden voor migratie", "Migration reason", "Migrationsgrund", "Motif de la migration")}<input value={reason} minLength={3} maxLength={500} onChange={e => setReason(e.target.value)} /></label><button disabled={busy || !preview || reason.trim().length < 3} onClick={() => void act("request")}>{t("Onafhankelijke goedkeuring aanvragen", "Request independent approval", "Unabhängige Freigabe beantragen", "Demander une approbation indépendante")}</button>
      <label>{t("ID van bestaande migratieaanvraag", "Existing migration request ID", "ID des bestehenden Migrationsantrags", "ID de la demande de migration existante")}<input value={requestId} onChange={e => setRequestId(e.target.value)} /></label><button disabled={busy || !/^[0-9a-hjkmnp-tv-z]{26}$/i.test(requestId) || reason.trim().length < 3} onClick={() => void act("approve")}>{t("Aanvraag van een andere beheerder goedkeuren", "Approve another admin’s request", "Antrag eines anderen Admins freigeben", "Approuver la demande d’un autre administrateur")}</button>
      <ApiState error={plans.error} retry={plans.reload}>{plans.result && <details><summary>{t("Historie van migratieaanvragen", "Migration request history", "Verlauf der Migrationsanträge", "Historique des demandes de migration")}</summary><pre className="workspace-json">{JSON.stringify(plans.result.data, null, 2)}</pre></details>}</ApiState>
    </>}</ApiState>}{result != null && <pre className="workspace-json" role="status">{JSON.stringify(result, null, 2)}</pre>}{error != null && <ApiState error={error} />}
  </section>;
}
function Reviews({ allowed, scope }: {allowed: boolean; scope: string}) {
  const t = useT();
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const [assignee, setAssignee] = useState("");
  const params = new URLSearchParams(scope); params.set("page", String(page)); params.set("per_page", "25");
  const queue = useApi<Review[]>(allowed ? "/workflow-instances/reviews?" + params : null);
  async function decide(review: Review, decision: string) {
    setBusy(true); setError(undefined); setNotice("");
    try { await mutation(`/workflow-instances/${review.id}/approve`, "POST", { decision, change_reason: reason }, review.version); setReason(""); setNotice(t("Besluit vastgelegd.", "Decision recorded.", "Entscheidung gespeichert.", "Décision enregistrée.")); queue.reload(); }
    catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  /** Supervisor: hand a stuck review to another eligible reviewer, or release it to every eligible reviewer (null). */
  async function reassign(review: Review, assigneeId: number | null) {
    setBusy(true); setError(undefined); setNotice("");
    try { await mutation(`/workflow-instances/${review.id}/reassign-review`, "POST", { assignee_id: assigneeId, change_reason: reason }, review.version); setReason(""); setAssignee(""); setNotice(assigneeId === null ? t("Beoordeling vrijgegeven voor alle bevoegde beoordelaars.", "Review released to all eligible reviewers.", "Prüfung für alle berechtigten Prüfer freigegeben.", "Contrôle libéré pour tous les contrôleurs habilités.") : t("Beoordeling overgedragen.", "Review reassigned.", "Prüfung neu zugewiesen.", "Contrôle réattribué.")); queue.reload(); }
    catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  if (!allowed) return <p>{t("Je hebt in deze rol geen recht om workflows te beoordelen.", "You do not have workflow review permission in this role.", "Sie haben in dieser Rolle keine Berechtigung, Workflows zu prüfen.", "Votre rôle n’a pas le droit d’examiner les parcours.")}</p>;
  return <section className="flow-studio"><p>{t("Bekijk het toegestane bewijs voordat je besluit. Je kunt je eigen traject niet goedkeuren.", "Review the authorized evidence before deciding. You cannot approve your own journey.", "Prüfen Sie die freigegebenen Nachweise vor Ihrer Entscheidung. Ihren eigenen Ablauf können Sie nicht freigeben.", "Examinez les justificatifs autorisés avant de décider. Vous ne pouvez pas approuver votre propre parcours.")}</p><label>{t("Reden van besluit", "Decision reason", "Entscheidungsgrund", "Motif de la décision")}<input minLength={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>
    <ApiState error={queue.error} retry={queue.reload}>{queue.result && <>{queue.result.data.length === 0 && <p>{t("Geen beoordelingen op deze pagina.", "No eligible reviews on this page.", "Keine Prüfungen auf dieser Seite.", "Aucun contrôle éligible sur cette page.")}</p>}{queue.result.data.map(review => <article className="flow-review" key={review.id}><h3>{review.active_step?.label_i18n[locale] ?? review.active_step?.label_i18n.en ?? review.active_step?.label_i18n.nl ?? review.active_step_key}</h3><p>{review.role_key} · {t("Betrokkene", "Subject", "Betroffene Person", "Objet")} {review.subject_id} · {review.status.replaceAll("_", " ")}</p><div className="workspace-actions"><a href={`/${locale}/dashboard/workflow-instances/${encodeURIComponent(review.id)}`}>{t("Gekozen workflow openen", "Open selected workflow", "Ausgewählten Workflow öffnen", "Ouvrir le parcours sélectionné")}</a>{review.review_context?.map(context => <a key={context.submission_id} href={`/admin/forms/reviews?submission=${encodeURIComponent(context.submission_id)}`}>{t("Inzending beoordelen", "Review submission", "Einreichung prüfen", "Examiner la soumission")} {context.submission_id}</a>)}</div>{!review.review_context?.length && <p>{t("Er is geen toegestaan KYC-bewijs aan deze instantie gekoppeld.", "No authorized KYC evidence is linked to this instance.", "Mit dieser Instanz ist kein freigegebener KYC-Nachweis verknüpft.", "Aucun justificatif KYC autorisé n’est lié à cette instance.")}</p>}<details><summary>{t("Staphistorie", "Step history", "Schrittverlauf", "Historique des étapes")}</summary><ol>{review.history.map(run => <li key={run.id}>{run.step_key} · {run.status}</li>)}</ol></details><div className="workspace-actions">{review.allowed_actions.includes("approve") && <button disabled={busy || reason.trim().length < 3} onClick={() => void decide(review, "approved")}>{t("Goedkeuren", "Approve", "Freigeben", "Approuver")}</button>}{review.allowed_actions.includes("reject") && <button disabled={busy || reason.trim().length < 3} onClick={() => void decide(review, "rejected")}>{t("Afwijzen / correctie vragen", "Reject / request correction", "Ablehnen / Korrektur anfordern", "Rejeter / demander une correction")}</button>}</div>{review.allowed_actions.includes("reassign_review") && <div className="workspace-actions"><span>{review.active_step?.assigned_to ? t("Toegewezen aan gebruiker", "Assigned to user", "Zugewiesen an Benutzer", "Attribué à l’utilisateur") + " " + review.active_step.assigned_to : t("Niet toegewezen", "Unassigned", "Nicht zugewiesen", "Non attribué")}</span><LookupSelect label={t("Nieuwe beoordelaar", "New reviewer", "Neuer Prüfer", "Nouveau contrôleur")} path="/users" value={assignee} onChange={next => setAssignee(next)} toOption={(user: {id: number; name: string; email?: string | null}) => ({ value: String(user.id), label: user.email ? `${user.name} · ${user.email}` : user.name })} placeholder={t("Kies een bevoegde beoordelaar", "Choose an eligible reviewer", "Berechtigten Prüfer wählen", "Choisir un contrôleur habilité")} hint={t("De server controleert of deze persoon in dit bereik mag beoordelen.", "The server checks that this person may review in this scope.", "Der Server prüft, ob diese Person in diesem Bereich prüfen darf.", "Le serveur vérifie que cette personne peut contrôler dans ce périmètre.")} /><button disabled={busy || reason.trim().length < 3 || !/^[1-9][0-9]*$/.test(assignee)} onClick={() => void reassign(review, Number(assignee))}>{t("Beoordeling overdragen", "Reassign review", "Prüfung neu zuweisen", "Réattribuer le contrôle")}</button>{review.active_step?.assigned_to ? <button disabled={busy || reason.trim().length < 3} onClick={() => void reassign(review, null)}>{t("Vrijgeven voor alle beoordelaars", "Release to all reviewers", "Für alle Prüfer freigeben", "Libérer pour tous les contrôleurs")}</button> : null}</div>}</article>)}<div className="workspace-actions"><button disabled={page === 1} onClick={() => setPage(page - 1)}>{t("Vorige pagina", "Previous page", "Vorherige Seite", "Page précédente")}</button><span>{t("Pagina", "Page", "Seite", "Page")} {page}</span><button disabled={page >= (queue.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t("Volgende pagina", "Next page", "Nächste Seite", "Page suivante")}</button><button onClick={queue.reload}>{t("Wachtrij vernieuwen", "Refresh queue", "Warteschlange aktualisieren", "Actualiser la file")}</button></div></>}</ApiState>
    {error != null && <ApiState error={error} retry={queue.reload} />}{notice && <p role="status">{notice}</p>}
  </section>;
}
