"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { mutation } from "../api-client";
import { calendarHref } from "../calendar";
import { ApiState, useApi } from "./api-state";
import { SubmissionEditor, type Submission } from "./participant-kyc";
import { AccountDetails, useSession } from "./session-workspace";
import { UpcomingSchedule } from "./viewing-flow";
import { DealSummary } from "./deal-workspace";
import { DeliveryRecovery } from "./workflow-delivery";
import "../workflows.css";
import { CustomerHome } from "./customer-home";
import { translate, type Locale } from "../i18n";


export type Instance = {
  id: string; workflow_id: string; version: number; status: string; active_step_key: string | null;
  active_step?: { type: string; label_i18n: Record<string, string>; deadline_at?: string | null; email_delivery_ids?: string[]; form_id?: string | null; form_actions?: { action_key: string }[] } | null;
  blockers: { code: string; action: string }[]; allowed_actions: string[];
  history?: { id: string; step_key: string; status: string; finished_at?: string | null }[];
  wake_at?: string | null;
};
type Discovery = {
  available: { workflow_id: string; name: string; category: string }[]; instances: Instance[];
  pagination: { available_last_page: number; instances_last_page: number };
};

export function PortalHome({ locale }: { locale: Locale }) {
  const { account, activeRole } = useSession();
  const [linkedInstance, setLinkedInstance] = useState("");
  useEffect(() => { const id = new URLSearchParams(window.location.search).get("workflow_instance"); if (id && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id)) setLinkedInstance(id); }, []);
  const nl = locale === "nl";
  if (!activeRole) return <><AccountDetails locale={locale} /><section className="workspace-panel">
    <p>{translate(locale,{nl:"Kies een toegewezen rol om verder te gaan.",en:"Choose an assigned role to continue.",de:"Wählen Sie eine zugewiesene Rolle, um fortzufahren."})}</p>
  </section></>;
  const role = activeRole.key;
  const participant = role === "buyer" || role === "seller";
  const name = role === "buyer" ? (translate(locale,{nl:"Koper",en:"Buyer",de:"Käufer"})) : role === "seller" ? (translate(locale,{nl:"Verkoper",en:"Seller",de:"Verkäufer"})) : role.replaceAll("_", " ");
  const ready = participant && account.navigation.includes(role + "_dashboard") && account.readiness[role]?.mode === "full";
  const onboarding = participant && account.navigation.includes(role + "_onboarding") && account.readiness[role]?.mode === "onboarding_only";
  const home = "/" + locale + "/dashboard";

  // Buyers and sellers get their personal home: progress, next action, verification.
  if (participant) return <>
    {linkedInstance && <LinkedWorkflow key={[linkedInstance, role, activeRole.scope_type, activeRole.scope_id].join(":")} id={linkedInstance} locale={locale} />}
    <CustomerHome locale={locale} role={role as "buyer" | "seller"}
      onboarding={account.capabilities.includes("workflow_instances.view") && <Onboarding key={[role, activeRole.scope_type, activeRole.scope_id].join(":")} role={role} locale={locale} linkedInstance={linkedInstance} quiet />} />
  </>;

  return <>
    <section className="workspace-panel">
      <h1>{name} · {onboarding ? "Onboarding" : ready ? "Dashboard" : translate(locale,{nl:"Werkruimte",en:"Workspace",de:"Arbeitsbereich"})}</h1>
      {onboarding && <p>{translate(locale,{nl:"Voltooi de stappen voor deze rol om je dashboard te openen.",en:"Complete the steps for this role to unlock your dashboard.",de:"Schließen Sie die Schritte für diese Rolle ab, um Ihr Dashboard freizuschalten."})}</p>}
      {ready && <p>{translate(locale,{nl:"Je onboarding voor deze rol is voltooid.",en:"You’ve completed onboarding for this role.",de:"Sie haben das Onboarding für diese Rolle abgeschlossen."})}</p>}
      {participant && !ready && !onboarding && <p>{translate(locale,{nl:"Deze rol is momenteel niet beschikbaar.",en:"This role is currently unavailable.",de:"Diese Rolle ist derzeit nicht verfügbar."})}</p>}
      <div className="workspace-actions">
        {ready && <Link href={home + "/kyc"}>{translate(locale,{nl:"Identiteitscontrole",en:"Identity verification",de:"Identitätsprüfung"})}</Link>}
        {(ready || !participant) && account.capabilities.includes("conversations.read") &&
          <Link href={home + "/chat"}>{translate(locale,{nl:"Berichten",en:"Messages",de:"Nachrichten"})}</Link>}
      </div>
    </section>
    {(ready || !participant) && account.capabilities.includes("cases.view") && <><DealSummary locale={locale} /><Link href={home + "/admin/biddings"}>{translate(locale,{nl:"Dossiers en biedingen openen",en:"Open cases and offers",de:"Dossiers und Angebote öffnen"})}</Link></>}
    {(ready || !participant) && account.capabilities.includes("appointments.view") && <section className="workspace-panel">
      <h2>{participant ? (translate(locale,{nl:"Komende bezichtigingen",en:"Upcoming viewings",de:"Anstehende Besichtigungen"})) : (translate(locale,{nl:"Komende afspraken",en:"Upcoming appointments",de:"Anstehende Termine"}))}</h2>
      <UpcomingSchedule locale={locale} viewingsOnly={participant} />
      <Link href={calendarHref(locale)}>{translate(locale,{nl:"Volledige kalender",en:"Open full calendar",de:"Vollständigen Kalender öffnen"})}</Link>
    </section>}
    {linkedInstance && <LinkedWorkflow key={[linkedInstance, role, activeRole.scope_type, activeRole.scope_id].join(":")} id={linkedInstance} locale={locale} />}
    {onboarding && <Onboarding key={[role, activeRole.scope_type, activeRole.scope_id].join(":")} role={role} locale={locale} linkedInstance={linkedInstance} />}
    <AccountDetails locale={locale} heading="h2" />
  </>;
}

