import "server-only";
import { cache } from "react";
import type { Locale } from "../i18n";
import { imageProps, type ListingCard, type PublicImage } from "../marketplace";
import { publicYachtData } from "../marketplace-public";
import { skBranches, type SkBranch } from "./sk-content";

/**
 * All Schepenkring public-API reads for offices, office/sold listings and related yachts (OpenAPI 0.48.0). Each falls back
 * honestly: while no office is flagged public, the office pages keep the reviewed content of locations.json.
 */

type Envelope<T> = { data: T; meta?: { total?: number; per_page?: number; last_page?: number; next_cursor?: string | null; prev_cursor?: string | null } };

/** GET a public API path (no session); status 503 when the API origin is not configured or unreachable. */
export async function publicRead<T>(path: string): Promise<{ status: number; payload?: Envelope<T> }> {
  const origin = process.env.NAUTICSECURE_API_ORIGIN ?? (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : undefined);
  if (!origin) return { status: 503 };
  try {
    const response = await fetch(new URL("/api/v1" + path, origin), { headers: { Accept: "application/json" }, next: { revalidate: 180 }, signal: AbortSignal.timeout(4000), redirect: "manual" });
    return { status: response.status, payload: response.ok ? await response.json() as Envelope<T> : undefined };
  } catch { return { status: 503 }; }
}

type Hours = Partial<Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", string | null>>;
export type PublicOffice = {
  id: string; slug: string; name: string; address: { street?: string | null; postcode?: string | null; city?: string | null; region?: string | null; country?: string | null };
  phone: string | null; email: string | null; coordinates: { lat: number; lng: number } | null; opening_hours: Hours; opening_hours_note: Record<string, string>;
  photo: PublicImage | null; listing_count: number; description?: Record<string, string>; contacts?: { name: string }[];
};
/** An office as the site renders it: locations.json content, completed/overridden by the public office profile when there is one. */
export type SkOffice = SkBranch & { id?: string; apiSlug?: string; listingCount?: number };

export const publicOffices = cache(async (): Promise<PublicOffice[]> => {
  const read = await publicRead<PublicOffice[]>("/public/offices");
  return read.status === 200 ? read.payload?.data ?? [] : [];
});
export const publicOffice = cache(async (slug: string): Promise<PublicOffice | undefined> => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return undefined;
  const read = await publicRead<PublicOffice>("/public/offices/" + slug);
  return read.status === 200 ? read.payload?.data : undefined;
});

