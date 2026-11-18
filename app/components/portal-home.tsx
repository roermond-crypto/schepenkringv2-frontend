"use client";

import Link from "next/link";
import { useState } from "react";
import { mutation } from "../api-client";
import { calendarHref } from "../calendar";
import { ApiState, useApi } from "./api-state";
import { SubmissionEditor, type Submission } from "./participant-kyc";
import { AccountDetails, useSession } from "./session-workspace";
import { UpcomingSchedule } from "./viewing-flow";
import { DealSummary } from "./deal-workspace";
import "../workflows.css";

type Locale = "en" | "nl";
type Instance = {
  id: string; workflow_id: string; version: number; status: string; active_step_key: string | null;
  active_step?: { type: string; label_i18n: Record<string, string>; form_id?: string | null; form_actions?: { action_key: string }[] } | null;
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
  const nl = locale === "nl";
  if (!activeRole) return <><AccountDetails locale={locale} /><section className="workspace-panel">
    <p>{nl ? "Kies een toegewezen rol om verder te gaan." : "Choose an assigned role to continue."}</p>
  </section></>;
  const role = activeRole.key;
  const participant = role === "buyer" || role === "seller";
  const name = role === "buyer" ? (nl ? "Koper" : "Buyer") : role === "seller" ? (nl ? "Verkoper" : "Seller") : role.replaceAll("_", " ");
  const ready = participant && account.navigation.includes(role + "_dashboard") && account.readiness[role]?.mode === "full";
  const onboarding = participant && account.navigation.includes(role + "_onboarding") && account.readiness[role]?.mode === "onboarding_only";
  const home = "/" + locale + "/dashboard";

  return <>
    <section className="workspace-panel">
      <h1>{name} · {onboarding ? "Onboarding" : ready ? "Dashboard" : nl ? "Werkruimte" : "Workspace"}</h1>
      {onboarding && <p>{nl ? "Voltooi de stappen voor deze rol om je dashboard te openen." : "Complete the steps for this role to unlock your dashboard."}</p>}
      {ready && <p>{nl ? "Je onboarding voor deze rol is voltooid." : "You’ve completed onboarding for this role."}</p>}
      {participant && !ready && !onboarding && <p>{nl ? "Deze rol is momenteel niet beschikbaar." : "This role is currently unavailable."}</p>}
      <div className="workspace-actions">
        {ready && <Link href={home + "/kyc"}>{nl ? "Identiteitscontrole" : "Identity verification"}</Link>}
        {(ready || !participant) && account.capabilities.includes("conversations.read") &&
          <Link href={home + "/chat"}>{nl ? "Berichten" : "Messages"}</Link>}
      </div>
    </section>
    {(ready || !participant) && account.capabilities.includes("cases.view") && <><DealSummary locale={locale} /><Link href={home + "/admin/biddings"}>{nl ? "Dossiers en biedingen openen" : "Open cases and offers"}</Link></>}
    {(ready || !participant) && account.capabilities.includes("appointments.view") && <section className="workspace-panel">
      <h2>{participant ? (nl ? "Komende bezichtigingen" : "Upcoming viewings") : (nl ? "Komende afspraken" : "Upcoming appointments")}</h2>
      <UpcomingSchedule locale={locale} viewingsOnly={participant} />
      <Link href={calendarHref(locale)}>{nl ? "Volledige kalender" : "Open full calendar"}</Link>
    </section>}
    {onboarding && <Onboarding key={[role, activeRole.scope_type, activeRole.scope_id].join(":")} role={role} locale={locale} />}
    <AccountDetails locale={locale} heading="h2" />
  </>;
}

