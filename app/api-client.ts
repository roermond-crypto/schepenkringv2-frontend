import type { Me, Bootstrap } from "./api-types.generated";
import { redirectForMfa } from "./authentication";

export type Account = Me["data"] & Required<Pick<Me["data"], "readiness" | "permission_version" | "active_context">>;
export type Role = Account["roles"][number];
export type ScopeType = Role["scope_type"];
export type PublicBootstrap = Bootstrap["data"];

type Copy = { nl: string; en: string; de: string; fr: string };
/** Interface language for messages built outside React (from the URL; Dutch by default). */
function uiLocale(): keyof Copy {
  if (typeof window === "undefined") return "nl";
  const segment = window.location.pathname.split("/")[1];
  return segment === "en" || segment === "de" || segment === "fr" ? segment : "nl";
}
const say = (copy: Copy) => copy[uiLocale()];
const unavailable: Copy = { nl: "De server is tijdelijk niet bereikbaar. Probeer het zo opnieuw.", en: "The API is unavailable. Try again shortly.", de: "Der Server ist vorübergehend nicht erreichbar. Bitte versuchen Sie es gleich erneut.", fr: "Le serveur est momentanément indisponible. Réessayez dans un instant." };

// Concurrent /me and /bootstrap reads share one request; each caller keeps its own cancellation (see `abortable`).
const foundationReads = new Map<string, Promise<Response>>();

/** Lets one caller stop waiting for a shared request without cancelling it for the other callers. */
function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
  return new Promise<T>((resolve, reject) => {
    const stop = () => reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", stop, { once: true });
    promise.then(value => { signal.removeEventListener("abort", stop); resolve(value); }, error => { signal.removeEventListener("abort", stop); reject(error); });
  });
}

type Envelope<T> = {
  data: T;
  meta?: { request_id?: string; current_page?: number; last_page?: number; next_cursor?: string | null; prev_cursor?: string | null };
  error?: { code: string; message: string; details?: unknown };
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
    public requestId?: string,
  ) {
    super(message);
  }
}

export function csrfToken() {
  const value = document.cookie.split("; ").find((cookie) => cookie.startsWith("XSRF-TOKEN="));
  return value ? decodeURIComponent(value.slice("XSRF-TOKEN=".length)) : "";
}

type Options = {
  headers?: Record<string, string>;
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  version?: number;
  idempotencyKey?: string;
  signal?: AbortSignal;
};

const retries = new WeakMap<Options, number>();