const fold = (value?: string | null) => (value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const sameOffice = (branch: SkBranch, office: PublicOffice) => office.slug === branch.slug || fold(office.name) === fold(branch.name)
  || (!!branch.city && fold(office.address.city) === fold(branch.city) && fold(office.name).includes(fold(branch.short)));
const text = (map: Record<string, string> | undefined) => map && Object.keys(map).length ? { nl: map.nl ?? map.en ?? "", en: map.en ?? map.nl ?? "", de: map.de ?? map.en ?? map.nl ?? "", fr: map.fr ?? map.en ?? map.nl ?? "" } : null;

function merge(branch: SkBranch, office: PublicOffice): SkOffice {
  const hours = Object.values(office.opening_hours ?? {}).some(Boolean) ? office.opening_hours as Record<string, string | null> : branch.hoursTable;
  return {
    ...branch, id: office.id, apiSlug: office.slug, listingCount: office.listing_count,
    phone: office.phone ?? branch.phone, email: office.email ?? branch.email,
    street: office.address.street ?? branch.street, postcode: office.address.postcode ?? branch.postcode, city: office.address.city ?? branch.city,
    lat: office.coordinates?.lat ?? branch.lat, lng: office.coordinates?.lng ?? branch.lng, hoursTable: hours, hours: text(office.opening_hours_note) ?? branch.hours,
  };
}

function fromApi(office: PublicOffice): SkOffice {
  const photo = office.photo ? imageProps(office.photo, office.name).src ?? null : null;
  return {
    slug: office.slug, branch: true, name: office.name, short: office.address.city ?? office.name, marina: null, street: office.address.street ?? null, postcode: office.address.postcode ?? null,
    city: office.address.city ?? null, province: office.address.region ?? null, phone: office.phone, email: office.email, since: null, lat: office.coordinates?.lat ?? null, lng: office.coordinates?.lng ?? null,
    route: null, hours: text(office.opening_hours_note), hoursTable: office.opening_hours as Record<string, string | null>, description: text(office.description), contacts: (office.contacts ?? []).map(item => ({ name: item.name, role: null })),
    card: photo, team: null, sections: [], gallery: photo ? [{ image: photo, caption: null }] : [], id: office.id, apiSlug: office.slug, listingCount: office.listing_count,
  };
}

/** Every office the site shows: locations.json (completed by public profiles) plus public offices the JSON does not know. */
export const skOffices = cache(async (): Promise<SkOffice[]> => {
  const api = await publicOffices();
  const used = new Set<string>();
  const known = skBranches.map(branch => { const office = branch.branch ? api.find(item => !used.has(item.id) && sameOffice(branch, item)) : undefined; if (office) used.add(office.id); return office ? merge(branch, office) : branch as SkOffice; });
  const extra = api.filter(office => !used.has(office.id) && !known.some(branch => branch.slug === office.slug)).map(fromApi);
  return [...known, ...extra];
});
export async function skOffice(slug: string): Promise<SkOffice | undefined> {
  const found = (await skOffices()).find(item => item.slug === slug || item.apiSlug === slug);
  if (!found?.apiSlug) return found;
  const detail = await publicOffice(found.apiSlug);
  if (!detail) return found;
  const extra = !skBranches.some(branch => branch.slug === found.slug);
  return { ...found, ...(extra ? { description: text(detail.description), contacts: (detail.contacts ?? []).map(item => ({ name: item.name, role: null })) } : {}) };
}
/** Office path on this site for an API office slug (sales contact on a yacht), if the site has a page for it. */
export async function officePath(locale: Locale, apiSlug?: string | null, name?: string | null) {
  const offices = await skOffices();
  const office = offices.find(item => (apiSlug && (item.apiSlug === apiSlug || item.slug === apiSlug)) || (!!name && fold(item.name) === fold(name)));
  return office ? `/${locale}/vestigingen/${office.slug}` : undefined;
}

/**
 * Boats at one office: `office={slug}` with meta.total when the office has a public profile. Fallback while it has none:
 * the API's own `location` facet values that match the office's town/harbour/name (exact public_location filter).
 */
export async function officeListings(office: SkOffice, limit = 8): Promise<{ status: "ok" | "none" | "error"; listings: ListingCard[]; total: number; href: string | null; values: { value: string; count: number }[] }> {
  if (office.apiSlug) {
    const read = await publicYachtData<ListingCard[]>("?" + new URLSearchParams({ office: office.apiSlug, limit: String(limit) }));
    if (read.status !== 200 || !read.payload) return { status: "error", listings: [], total: 0, href: null, values: [] };
    const total = read.payload.meta && "total" in read.payload.meta ? Number((read.payload.meta as { total?: number }).total ?? read.payload.data.length) : read.payload.data.length;
    return { status: total ? "ok" : "none", listings: read.payload.data, total, href: `office=${encodeURIComponent(office.apiSlug)}`, values: [] };
  }
  const facets = await publicYachtData<{ location?: { value: string; count: number }[] }>("/filters");
  if (facets.status !== 200) return { status: "error", listings: [], total: 0, href: null, values: [] };
  const keys = [office.short, office.city, office.marina, office.name].filter((value): value is string => !!value).map(fold);
  const values = (facets.payload?.data.location ?? []).filter(facet => { const value = fold(facet.value); return keys.some(key => value === key || value.split(" ").includes(key) || (key.includes(" ") && value.includes(key))); });
  if (!values.length) return { status: "none", listings: [], total: 0, href: null, values };
  const reads = await Promise.all(values.map(facet => publicYachtData<ListingCard[]>("?" + new URLSearchParams({ location: facet.value, limit: String(limit) }))));
  const listings = reads.flatMap(read => read.status === 200 ? read.payload?.data ?? [] : []);
  return { status: listings.length ? "ok" : reads.some(read => read.status !== 200) ? "error" : "none", listings: listings.slice(0, limit), total: values.reduce((sum, facet) => sum + facet.count, 0), href: null, values };
}

/** Sold archive: `status=sold` with real paging and meta.total (no price filters/sorts: sold prices are never public). */
export async function soldListings(cursor: string | undefined, limit = 24): Promise<{ listings: ListingCard[]; next: string | null; prev: string | null; total: number | null; failed: boolean }> {
  const params = new URLSearchParams({ status: "sold", limit: String(limit) });
  if (cursor) params.set("cursor", cursor);
  const read = await publicYachtData<ListingCard[]>("?" + params);
  if (read.status !== 200 || !read.payload) return { listings: [], next: null, prev: null, total: null, failed: true };
  const meta = read.payload.meta as { total?: number; next_cursor?: string | null; prev_cursor?: string | null } | undefined;
  return { listings: read.payload.data.filter(item => item.status === "sold"), next: meta?.next_cursor ?? null, prev: meta?.prev_cursor ?? null, total: meta?.total ?? null, failed: false };
}

/** Related yachts from the API's related operation (up to `limit`); empty when it is unavailable, never guessed. */
export async function relatedListings(slug: string, limit = 4): Promise<ListingCard[]> {
  const read = await publicYachtData<ListingCard[]>("/" + encodeURIComponent(slug) + "/related?limit=" + limit);
  return read.status === 200 ? read.payload?.data ?? [] : [];
}
