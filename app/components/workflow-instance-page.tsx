"use client";

import { ApiState, useApi } from "./api-state";
import { OnboardingStep, type Instance } from "./portal-home";
import { useSession } from "./session-workspace";

export function WorkflowInstancePage({ id }: {id: string}) {
  const { revision } = useSession();
  const valid = /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id);
  const state = useApi<Instance>(valid ? `/workflow-instances/${encodeURIComponent(id)}` : null);
  return <section className="workspace-panel"><h1>Workflow progress</h1><p>Progress and available actions apply to the currently selected role. Switch to the journey’s role if access is denied.</p>{valid ? <ApiState error={state.error} retry={state.reload}>{state.result && <OnboardingStep key={id + revision} instance={state.result.data} locale="en" />}</ApiState> : <p role="alert">This workflow link is invalid.</p>}</section>;
}
