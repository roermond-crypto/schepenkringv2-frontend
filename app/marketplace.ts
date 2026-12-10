import { mediaPath } from "./cms";
import { intlLocale, type Locale } from "./i18n";
import { vesselTypeLabel } from "./yacht-specs";

export type Labels = Record<string, string>;
export type PublicImage = { asset_id: string; url: string; width: number; height: number; alt_text?: Labels; caption_i18n?: Labels; variants?: {url: string; width: number; format: string}[] };
export type ListingCard = { id: string; slug: string; title: string; status: string; make: string; model: string; vessel_type: string; build_year: number | null; loa_cm: number | null; asking_price_minor: number | null; currency: string | null; location: string | null; hero_image?: PublicImage | null };
export type Spec = { section_key: string; label_i18n: Labels; fields: { field_key: string; repeat_instance_key: string | null; type?: string; label_i18n: Labels; value: unknown; value_label_i18n?: Labels | Labels[] | null; unit: string | null; unknown: boolean }[] };
export type PublicListing = Pick<ListingCard, "id" | "slug" | "title" | "status" | "asking_price_minor" | "currency" | "location"> & {
  description: string | null; images: PublicImage[]; specifications: Spec[];
  yacht: Pick<ListingCard, "make" | "model" | "vessel_type" | "build_year" | "loa_cm"> & { name: string | null; beam_cm: number | null; draft_cm: number | null; hull_material: string | null };
  seo: { canonical_url: string; hreflang: Labels; robots: string; open_graph: { image?: string; title?: string; description?: string }; schema_org: object };
  inquiry?: { enabled: boolean; reason: string | null; offers?: { minimum_disclosed: boolean; minimum_minor: number | null; currency: string | null }; brochure_available?: boolean };
  /** Stable public reference (e.g. "NS123") and availability (for_sale / under_offer / sold) from the API. */
  reference?: string | null; availability?: "for_sale" | "under_offer" | "sold";
  /** Public sales contact: assigned broker and selling office (phone/e-mail only for an approved office). */
  sales_contact?: { broker: { name: string } | null; office: { name: string; address: string | null; postcode: string | null; town: string | null; country: string | null; phone: string | null; email: string | null; slug?: string } | null } | null;
  /** Optional when the API starts issuing a stable public slug (brand-model-year-reference). */
  canonical_slug?: string | null;
  published_at?: string | null;
};
type Facet = { value: string; count: number };
export type Facets = { vessel_type: Facet[]; make: Facet[]; location: Facet[]; price: {currency: string}[]; model?: Facet[]; hull_material?: Facet[]; status?: Facet[]; office?: (Facet & { id: string; name: string })[]; draft_cm?: { min: number | null; max: number | null } };
export type Filters = Record<string, string | string[] | number | boolean>;
export type SearchParams = Record<string, string | string[] | undefined>;
/** Public catalogue and detail URLs per language; the detail segment is "jachten" in every language. */
export const marketplacePath = (locale: Locale = "nl") => `/${locale}/yachts`;
export const listingPath = (locale: Locale, slug: string) => `/${locale}/jachten/` + encodeURIComponent(slug);
export const marketplace = marketplacePath("nl");
export const listingHref = (slug: string) => listingPath("nl", slug);
// Use approved server URLs only; never infer a public reference or missing year.
export function approvedListingPath(canonical: string): string | null {
  try {
    const url = new URL(canonical, "https://local.invalid");
    if (url.search || url.hash) return null;
    return /^\/nl\/yachts\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*\/[0-9]{4}\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(url.pathname) ? url.pathname : null;
  } catch { return null; }
}
/** The Dutch page's approved nested URL: the server's Dutch alternate (also for adverts written in another language), else its canonical. */
export const dutchListingPath = (seo: { canonical_url: string; hreflang?: Labels }) => approvedListingPath(seo.hreflang?.nl || seo.canonical_url);
export const labelFor = (labels: Labels | undefined, locale: string, fallback: string) => labels?.[locale] || labels?.en || labels?.nl || fallback;
const listingStatuses: Record<string, Record<Locale, string>> = {
  published: { nl: "Te koop", en: "For sale", de: "Zu verkaufen", fr: "À vendre" },
  for_sale: { nl: "Te koop", en: "For sale", de: "Zu verkaufen", fr: "À vendre" },
  under_offer: { nl: "Onder bod", en: "Under offer", de: "Unter Angebot", fr: "Sous offre" },
  reserved: { nl: "Onder bod", en: "Under offer", de: "Unter Angebot", fr: "Sous offre" },
  sold: { nl: "Verkocht", en: "Sold", de: "Verkauft", fr: "Vendu" },
  withdrawn: { nl: "Uit de verkoop", en: "Withdrawn", de: "Zurückgezogen", fr: "Retiré de la vente" },
};
const hullMaterials: Record<string, Record<Locale, string>> = {
  grp: { nl: "Polyester (GVK)", en: "GRP / fibreglass", de: "GFK", fr: "Polyester (PRV)" },
  steel: { nl: "Staal", en: "Steel", de: "Stahl", fr: "Acier" },
  aluminium: { nl: "Aluminium", en: "Aluminium", de: "Aluminium", fr: "Aluminium" },
  wood: { nl: "Hout", en: "Wood", de: "Holz", fr: "Bois" },
  composite: { nl: "Composiet", en: "Composite", de: "Verbundwerkstoff", fr: "Composite" },
  other: { nl: "Anders", en: "Other", de: "Sonstiges", fr: "Autre" },
};
export const materialName = (value: string, locale: Locale = "nl") => hullMaterials[value]?.[locale] ?? value;
export const vesselName = (type: string, locale: Locale = "nl") => vesselTypeLabel(type, locale);
export const listingStatus = (status: string, locale: Locale = "nl") => listingStatuses[status]?.[locale] ?? status;
/** Badge tone for public availability. */
export const availabilityTone = (status: string): "success" | "warning" | "danger" | "neutral" => status === "sold" ? "danger" : ["reserved", "under_offer"].includes(status) ? "warning" : ["published", "for_sale"].includes(status) ? "success" : "neutral";
/** sessionStorage key for the last catalogue URL, so "back to the listings" keeps filters. */
export const catalogueMemoryKey = (locale: Locale) => `nauticsecure.catalogue:${locale}`;
export const metres = (value: number | null, locale: Locale = "nl") => value == null ? undefined : new Intl.NumberFormat(intlLocale[locale]).format(value / 100) + " m";
export const money = (value: number | null, currency: string | null, locale: Locale = "nl") => value != null && currency ? new Intl.NumberFormat(intlLocale[locale], { style: "currency", currency, maximumFractionDigits: value % 100 ? 2 : 0 }).format(value / 100) : undefined;