// Non-secret hint that a session may exist (the real session cookie is HttpOnly). Anonymous public pages only call
// /me when it is set, so a visitor without a session produces no 401 in the browser console.
const SESSION_HINT = "ns_session_hint";
export const hasSessionHint = () => typeof document !== "undefined" && document.cookie.split("; ").some(part => part === `${SESSION_HINT}=1`);
export function setSessionHint(on: boolean) {
  if (typeof document === "undefined") return;
  document.cookie = on ? `${SESSION_HINT}=1; Path=/; Max-Age=2592000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}` : `${SESSION_HINT}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export async function api<T>(path: string, options: Options = {}): Promise<Envelope<T>> {
  const method = options.method ?? "GET";
  if (method !== "GET") foundationReads.clear();
  // The API answers generic errors and validation messages in the interface language.
  const headers = new Headers({ "Accept-Language": `${uiLocale()}, en;q=0.8`, ...options.headers, Accept: "application/json" });
  if (method !== "GET") {
    if (!csrfToken()) await api<void>("/auth/csrf", { signal: options.signal });
    headers.set("X-XSRF-TOKEN", csrfToken());
  }
  const multipart = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (options.body !== undefined && !multipart) headers.set("Content-Type", "application/json");
  if (options.version !== undefined) headers.set("If-Match", `"${options.version}"`);
  if (options.idempotencyKey) headers.set("Idempotency-Key", options.idempotencyKey);

  const init: RequestInit = {
    method,
    headers,
    credentials: "same-origin",
    cache: "no-store",
    signal: options.signal,
    body: options.body === undefined ? undefined : multipart ? options.body as FormData : JSON.stringify(options.body),
  };
  const shared = method === "GET" && /^\/(me|bootstrap)(\?|$)/.test(path);
  let pending = shared ? foundationReads.get(path) : undefined;
  if (!pending) {
    pending = fetch(`/api/v1${path}`, shared ? { ...init, signal: undefined } : init);
    if (shared) {
      foundationReads.set(path, pending);
      const clear = () => { if (foundationReads.get(path) === pending) foundationReads.delete(path); };
      void pending.then(clear, clear);
    }
  }
  const response = (await (shared && options.signal ? abortable(pending, options.signal) : pending)).clone();
  // Rate limited reads wait (Retry-After, capped) and try again up to twice before surfacing an error.
  const attempt = retries.get(options) ?? 0;
  if (response.status === 429 && method === "GET" && attempt < 2 && !options.signal?.aborted) {
    const after = Number(response.headers.get("retry-after"));
    const wait = Math.min(6000, Math.max(1500, Number.isFinite(after) && after > 0 ? after * 1000 : 2000 * (attempt + 1)));
    await new Promise(resolve => setTimeout(resolve, wait));
    if (!options.signal?.aborted) {
      const next = { ...options };
      retries.set(next, attempt + 1);
      return api<T>(path, next);
    }
  }
  if (method === "GET" && /^\/me(\?|$)/.test(path)) { if (response.ok) setSessionHint(true); else if (response.status === 401) setSessionHint(false); }
  else if (method !== "GET" && path.startsWith("/auth/") && !path.startsWith("/auth/csrf")) {
    if (path.startsWith("/auth/logout")) setSessionHint(false); else if (response.ok) setSessionHint(true);
  }
  if (response.status === 204) return { data: undefined as T };
  const result: Envelope<T> | null = response.headers.get("content-type")?.includes("json")
    ? await response.json() : null;
  if (!response.ok || !result) {
    if (result?.error?.code === "MFA_REQUIRED") redirectForMfa(result.error.details);
    if (response.status === 419) await api<void>("/auth/csrf", { signal: options.signal });
    throw new ApiError(
      response.status,
      result?.error?.code ?? "API_UNAVAILABLE",
      response.status >= 500 || !result ? say(unavailable) : result.error?.message ?? say({ nl: "Het verzoek is mislukt.", en: "The request failed.", de: "Die Anfrage ist fehlgeschlagen.", fr: "La requête a échoué." }),
      result?.error?.details,
      result?.meta?.request_id ?? response.headers.get("x-request-id") ?? undefined,
    );
  }
  return result;
}

export function mutation<T>(path: string, method: "POST" | "PATCH" | "PUT" | "DELETE", body: unknown, version?: number) {
  return api<T>(path, { method, body, version, idempotencyKey: crypto.randomUUID() });
}

export function errorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return say({ nl: "De server kon niet worden bereikt. Controleer je verbinding en probeer het opnieuw.", en: "The API could not be reached. Check your connection and try again.", de: "Der Server war nicht erreichbar. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.", fr: "Le serveur est injoignable. Vérifiez votre connexion et réessayez." });
  if (error.code === "GATE_BLOCKED") return say({ nl: "De verkoop kan pas worden afgerond als het koopcontract door alle partijen is getekend (bevestigd door DocuSign) en elke factuur van dit dossier is betaald.", en: "The sale can only be completed once the purchase contract is signed by all parties (confirmed by DocuSign) and every invoice of this dossier is paid.", de: "Der Verkauf kann erst abgeschlossen werden, wenn der Kaufvertrag von allen Parteien unterzeichnet (von DocuSign bestätigt) und jede Rechnung dieses Dossiers bezahlt ist.", fr: "La vente ne peut être finalisée qu’une fois le contrat signé par toutes les parties (confirmé par DocuSign) et chaque facture du dossier payée." });
  if (error.status === 409) return `${error.message} ${say({ nl: "Laad de nieuwste versie voordat je het opnieuw probeert.", en: "Reload the latest record before retrying.", de: "Laden Sie die neueste Version, bevor Sie es erneut versuchen.", fr: "Rechargez la dernière version avant de réessayer." })}`;
  if (error.status === 419) return say({ nl: "Je sessie is vernieuwd. Probeer de actie opnieuw.", en: "Your session token was refreshed. Try the action again.", de: "Ihre Sitzung wurde erneuert. Versuchen Sie die Aktion erneut.", fr: "Votre session a été renouvelée. Réessayez l’action." });
  if (error.status === 422 && ["VALIDATION_FAILED", "FORM_VALIDATION_FAILED"].includes(error.code ?? "")) return say({ nl: "Controleer de gemarkeerde velden en probeer het opnieuw.", en: "Check the highlighted fields and try again.", de: "Prüfen Sie die markierten Felder und versuchen Sie es erneut.", fr: "Vérifiez les champs signalés et réessayez." });
  if (error.status === 429) return say({ nl: "Te veel verzoeken. Wacht even en probeer het opnieuw.", en: "Too many requests. Wait a moment and try again.", de: "Zu viele Anfragen. Warten Sie einen Moment und versuchen Sie es erneut.", fr: "Trop de requêtes. Patientez un instant et réessayez." });
  if (error.status === 404 && /not found/i.test(error.message)) return say({ nl: "Dit item bestaat niet of is niet voor je beschikbaar.", en: "This item does not exist or is not available to you.", de: "Dieser Eintrag existiert nicht oder ist für Sie nicht verfügbar.", fr: "Cet élément n’existe pas ou n’est pas disponible pour vous." });
  if (error.status === 403) return say({ nl: "Je hebt geen toegang tot deze actie of dit onderdeel met je huidige rol.", en: "Your current role does not have access to this action or section.", de: "Ihre aktuelle Rolle hat keinen Zugriff auf diese Aktion oder diesen Bereich.", fr: "Votre rôle actuel n’a pas accès à cette action ou à cette section." });
  return error.requestId ? `${error.message} ${say({ nl: "Referentie", en: "Request ID", de: "Referenz", fr: "Référence" })}: ${error.requestId}` : error.message;
}

export function signedApiPath(url: string, expectedPath: string) {
  const signed = new URL(url);
  if (signed.pathname !== "/api/v1" + expectedPath || !signed.searchParams.has("signature")) {
    throw new Error("Unexpected signed API URL");
  }
  return signed.pathname + signed.search;
}

export async function uploadEvidence(url: string, expectedPath: string, file: File) {
  const response = await fetch(signedApiPath(url, expectedPath), {
    method: "PUT",
    credentials: "same-origin",
    headers: { Accept: "application/json", "Content-Type": "application/octet-stream", "X-XSRF-TOKEN": csrfToken() },
    body: file,
  });
  if (!response.ok) {
    const failure = response.headers.get("content-type")?.includes("json") ? await response.json() : null;
    if (failure?.error?.code === "MFA_REQUIRED") redirectForMfa(failure.error.details);
    throw new ApiError(response.status, failure?.error?.code ?? "UPLOAD_FAILED", failure?.error?.message ?? "The evidence upload failed.");
  }
}
