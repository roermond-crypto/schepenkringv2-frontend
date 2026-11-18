import type { Section } from "./cms";
import type { WorkflowValidationResponse } from "./workflow-contract";

export type Step = { key: string; label_i18n: Record<string, string>; type: string; is_required: boolean; config?: Record<string, unknown>; permission_key?: string | null; timeout_minutes?: number | null; actions?: unknown[] };
export type Edge = { from: string; to: string; priority: number; condition: unknown; is_default: boolean };
export type Graph = { locale: string; role_keys: string[]; steps: Step[]; edges: Edge[] };
export type MailSchema = { default_locale: string; subject_i18n: Record<string, string>; body_structured_i18n: Record<string, Section[]>; allowed_variables_json: string[] };
export type Revision = { id: string; version_no: number; status: string; schema?: Graph | MailSchema };
export type Definition = { id: string; key: string; name: string; status: string; version: number; category?: string; purpose?: string; target_role_group?: string; active_version_id?: string | null; latest_version?: Revision };
export type Validation = Omit<WorkflowValidationResponse["data"], "impact"> & { impact?: { token: string; existing_instances?: number; pinned_workflow_steps?: number; pinned_workflow_actions?: number } | null };
export function validationIssues(result: Validation) {
  const errors = Array.isArray(result.errors) ? result.errors.map(error => typeof error === "object" && error !== null ? error as {node?: string; code: string} : {code: String(error)}) : Object.entries(result.errors).flatMap(([node, messages]) => messages.map(code => ({node, code})));
  return [...errors, ...result.blockers];
}
export function orderGraph(graph: Graph): Graph {
  const remaining = [...graph.steps], ordered: Step[] = [];
  while (remaining.length) {
    const index = remaining.findIndex(step => !graph.edges.some(edge => edge.to === step.key && remaining.some(s => s.key === edge.from)));
    if (index < 0) return { ...graph, steps: [...ordered, ...remaining] };
    ordered.push(...remaining.splice(index, 1));
  }
  return { ...graph, steps: ordered };
}
export const roles = ["buyer", "seller", "broker", "location_staff", "location_manager", "super_admin"];
export const stepTypes = ["entry", "verify", "email", "form", "review", "manual", "timer", "contract", "payment", "done"];
export const variables = ["user.first_name", "brand.name", "brand.logo_url", "workflow.step_url"];
export function initialGraph(role = "buyer"): Graph {
  return { locale: "en", role_keys: [role], steps: [
    { key: "start", label_i18n: { en: "Start", nl: "Start" }, type: "entry", is_required: true },
    { key: "verify_email", label_i18n: { en: "Verify email", nl: "E-mail verifiëren" }, type: "verify", is_required: true, config: { completion_condition: { fact: "email_verified", op: "eq", value: true } } },
    { key: "ready", label_i18n: { en: "Dashboard ready", nl: "Dashboard gereed" }, type: "done", is_required: true },
  ], edges: [ { from: "start", to: "verify_email", priority: 0, condition: true, is_default: true }, { from: "verify_email", to: "ready", priority: 0, condition: true, is_default: true } ] };
}
export const initialMail: MailSchema = { default_locale: "en", subject_i18n: { en: "Welcome to {{brand.name}}" }, body_structured_i18n: { en: [{ id: "welcome", type: "cta", title: "Welcome {{user.first_name}}", body: "Continue your registration to get started.", cta: { label: "Continue registration", href: "{{workflow.step_url}}" } } ] }, allowed_variables_json: [...variables] };
