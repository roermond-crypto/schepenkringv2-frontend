import { api } from "./api-client";

export type IntakeStatus = { id: string; status: string; phase: string; progress: number; version: number; resume_expires_at: string };
export type Upload = { id: string; kind: string; status: string; error_code?: string; session_version: number };
export type Resume = { id: string; token: string };
export const resumeKey = "nauticsecure.seller-intake";
export const groups: Record<string, string> = { exterior: "Exterieur", interior: "Interieur", engine: "Motor", helm: "Stuurstand", galley: "Kombuis", cabin: "Hutten", equipment: "Uitrusting", document: "Documenten", unknown: "Nog indelen" };

export function intakeApi<T>(resume: Resume, suffix: string, options: Parameters<typeof api>[1] = {}) {
  return api<T>(`/seller-intakes/${encodeURIComponent(resume.id)}${suffix}`, { ...options, headers: { "X-Intake-Token": resume.token } });
}

export function resumeFragment(resume: Resume) {
  return new URLSearchParams({ intake: resume.id, token: resume.token }).toString();
}

export function readResume(): Resume | null {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const stored = sessionStorage.getItem(resumeKey);
  const value = params.has("intake") ? { id: params.get("intake"), token: params.get("token") } : stored ? JSON.parse(stored) : null;
  if (params.has("intake") && (!value?.id || !value?.token)) throw new Error("Invalid resume link");
  return value && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(value.id) && typeof value.token === "string" && value.token.length > 0 ? value : null;
}

export function sellerReviewReturn(search: string) {
  const params = new URLSearchParams(search);
  const path = params.get("next") ?? "";
  return params.get("return") === "intake" && /^(?:\/dashboard\/intakes\/[0-9A-HJKMNP-TV-Z]{26}\/review\/[0-9A-HJKMNP-TV-Z]{26}|\/nl\/verkopen\/beoordelen\/[0-9A-HJKMNP-TV-Z]{26})$/i.test(path) ? path : "";
}
