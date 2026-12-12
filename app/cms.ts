import type { ScopeType } from "./api-client";

export const cmsLocales = ["nl", "en", "de", "fr"] as const;
export type CmsLocale = typeof cmsLocales[number];
/** CMS page section (OpenAPI CmsSection): `hide_title` keeps the stored title invisible, `image_path` is a static frontend image for image_text, step bodies may be empty. */
export type Section = { id: string; type: "text" | "image_text" | "steps" | "cta"; title: string; hide_title?: boolean; body?: string; image_id?: string; variant_id?: string; image_path?: string; items?: {title: string; body?: string | null}[]; cta?: {label: string; href: string} };
export type Fields = Record<string, string | Section[]>;
export type Seo = { title?: string; description?: string; canonical_url?: string; hreflang?: Record<string, string> };
export type Variant = { id: string; profile?: string; recipe?: { profile: string }; format: string; width: number | null; height: number | null; url: string | null; status?: string };
export type CmsImage = { field_key: string; asset_id: string; variant_id: string; url: string; alt_text: Partial<Record<CmsLocale, string>>; variants: Variant[] };
export type Snapshot = { fields: Fields; seo: Seo; locale: CmsLocale; revision_id: string; media?: CmsImage[]; translation?: { requested_locale: CmsLocale; served_locale: CmsLocale; is_fallback: boolean; available_locales: CmsLocale[] } };
export type Publication = { locale: CmsLocale; publication_id: string; revision_id: string; version: number };
export type DocumentRow = { id: string; type: "page" | "block"; path: string; key: string; status: "active" | "archived"; version: number; scope_type: ScopeType; scope_id: string | null };
export type CmsDocument = DocumentRow & { draft: Snapshot | null; publications: Publication[] };
export type HistoryRow = { id: string; revision_no: number; author_id: string; change_reason: string; created_at: string };
export type Scope = Pick<DocumentRow, "scope_type" | "scope_id">;
export const platformScope = { scope_type: "platform", scope_id: null } as const;
export type Asset = Scope & { id: string; filename: string; mime: string; purpose: string; bytes: number; visibility: "public" | "private"; version: number; status: string; tags: string[]; alt_text: CmsImage["alt_text"]; variants: Variant[]; original_download_url?: string; usages?: { data: { id: string; field_key: string; revision_id: string | null; document_id: string | null; locale: CmsLocale }[]; total: number; current_page: number; last_page: number } };
export const textFields = [
  ["hero.title", "Paginakop", 500], ["hero.description", "Introductie", 3000],
  ["cta.label", "Hoofdknop", 160], ["cta.href", "Link van de hoofdknop", 2048],
  ["body.title", "Sectiekop", 500], ["body.description", "Sectietekst", 10000],
] as const;
export const seoFields = [["title", "SEO-titel", 160], ["description", "SEO-beschrijving", 320]] as const;
export type Binding = { path: string; key: string; fields: Fields };
export function query(params: Record<string, string | number | undefined | null>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== "") search.set(key, String(value)); });
  return search.size ? "?" + search.toString() : "";
}
export function fieldText(fields: Fields | undefined, key: string, fallback = "") {
  const value = fields?.[key];
  return typeof value === "string" ? value : fallback;
}
export function internalHref(value: string, fallback: string) {
  return /^\/(?!\/)[^\\\x00-\x20<>]*$/u.test(value) ? value : fallback;
}
export function mediaPath(value?: string | null, allowPrivate = false) {
  if (!value) return undefined;
  try {
    const url = new URL(value, "https://local.invalid");
    if (!["http:", "https:"].includes(url.protocol)) return undefined;
    if (/^\/api\/v1\/public\/media\/[\da-z]+\/[\da-f]{64}$/i.test(url.pathname)) return url.pathname;
    if (allowPrivate && /^\/api\/v1\/media\/[\da-z]+\/(variants\/[\da-z]+|original)$/i.test(url.pathname) && url.searchParams.has("signature")) return url.pathname + url.search;
  } catch { /* Malformed asset URL. */ }
}
export function readyVariants(asset: Asset) {
  return asset.variants.filter(v => v.status === "ready" && mediaPath(v.url, true));
}
export function chosenVariant(asset: Asset, id?: string) {
  const ready = readyVariants(asset);
  if (id) return ready.find(v => v.id.toLowerCase() === id.toLowerCase());
  return ready.find(v => v.recipe?.profile === "display" && v.format === "webp") ?? ready[0];
}
export function previewImage(asset: Asset, key: string, id?: string): CmsImage | undefined {
  const variant = chosenVariant(asset, id);
  if (!variant?.url) return;
  return { field_key: key, asset_id: asset.id, variant_id: variant.id, url: variant.url, alt_text: asset.alt_text, variants: [] };
}
