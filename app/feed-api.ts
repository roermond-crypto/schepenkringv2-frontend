import { mutation } from "./api-client";

export type FeedSelection = {
  connection_id: string; partner: string; format: string; schema_version: string; status: string;
  connection_version: number; enabled: boolean; category: string | null; sale_class: string | null;
  selection_version: number | null; allowed_categories?: string[]; allowed_sale_classes?: string[];
  /** "partner": the marketplace's own configured list; "nautix_standard": the generic NautiX codelist (no partner list configured). */
  category_source?: "partner" | "nautix_standard" | null;
  account_name?: string; account_ref?: string; selection_saved_at?: string | null; publication?: FeedPublication;
};
/** Per-listing publication ladder from stored evidence: GENERATED → VALIDATED → DELIVERED → PARTNER_ACCEPTED. */
export type FeedPublication = {stage: "GENERATED" | "VALIDATED" | "DELIVERED" | "PARTNER_ACCEPTED" | null; last_build_at: string | null; generated: boolean; validated: boolean | null; blockers: string[]; delivered_at: string | null; partner_accepted_at: string | null; external_verification?: "verified" | "stale" | "unverified"; open_errors: {code: string; source_field: string | null}[]};
export type FeedConnection = {
  id: string; organization_id: string; partner: string; account_ref: string; account_name: string;
  format: string; schema_version: string; status: string; version: number; active_snapshot_id: string | null;
};
export type FeedReport = {id?: string; status?: string; ready?: boolean; xml?: string | null; xml_sha256?: string; advert_count?: number; connection_version?: number; validation?: {valid: boolean; errors?: unknown[]}; blockers?: string[]; report?: {blockers?: string[]; delivery_state?: string; validation?: {valid: boolean; errors?: unknown[]}}; created_at?: string};
export type FeedError = {id: string; build_id: string; listing_id: string | null; code: string; source_field: string | null; target_xpath: string | null; severity: string; status: string; origin: string; version: number; mapping_version?: string; owner_id?: number | null; reason_code?: string | null; reviewed_at?: string | null; created_at: string; attempt_count: number};
export type ProviderEvidence = {id: string; listing_id: string; build_id: string; kind: string; status: string; external_url: string; external_listing_id: string | null; evidence_sha256: string; active_snapshot: boolean; confirmed_at: string | null; created_at: string; reported_by: number};
export const feedPath = (id: string) => "/feed-connections/" + encodeURIComponent(id);
export const selectionPath = (id: string) => "/listings/" + encodeURIComponent(id) + "/feed-selections";
export function canEnableFeed(row: FeedSelection, listingStatus: string) {
  // The connection may still be disabled: the selection is saved, and export stays blocked server-side until the destination is approved.
  return ["published", "reserved"].includes(listingStatus) && !!row.category && !!row.sale_class;
}
export function saveFeedSelection(listingId: string, row: FeedSelection, enabled: boolean, category: string, saleClass = row.sale_class) {
  return mutation(selectionPath(listingId) + "/" + encodeURIComponent(row.connection_id), "PUT", {
    enabled, category, sale_class: saleClass, connection_version: row.connection_version,
  });
}
export type FeedListingRetry = {connection_id: string; listing_id: string; valid: boolean; errors: {code: string; source_field: string | null}[]; queued: boolean; publication: FeedPublication};
/** Broker-scoped: rechecks only this listing for one destination; never rebuilds or exports the company feed. */
export function retryListingFeed(listingId: string, connectionId: string) {
  return mutation<FeedListingRetry>(selectionPath(listingId) + "/" + encodeURIComponent(connectionId) + "/retry", "POST", {});
}
export function reviewFeedError(connectionId: string, error: FeedError, status: string, reason: string, verificationBuild?: string) {
  return mutation(feedPath(connectionId) + "/errors/" + encodeURIComponent(error.id), "PATCH", {
    expected_version: error.version, status, reason_code: reason,
    ...(status === "resolved" ? {verification_build_id: verificationBuild} : {}),
  });
}
export function externalProofUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash && (!url.port || url.port === "443") ? url.href : null;
  } catch { return null; }
}
export function buildFeed(row: Pick<FeedConnection, "id" | "version">) {
  return mutation<FeedReport>(feedPath(row.id) + "/builds", "POST", {request_key: crypto.randomUUID(), connection_version: row.version});
}