export function filtersQuery(filters: Filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value)) value.forEach(item => params.append(key + "[]", item));
    else params.set(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  }
  return params;
}

export function listingFilters(input: SearchParams): Filters {
  const filters: Filters = {};
  for (const key of ["q", "make", "model", "location", "office", "hull_material", "status", "sold_only", "year_min", "year_max", "length_min_cm", "length_max_cm", "draft_min_cm", "draft_max_cm", "price_min", "price_max", "currency", "include_sold", "sort"]) {
    const value = input[key];
    if (typeof value === "string" && value.trim()) filters[key] = value.trim();
  }
  const types = input["vessel_type[]"];
  const selected = Array.isArray(types) ? types.filter(Boolean) : types ? [types] : [];
  if (selected.length) filters.vessel_type = selected;
  for (const [urlKey, apiKey] of Object.entries({min_amount: "price_min", max_amount: "price_max", min_metres: "length_min_cm", max_metres: "length_max_cm", min_draft: "draft_min_cm", max_draft: "draft_max_cm"})) {
    const value = input[urlKey];
    if (typeof value === "string" && value.trim()) {
      filters[apiKey] = /^\d+(\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 100) : value;
    }
  }
  return filters;
}

export function imageProps(image: PublicImage, fallback: string, locale: Locale = "nl") {
  const bundled = new Set(["/images/hero-sailing.webp", "/images/hero-open-water.webp", "/images/hero-harbor.webp", "/images/buy-a-boat.webp", "/images/sell-a-boat.webp"]);
  const src = mediaPath(image.url) ?? (bundled.has(image.url) ? image.url : undefined);
  const widths = new Map<number, string>();
  for (const variant of image.variants ?? []) {
    const path = mediaPath(variant.url);
    if (path && variant.format === "webp") widths.set(variant.width, path);
  }
  return { src, srcSet: widths.size ? [...widths].map(([width, path]) => path + " " + width + "w").join(", ") : undefined,
    width: image.width, height: image.height, alt: labelFor(image.alt_text, locale, fallback) };
}
