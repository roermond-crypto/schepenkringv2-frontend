import { api } from "./api-client";

export type ConsentStates = Record<"analytics_storage" | "ad_storage" | "ad_user_data" | "ad_personalization", "granted" | "denied">;
export const deniedConsent: ConsentStates = { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
export const consentKey = "nauticsecure.analytics-consent.v1";
type Receipt = { states: ConsentStates; token?: string; version?: number; client_id?: string; session_id?: string; last_activity?: number; pending?: boolean; touch?: Record<string, string> };
declare global { interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } }
let initialized = false;
let loaded = false;
let writing = false;
let paused = false;
const measurement = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID ?? "";
const container = process.env.NEXT_PUBLIC_GTM_ID ?? "";

export function readConsent(): Receipt {
  try {
    const value = JSON.parse(localStorage.getItem(consentKey) ?? "null");
    if (!value || !Object.keys(deniedConsent).every(key => ["granted", "denied"].includes(value.states?.[key]))) return { states: deniedConsent };
    return value;
  }
  catch { return { states: deniedConsent }; }
}
function save(value: Receipt) {
  localStorage.setItem(consentKey, JSON.stringify(value));
  window.dispatchEvent(new Event("analytics-consent-change"));
}
export function initConsent() {
  if (initialized) return;
  initialized = true;
  window.dataLayer ??= [];
  window.gtag ??= function () { window.dataLayer!.push(arguments); };
  window.gtag("consent", "default", deniedConsent);
  window.gtag("set", "ads_data_redaction", true);
  window.gtag("set", "url_passthrough", false);
}
export function publicAnalyticsPath(path: string) {
  return /^\/(nl|en|de|fr)(\/|$)/.test(path) && !/\/(dashboard|auth|signup|register|legal|beoordelen)(\/|$)/.test(path);
}
export function cleanAnalyticsText(input: string, max = 120) {
  const value = input.trim().toLowerCase();
  return value.length <= max && /^[\p{L}\p{N} ._/-]+$/u.test(value) && !/@|\d[\d\s-]{7,}\d|https?:|www\./i.test(value) ? value : "";
}
function touch() {
  const params = new URLSearchParams(location.search);
  const result: Record<string, string> = { landing_path: location.pathname.slice(0, 255) };
  for (const [key, limit] of [["source", 120], ["medium", 64], ["campaign", 160]] as const) {
    const value = cleanAnalyticsText(params.get("utm_" + key) ?? "", limit);
    if (value) result[key] = value;
  }
  return result;
}
export function resumeTracking() {
  initConsent();
  const receipt = readConsent();
  if (paused || receipt.pending || receipt.states.analytics_storage !== "granted" || !receipt.token || !publicAnalyticsPath(location.pathname)) {
    window.gtag!("consent", "update", deniedConsent); return;
  }
  if (Date.now() - (receipt.last_activity ?? Number(receipt.session_id) * 1000) > 30 * 60 * 1000) {
    void updateConsent(receipt.states).catch(error => window.dispatchEvent(new CustomEvent("analytics-consent-error", { detail: error })));
    return;
  }
  if (!receipt.last_activity || Date.now() - receipt.last_activity > 60_000) {
    try { localStorage.setItem(consentKey, JSON.stringify({ ...receipt, last_activity: Date.now() })); }
    catch { paused = true; window.gtag!("consent", "update", deniedConsent); return; }
  }
  window.gtag!("consent", "update", receipt.states);
  if (/^GTM-[A-Z0-9]+$/.test(container)) window.dataLayer!.push({ analytics_client_id: receipt.client_id, analytics_session_id: receipt.session_id });
  if (loaded) return;
  if (!/^GTM-[A-Z0-9]+$/.test(container) && !/^G-[A-Z0-9]+$/.test(measurement)) return;
  loaded = true;
  const script = document.createElement("script"); script.async = true;
  if (/^GTM-[A-Z0-9]+$/.test(container)) {
    window.dataLayer!.push({ "gtm.start": Date.now(), event: "gtm.js", analytics_client_id: receipt.client_id, analytics_session_id: receipt.session_id });
    script.src = `https://www.googletagmanager.com/gtm.js?id=${container}`;
  } else {
    window.gtag!("js", new Date());
    window.gtag!("config", measurement, { send_page_view: false, client_id: receipt.client_id, session_id: receipt.session_id, ignore_referrer: true, page_location: location.origin + location.pathname, page_referrer: "", page_title: "Public website", allow_google_signals: false, allow_ad_personalization_signals: false });
    script.src = `https://www.googletagmanager.com/gtag/js?id=${measurement}`;
  }
  document.head.appendChild(script);
}
export async function updateConsent(states: ConsentStates) {
  if (writing) return;
  writing = true;
  try {
    initConsent();
    paused = true;
    window.gtag!("consent", "update", deniedConsent);
    const old = readConsent();
    const granted = states.analytics_storage === "granted";
    const numbers = crypto.getRandomValues(new Uint32Array(2));
    const next: Receipt = { ...old, states, pending: true,
      client_id: granted ? old.client_id ?? `${Date.now()}.${100000 + numbers[0]}` : undefined,
      session_id: granted ? (old.session_id && Date.now() - (old.last_activity ?? Number(old.session_id) * 1000) <= 30 * 60 * 1000 ? old.session_id : String(Math.floor(Date.now() / 1000))) : undefined,
      last_activity: granted ? Date.now() : undefined,
      touch: granted ? old.touch ?? touch() : undefined };
    // Stop locally before attempting withdrawal on the server; keep the receipt for retry.
    save(next);
    window.gtag!("consent", "update", deniedConsent);
    if (!granted) {
      for (const cookie of document.cookie.split(";")) {
        const name = cookie.trim().split("=")[0];
        if (!/^(_ga|_gid|_gat|_gcl)/.test(name)) continue;
        document.cookie = `${name}=; Max-Age=0; path=/`;
        const parts = location.hostname.split(".");
        for (let i = 0; i < parts.length - 1; i++) document.cookie = `${name}=; Max-Age=0; path=/; domain=.${parts.slice(i).join(".")}`;
      }
    }
    const { data } = await api<{ consent_token: string | null; version: number }>("/analytics/consent", {
      method: "POST", version: old.version, body: { ...states, ...(old.token ? { consent_token: old.token } : {}), client_id: next.client_id, session_id: next.session_id },
    });
    save({ ...next, pending: false, token: data.consent_token ?? old.token, version: data.version });
    paused = false;
    window.dispatchEvent(new Event("analytics-consent-change"));
    resumeTracking();
  } finally { writing = false; }
}
export function consentedAttribution() {
  if (typeof window === "undefined") return undefined;
  const receipt = readConsent();
  if (paused || receipt.pending || receipt.states.analytics_storage !== "granted" || !receipt.token) return undefined;
  if (Date.now() - (receipt.last_activity ?? Number(receipt.session_id) * 1000) > 30 * 60 * 1000) return undefined;
  return { ...receipt.touch, consent_state: "granted", consent_token: receipt.token, client_id: receipt.client_id, session_id: receipt.session_id };
}
export function captureConsentedCampaign() {
  const saved = readConsent();
  if (!consentedAttribution() || !publicAnalyticsPath(location.pathname)) return;
  const next = touch();
  if (next.source || next.medium || next.campaign) save({ ...saved, touch: next });
}
const events = new Set(["page_view", "view_item_list", "select_item", "view_item", "search", "filter_applied", "sort_applied", "gallery_opened", "photo_viewed", "favorite_added", "yacht_shared", "phone_clicked", "email_clicked", "contact_clicked", "map_opened", "brochure_downloaded", "compare_yachts"]);
const params = new Set(["listing_public_id", "listing_episode_public_id", "boat_type", "make", "model_family", "length_band", "price_band", "language", "search_term_normalized", "result_count", "filter_name", "cta_position", "page_location", "page_referrer", "page_title"]);
export function trackAnalytics(event: string, values: Record<string, string | number> = {}) {
  if (!events.has(event) || !consentedAttribution() || !publicAnalyticsPath(location.pathname)) return;
  resumeTracking();
  if (!loaded || !consentedAttribution()) return;
  const safe = Object.fromEntries(Object.entries(values).filter(([key]) => params.has(key)));
  if (typeof safe.search_term_normalized === "string") safe.search_term_normalized = cleanAnalyticsText(safe.search_term_normalized);
  const itemIds = String(values.item_ids ?? values.listing_public_id ?? "").split(",").filter(id => /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id)).slice(0, 200);
  const payload = { ...safe, ...(itemIds.length && ["view_item", "select_item", "view_item_list"].includes(event) ? { items: itemIds.map(item_id => ({ item_id })) } : {}), session_id: readConsent().session_id, event_id: crypto.randomUUID(), schema_version: "1", consent_state: "granted" };
  if (/^GTM-[A-Z0-9]+$/.test(container)) window.dataLayer!.push({ event, ...payload });
  else window.gtag!("event", event, payload);
}
/** Consent value for first-party video playback reports: only a live granted receipt counts; anything else tells the server to keep nothing. */
export function videoConsentState(): "granted" | "denied" | "unknown" {
  if (consentedAttribution()) return "granted";
  const receipt = readConsent();
  return receipt.token && receipt.states.analytics_storage === "denied" ? "denied" : "unknown";
}
const playbackKey = (slug: string) => `nauticsecure.video-playback:${slug}`;
/** Remembers the server's playback ID (consented sessions only) so the inquiry/offer form can pass it as `video_playback_id`. */
export function rememberVideoPlayback(slug: string, playbackId: string | null) {
  try {
    if (playbackId && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(playbackId)) sessionStorage.setItem(playbackKey(slug), JSON.stringify({ id: playbackId, at: Date.now() }));
    else sessionStorage.removeItem(playbackKey(slug));
  } catch { /* Attribution is optional. */ }
}
/** Latest playback ID for this listing within the server's 24-hour attribution window, and only while consent is granted. */
export function videoPlaybackFor(slug: string): string | undefined {
  if (typeof window === "undefined" || !consentedAttribution()) return undefined;
  try {
    const saved = JSON.parse(sessionStorage.getItem(playbackKey(slug)) ?? "null");
    return saved && typeof saved.id === "string" && Date.now() - Number(saved.at) < 24 * 60 * 60 * 1000 ? saved.id : undefined;
  } catch { return undefined; }
}