function LinkedWorkflow({ id, locale }: {id: string; locale: Locale}) {
  const state = useApi<Instance>(`/workflow-instances/${encodeURIComponent(id)}`);
  return <section className="workspace-panel"><h2>{translate(locale,{nl:"Geselecteerde workflow",en:"Workflow from your notification",de:"Workflow aus Ihrer Benachrichtigung"})}</h2><ApiState error={state.error} retry={state.reload}>{state.result && <OnboardingStep instance={state.result.data} locale={locale} />}</ApiState></section>;
}

function Onboarding({ role, locale, linkedInstance, quiet = false }: { role: string; locale: Locale; linkedInstance: string; quiet?: boolean }) {
  const { account, activeRole, refresh } = useSession();
  const nl = locale === "nl";
  const [availablePage, setAvailablePage] = useState(1);
  const [instancePage, setInstancePage] = useState(1);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const context = activeRole?.scope_type;
  const scopeId = activeRole?.scope_id;
  const canView = account.capabilities.includes("workflow_instances.view") && context !== "case";
  const canAct = account.capabilities.includes("workflow_instances.act");
  const query = new URLSearchParams({ role_key: role, available_page: String(availablePage), instances_page: String(instancePage) });
  if ((context === "organization" || context === "location") && scopeId) {
    query.set("scope_type", context); query.set("scope_id", scopeId);
  }
  const path = "/workflow-instances";
  const state = useApi<Discovery>(canView ? path + "?" + query : null);
  const result = state.result?.data;
  async function start(workflowId: string) {
    setPending(true); setError(undefined);
    try {
      await mutation<Instance>(path, "POST", {
        // A seller acting for a company onboards that company: the form step then creates the company (KYB) application.
        ...(role === "seller" && context === "organization" && scopeId
          ? { subject_type: "organization", subject_id: scopeId, change_reason: "Begin company seller onboarding" }
          : { subject_type: "user", subject_id: account.id, change_reason: "Begin own onboarding" }),
        workflow_id: workflowId, role_key: role,
      });
      setInstancePage(1); refresh();
    } catch (failure) { setError(failure); }
    finally { setPending(false); }
  }
  // On the customer home nothing is shown until an onboarding workflow is published (the checklist covers the basics).
  if (quiet && (!canView || !result || (result.available.length === 0 && result.instances.length === 0))) return null;
  return <section className={quiet ? "ui-card ch-onboarding" : "workspace-panel"}><h2>{translate(locale,{nl:"Onboardingstappen",en:"Onboarding steps",de:"Onboarding-Schritte",fr:"Étapes d’intégration"})}</h2>
    {!canView ? <p>{translate(locale,{nl:"Er is geen onboarding beschikbaar in deze context.",en:"Onboarding isn’t available in this context.",de:"Onboarding ist in diesem Kontext nicht verfügbar."})}</p> :
      <ApiState error={state.error} retry={state.reload}>{result && <>
        {result.available.filter(({ category }) => category === "onboarding").map((workflow) => {
          const started = result.instances.some(({ workflow_id }) => workflow_id === workflow.workflow_id);
          return <div key={workflow.workflow_id} className="workspace-actions"><strong>{workflow.name}</strong>
            {canAct && !started && <button type="button" disabled={pending} onClick={() => void start(workflow.workflow_id)}>{translate(locale,{nl:"Onboarding starten",en:"Start onboarding",de:"Onboarding starten"})}</button>}
          </div>;
        })}
        {result.instances.filter(instance => instance.id !== linkedInstance).map((instance) =>
          <OnboardingStep key={instance.id} instance={instance} locale={locale} />)}
        {result.available.length === 0 && <p>{translate(locale,{nl:"Er is nog geen onboarding gepubliceerd.",en:"Onboarding hasn’t been published for this role yet.",de:"Für diese Rolle wurde noch kein Onboarding veröffentlicht."})}</p>}
        <WorkflowPages label={translate(locale,{nl:"Trajecten",en:"Workflows",de:"Abläufe"})} page={availablePage} last={result.pagination.available_last_page} select={setAvailablePage} />
        <WorkflowPages label={translate(locale,{nl:"Voortgang",en:"Progress",de:"Fortschritt"})} page={instancePage} last={result.pagination.instances_last_page} select={setInstancePage} />
      </>}</ApiState>}
    {error != null && <ApiState error={error} />}
    <button type="button" onClick={() => refresh()}>{translate(locale,{nl:"Status vernieuwen",en:"Refresh status",de:"Status aktualisieren"})}</button>
  </section>;
}