function Onboarding({ role, locale }: { role: string; locale: Locale }) {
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
        workflow_id: workflowId, role_key: role, subject_type: "user", subject_id: account.id, change_reason: "Begin own onboarding",
      });
      setInstancePage(1); refresh();
    } catch (failure) { setError(failure); }
    finally { setPending(false); }
  }
  return <section className="workspace-panel"><h2>{nl ? "Onboardingstappen" : "Onboarding steps"}</h2>
    {!canView ? <p>{nl ? "Er is geen onboarding beschikbaar in deze context." : "Onboarding isn’t available in this context."}</p> :
      <ApiState error={state.error} retry={state.reload}>{result && <>
        {result.available.filter(({ category }) => category === "onboarding").map((workflow) => {
          const started = result.instances.some(({ workflow_id }) => workflow_id === workflow.workflow_id);
          return <div key={workflow.workflow_id} className="workspace-actions"><strong>{workflow.name}</strong>
            {canAct && !started && <button type="button" disabled={pending} onClick={() => void start(workflow.workflow_id)}>{nl ? "Onboarding starten" : "Start onboarding"}</button>}
          </div>;
        })}
        {result.instances.filter((instance) => result.available.some((workflow) =>
          workflow.category === "onboarding" && workflow.workflow_id === instance.workflow_id)).map((instance) =>
          <OnboardingStep key={instance.id} instance={instance} locale={locale} />)}
        {result.available.length === 0 && <p>{nl ? "Er is nog geen onboarding gepubliceerd." : "Onboarding hasn’t been published for this role yet."}</p>}
        <WorkflowPages label={nl ? "Trajecten" : "Workflows"} page={availablePage} last={result.pagination.available_last_page} select={setAvailablePage} />
        <WorkflowPages label={nl ? "Voortgang" : "Progress"} page={instancePage} last={result.pagination.instances_last_page} select={setInstancePage} />
      </>}</ApiState>}
    {error != null && <ApiState error={error} />}
    <button type="button" onClick={() => refresh()}>{nl ? "Status vernieuwen" : "Refresh status"}</button>
  </section>;
}

function WorkflowPages({ label, page, last, select }: { label: string; page: number; last: number; select: (page: number) => void }) {
  return last > 1 ? <div className="workspace-actions">
    <span>{label} · {page} / {last}</span>
    <button type="button" disabled={page <= 1} onClick={() => select(page - 1)}>←</button>
    <button type="button" disabled={page >= last} onClick={() => select(page + 1)}>→</button>
  </div> : null;
}

function OnboardingStep({ instance, locale }: { instance: Instance; locale: Locale }) {
  const { refresh } = useSession();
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
        setFormId(""); refresh();
      }
    } catch (error) { setFailure(error); current.reload(); }
    finally { setPending(false); }
  }

  const title = currentStep?.label_i18n[locale] ?? currentStep?.label_i18n.en ?? currentStep?.label_i18n.nl ?? state.active_step_key;
  const canContinue = !current.error && !!current.result && state.allowed_actions.includes("continue");
  return <div className="workspace-panel">
    <h3>{title ?? (nl ? "Voortgang" : "Progress")}</h3>
    <p>{state.status.replaceAll("_", " ")}</p>
    {current.error != null && <ApiState error={current.error} retry={current.reload} />}
    {state.history && <ol className="flow-progress" aria-label={nl ? "Voortgang per stap" : "Step progress"}>{state.history.map(run => <li key={run.id}><strong>{run.step_key.replaceAll("_", " ")}</strong><small>{run.status.replaceAll("_", " ")}{run.finished_at ? " · " + new Date(run.finished_at).toLocaleString(locale) : ""}</small></li>)}</ol>}
    {state.wake_at && <p>{nl ? "Volgende controle" : "Next scheduled check"}: <time dateTime={state.wake_at}>{new Date(state.wake_at).toLocaleString(locale)}</time></p>}
    {state.blockers.length > 0 && <ul>{state.blockers.map(({ code }, index) => <li key={code + index}>{code.toLowerCase().replaceAll("_", " ")}</li>)}</ul>}
    <div className="workspace-actions">
      {canContinue && currentStep?.form_id && <button type="button" disabled={pending} onClick={() => void act("form")}>{nl ? "Formulier openen" : "Open form"}</button>}
      {canContinue && currentStep?.form_actions?.map(({ action_key: key }) => <button key={key} type="button" disabled={pending} onClick={() => void act("form", key)}>{key.replaceAll("_", " ")}</button>)}
      {canContinue && <button type="button" disabled={pending} onClick={() => void act("continue")}>{nl ? "Doorgaan" : "Continue"}</button>}
      {!current.error && !!current.result && state.allowed_actions.includes("skip") && <button type="button" disabled={pending} onClick={() => void act("skip")}>{nl ? "Overslaan" : "Skip"}</button>}
    </div>
    {failure != null && <ApiState error={failure} retry={() => { setFailure(undefined); refresh(); }} />}
    {formId && <ApiState error={submission.error} retry={submission.reload}>{submission.result &&
      <SubmissionEditor key={formId + ":" + submission.result.data.version} submission={submission.result.data} locale={locale}
        expired={false} onChanged={(next) => { setFormId(next ?? ""); refresh(); }} />}
    </ApiState>}
  </div>;
}
