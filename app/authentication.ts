import type { Locale } from "./i18n";
export type MfaStatus = {
  state: "authentication_complete" | "verification_required" | "enrollment_required" | "recovery_required";
  required: boolean;
  enrolled: boolean;
  session_verified: boolean;
  fresh_verified: boolean;
  methods: string[];
  return_to: string;
  session_mfa_enabled: boolean;
  passkeys_available: boolean;
  passkey_count?: number;
  /** Enrolment methods offered to an account without a factor, in the server's policy order (passkey first by default). */
  enrollment_methods?: ("passkey" | "totp")[];
  /** Second factors this account's roles accept (a passkey-only role lists just "passkey"). */
  permitted_methods?: ("passkey" | "totp" | "recovery_code")[];
  /** Staff session not started with the password: MFA cannot complete until the user signs in again with the password. */
  password_sign_in_required?: boolean;
};

export function authLocale(path: string): Locale {
  const prefix = path.match(/^\/(nl|en|de|fr)(?:\/|$)/)?.[1];
  const query = new URL(path, "https://local.invalid").searchParams.get("locale");
  return (prefix ?? (query === "en" || query === "de" || query === "fr" ? query : "nl")) as Locale;
}

/** Only local business destinations; never return to an authentication flow. */
export function safeAuthReturn(value: string | null | undefined, fallback = "/nl/dashboard"): string {
  if (!value || !/^\/(?!\/)/.test(value) || /[\\\u0000-\u0020%#]/.test(value.split("?")[0]) || /[\\\u0000-\u001f]/.test(value)) return fallback;
  const url = new URL(value, "https://local.invalid");
  if (url.origin !== "https://local.invalid" || /^\/(?:api(?:\/|$)|(?:(?:en|nl|de|fr)\/)?(?:login|auth|m|forgot-password|reset-password|signup)(?:\/|$))/i.test(url.pathname)) return fallback;
  // Tokens and other secrets must never become redirect query parameters.
  if ([...url.searchParams.keys()].some(key => /token|secret|password|code/i.test(key))) return fallback;
  return url.pathname + url.search;
}

export function mfaHref(returnTo: string, fresh = false): string {
  const locale = authLocale(returnTo);
  const params = new URLSearchParams({ locale, return_to: safeAuthReturn(returnTo, `/${locale}/dashboard`) });
  if (fresh) params.set("purpose", "sensitive");
  params.delete("locale");
  return `/${locale}/login/mfa?` + params;
}

export function redirectForMfa(details: unknown): void {
  if (typeof window === "undefined" || /^(?:\/(?:nl|en|de|fr))?\/login\/mfa\/?$/.test(window.location.pathname)) return;
  const fresh = !details || typeof details !== "object" || !("fresh_required" in details) || details.fresh_required !== false;
  window.location.replace(mfaHref(window.location.pathname + window.location.search, fresh) + "&required=1");
}