function WorkflowPages({ label, page, last, select }: { label: string; page: number; last: number; select: (page: number) => void }) {
  return last > 1 ? <div className="workspace-actions">
    <span>{label} · {page} / {last}</span>
    <button type="button" disabled={page <= 1} onClick={() => select(page - 1)}>←</button>
    <button type="button" disabled={page >= last} onClick={() => select(page + 1)}>→</button>
  </div> : null;
}

export function OnboardingStep({ instance, locale }: { instance: Instance; locale: Locale }) {
  const { refresh, account } = useSession();
  const [formId, setFormId] = useState("");
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const submission = useApi<Submission>(formId ? "/form-submissions/" + encodeURIComponent(formId) + "?locale=" + locale : null);
  const path = "/workflow-instances/" + encodeURIComponent(instance.id);
  const current = useApi<Instance>(path);
  const state = current.result?.data ?? instance;
  const currentStep = state.active_step;
  const nl = locale === "nl";

  async function act(action: string, key?: string) {
    setPending(true); setFailure(undefined);
    try {
      if (action === "form") {
        const { data } = await mutation<{ id: string }>(path + "/form-submission", "POST",
          { change_reason: "Open required onboarding form", ...(key ? { action_key: key } : {}) }, state.version);
        setFormId(data.id);
      } else {
        await mutation(path + "/advance", "POST", { action_key: action, change_reason: "Advance own onboarding" }, state.version);
        setFormId(""); current.reload(); refresh();
      }
    } catch (error) { setFailure(error); current.reload(); }
    finally { setPending(false); }
  }

  const title = currentStep?.label_i18n[locale] ?? currentStep?.label_i18n.en ?? currentStep?.label_i18n.nl ?? state.active_step_key;
  const canContinue = !current.error && !!current.result && state.allowed_actions.includes("continue");
  return <div className="workspace-panel">
    <h3>{title ?? (translate(locale,{nl:"Voortgang",en:"Progress",de:"Fortschritt"}))}</h3>
    <p>{state.status.replaceAll("_", " ")}</p>
    {current.error != null && <ApiState error={current.error} retry={current.reload} />}
    {state.history && <ol className="flow-progress" aria-label={translate(locale,{nl:"Voortgang per stap",en:"Step progress",de:"Fortschritt pro Schritt"})}>{state.history.map(run => <li key={run.id}><strong>{run.step_key.replaceAll("_", " ")}</strong><small>{run.status.replaceAll("_", " ")}{run.finished_at ? " · " + new Date(run.finished_at).toLocaleString(locale) : ""}</small></li>)}</ol>}
    {currentStep?.deadline_at && <p>{translate(locale,{nl:"Deadline actieve stap",en:"Active step deadline",de:"Frist des aktiven Schritts"})}: <time dateTime={currentStep.deadline_at}>{new Date(currentStep.deadline_at).toLocaleString(locale)}</time></p>}
    {state.wake_at && <p>{translate(locale,{nl:"Volgende controle",en:"Next scheduled check",de:"Nächste geplante Prüfung"})}: <time dateTime={state.wake_at}>{new Date(state.wake_at).toLocaleString(locale)}</time></p>}
    {state.blockers.length > 0 && <ul>{state.blockers.map(({ code, action }, index) => <li key={code + index}>{code.toLowerCase().replaceAll("_", " ")}{action === "verify_contact" ? <> · <Link href={`/${locale}/verify-email`}>{translate(locale,{nl:"E-mail verifiëren",en:"Verify your email",de:"E-Mail bestätigen",fr:"Vérifier votre e-mail"})}</Link></> : action === "await_review" ? <p>{translate(locale,{nl:"Je gegevens wachten op beoordeling. Vernieuw de status na bericht van je beoordelaar.",en:"Your evidence is awaiting review. Refresh after your reviewer responds.",de:"Ihre Nachweise warten auf Prüfung. Aktualisieren Sie, sobald Ihr Prüfer geantwortet hat."})}</p> : action === "wait" ? <p>{translate(locale,{nl:"Deze stap gaat verder na de geplande controle.",en:"This step resumes after the scheduled check.",de:"Dieser Schritt wird nach der geplanten Prüfung fortgesetzt."})}</p> : action === "check_email_delivery" ? <p>{translate(locale,{nl:"Controleer je inbox. Bij een onzekere bezorging moet een beheerder de provider controleren.",en:"Check your inbox. If delivery is uncertain, an administrator must verify provider acceptance.",de:"Prüfen Sie Ihren Posteingang. Ist die Zustellung unsicher, muss ein Administrator die Annahme beim Anbieter prüfen."})}</p> : action === "open_form" || action === "open_kyc" ? <p>{translate(locale,{nl:"Open het vereiste formulier hieronder en voltooi je gegevens.",en:"Open the required form below and complete your evidence.",de:"Öffnen Sie das erforderliche Formular unten und vervollständigen Sie Ihre Nachweise."})}</p> : <button type="button" onClick={current.reload}>{translate(locale,{nl:"Status opnieuw controleren",en:"Recheck step status",de:"Schrittstatus erneut prüfen"})}</button>}</li>)}</ul>}
    <div className="workspace-actions">
      {canContinue && currentStep?.form_id && <button type="button" disabled={pending} onClick={() => void act("form")}>{translate(locale,{nl:"Formulier openen",en:"Open form",de:"Formular öffnen"})}</button>}
      {canContinue && currentStep?.form_actions?.map(({ action_key: key }) => <button key={key} type="button" disabled={pending} onClick={() => void act("form", key)}>{key.replaceAll("_", " ")}</button>)}
      {canContinue && <button type="button" disabled={pending} onClick={() => void act("continue")}>{translate(locale,{nl:"Doorgaan",en:"Continue",de:"Weiter"})}</button>}
      {!current.error && !!current.result && state.allowed_actions.includes("skip") && <button type="button" disabled={pending} onClick={() => void act("skip")}>{translate(locale,{nl:"Overslaan",en:"Skip",de:"Überspringen"})}</button>}
    </div>
    <button type="button" onClick={current.reload}>{translate(locale,{nl:"Stap vernieuwen",en:"Refresh step",de:"Schritt aktualisieren"})}</button>
    {account.capabilities.includes("integrations.manage") && currentStep?.email_delivery_ids?.map(id => <DeliveryRecovery key={id} deliveryId={id} />)}
    {failure != null && <ApiState error={failure} retry={() => { setFailure(undefined); refresh(); }} />}
    {formId && <ApiState error={submission.error} retry={submission.reload}>{submission.result &&
      <SubmissionEditor key={formId + ":" + submission.result.data.version} submission={submission.result.data} locale={locale}
        expired={false} onChanged={(next) => { setFormId(next ?? ""); refresh(); }} />}
    </ApiState>}
  </div>;
}
