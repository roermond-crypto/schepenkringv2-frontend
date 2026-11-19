export type ScopeType = "platform" | "organization" | "location" | "case";
export type Role = { key: string; scope_type: ScopeType; scope_id: string | null };
export type Account = {
  id: string;
  display_name: string;
  email: string;
  email_verified: boolean;
  status: string;
  roles: Role[];
  capabilities: string[];
  readiness: Record<string, { mode: string; state: string }>;
  permission_version: number;
  active_context: { scope_type: ScopeType; scope_id: string | null };
  navigation: string[];
};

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
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  version?: number;
  idempotencyKey?: string;
  signal?: AbortSignal;
};

export async function api<T>(path: string, options: Options = {}): Promise<Envelope<T>> {
  const method = options.method ?? "GET";
  const headers = new Headers({ Accept: "application/json" });
  if (method !== "GET") {
    if (!csrfToken()) await api<void>("/auth/csrf", { signal: options.signal });
    headers.set("X-XSRF-TOKEN", csrfToken());
  }
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.version !== undefined) headers.set("If-Match", `"${options.version}"`);
  if (options.idempotencyKey) headers.set("Idempotency-Key", options.idempotencyKey);

  const response = await fetch(`/api/v1${path}`, {
    method,
    headers,
    credentials: "same-origin",
    cache: "no-store",
    signal: options.signal,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (response.status === 204) return { data: undefined as T };
  const result: Envelope<T> | null = response.headers.get("content-type")?.includes("json")
    ? await response.json() : null;
  if (!response.ok || !result) {
    if (response.status === 419) await api<void>("/auth/csrf", { signal: options.signal });
    throw new ApiError(
      response.status,
      result?.error?.code ?? "API_UNAVAILABLE",
      response.status >= 500 || !result ? "The API is unavailable. Try again shortly." : result.error?.message ?? "The request failed.",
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
  if (!(error instanceof ApiError)) return "The API could not be reached. Check your connection and try again.";
  if (error.status === 409) return `${error.message} Reload the latest record before retrying.`;
  if (error.status === 419) return "Your session token was refreshed. Try the action again.";
  if (error.status === 429) return "Too many requests. Wait a moment and try again.";
  return error.requestId ? `${error.message} Request ID: ${error.requestId}` : error.message;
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
    throw new ApiError(response.status, failure?.error?.code ?? "UPLOAD_FAILED", failure?.error?.message ?? "The evidence upload failed.");
  }
}
