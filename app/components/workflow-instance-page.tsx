"use client";

import { ApiState, useApi } from "./api-state";
import { OnboardingStep, type Instance } from "./portal-home";
import { useSession } from "./session-workspace";
import { translator, type Locale } from "../i18n";

/** Direct workflow link (`/{locale}/dashboard/workflow-instances/{id}`), shown in the workspace language. */
export function WorkflowInstancePage({ id, locale }: { id: string; locale: Locale }) {
  const { revision } = useSession();
  const t = translator(locale);
  const valid = /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id);
  const state = useApi<Instance>(valid ? `/workflow-instances/${encodeURIComponent(id)}` : null);
  return <section className="workspace-panel">
    <h1>{t({ nl: "Voortgang workflow", en: "Workflow progress", de: "Workflow-Fortschritt", fr: "Progression du parcours" })}</h1>
    <p>{t({
      nl: "Voortgang en beschikbare acties gelden voor de rol die je nu hebt gekozen. Wordt de toegang geweigerd, kies dan de rol van dit traject.",
      en: "Progress and available actions apply to the currently selected role. Switch to the journey’s role if access is denied.",
      de: "Fortschritt und verfügbare Aktionen gelten für die aktuell gewählte Rolle. Wird der Zugriff verweigert, wechseln Sie zur Rolle dieses Ablaufs.",
      fr: "La progression et les actions disponibles dépendent du rôle sélectionné. Si l’accès est refusé, passez au rôle de ce parcours.",
    })}</p>
    {valid
      ? <ApiState error={state.error} retry={state.reload}>{state.result && <OnboardingStep key={id + revision} instance={state.result.data} locale={locale} />}</ApiState>
      : <p role="alert">{t({ nl: "Deze workflowlink is ongeldig.", en: "This workflow link is invalid.", de: "Dieser Workflow-Link ist ungültig.", fr: "Ce lien de parcours n’est pas valide." })}</p>}
  </section>;
}
