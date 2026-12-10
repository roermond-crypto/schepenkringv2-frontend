"use client";

import { useApi } from "./api-state";
import { nextAction } from "./sales-context";
import { term } from "../i18n-terms";
import { translate, type Locale } from "../i18n";

/** `completion` on GET /cases/{case}: the server's own completion readiness (contract gate, payment gate, open workflow steps). */
export type CaseCompletion = {
  contract_signed: boolean; invoices_paid: boolean; ready: boolean; workflow_pending_count: number;
  workflow_pending: { workflow_instance_id: string; party_role: string; status: string; step_key: string; step_type: string; step_label: Record<string, string> | null }[];
};
export type DealProgressState = { signed: boolean; paid: boolean; ready: boolean; workflowOpen: number; nextStep?: Record<string, string> | null };

/**
 * The server keeps a case at contract_pending until the sale is completed. What is still missing (verified contract,
 * paid invoices, a required step of a configured workflow) comes from the case's server-side completion readiness,
 * never from guessing on stage/contract/invoice alone. Only contract_pending cases fetch anything; a screen that already
 * loaded the case passes its `completion` in.
 */
export function useDealProgress(caseId: string, stage: string, loaded?: CaseCompletion): DealProgressState {
  const pending = stage === "contract_pending";
  const record = useApi<{ completion?: CaseCompletion }>(pending && !loaded && caseId ? "/cases/" + encodeURIComponent(caseId) : null);
  const completion = pending ? loaded ?? record.result?.data.completion : undefined;
  return {
    signed: !!completion?.contract_signed, paid: !!completion?.invoices_paid, ready: !!completion?.ready,
    workflowOpen: completion?.workflow_pending_count ?? 0, nextStep: completion?.workflow_pending[0]?.step_label,
  };
}

export function stageLabel(stage: string, signed: boolean, locale: Locale) {
  return term(locale, "caseStage", stage === "contract_pending" && signed ? "contract_signed" : stage);
}

const label = (value: Record<string, string> | null | undefined, locale: Locale) => value ? value[locale] ?? value.nl ?? value.en ?? Object.values(value)[0] : undefined;

/** Broker's next step: "Complete the sale" only when the server reports the case ready, otherwise what still blocks it. */
export function brokerNext(stage: string, progress: DealProgressState, locale: Locale) {
  if (!progress.signed) return nextAction(stage, locale);
  if (!progress.paid) return translate(locale, { nl: "Betaling opvolgen", en: "Follow up payment", de: "Zahlung nachverfolgen", fr: "Suivre le paiement" });
  if (progress.workflowOpen > 0) {
    const step = label(progress.nextStep, locale);
    const prefix = translate(locale, { nl: "Workflowstap afronden", en: "Finish workflow step", de: "Workflow-Schritt abschließen", fr: "Terminer l’étape du workflow" });
    return step ? `${prefix}: ${step}` : prefix;
  }
  return progress.ready
    ? translate(locale, { nl: "Verkoop afronden", en: "Complete the sale", de: "Verkauf abschließen", fr: "Finaliser la vente" })
    : translate(locale, { nl: "Status controleren", en: "Check the dossier status", de: "Dossierstatus prüfen", fr: "Vérifier le statut du dossier" });
}

/** Stage and next step for one row of a list (hooks cannot run inside a map). */
export function DealProgress({ caseId, stage, children }: { caseId: string; stage: string; children: (progress: DealProgressState) => React.ReactNode }) {
  return <>{children(useDealProgress(caseId, stage))}</>;
}
