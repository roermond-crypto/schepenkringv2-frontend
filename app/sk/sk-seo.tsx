import type { Locale } from "../i18n";
import type { SkLocation } from "./sk-data";
import { skBrand, telHref } from "./sk-data";

/** Public origin for absolute URLs in structured data and the sitemap (same rule as the root layout's metadataBase). */
export const skSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.schepenkring.nl").replace(/\/+$/, "");
export const absolute = (path: string) => /^https?:\/\//.test(path) ? path : skSiteUrl + (path.startsWith("/") ? path : "/" + path);

/** One JSON-LD block; "<" is escaped so content can never close the script element. */
export function JsonLd({ data }: { data: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll("<", "\\u003c") }} />;
}

export type Crumb = { name: string; path?: string };
export function breadcrumbLd(items: Crumb[]) {
  return {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, ...(item.path ? { item: absolute(item.path) } : {}) })),
  };
}

const phone = (value: string) => telHref(value).slice(4);

export function organizationLd(locale: Locale) {
  return {
    "@context": "https://schema.org", "@type": "Organization", "@id": skSiteUrl + "/#organization",
    name: skBrand.name, url: absolute(`/${locale}`), logo: absolute("/sk/logo.png"), email: skBrand.email, telephone: phone(skBrand.phone),
    description: skBrand.description[locale] ?? skBrand.description.nl,
    sameAs: [skBrand.facebook, skBrand.youtube].filter(Boolean),
  };
}

const days: Record<string, string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };

/** LocalBusiness for one office: address, phone and opening hours exactly as in locations.json (closed days are omitted). */
export function localBusinessLd(branch: SkLocation & { hoursTable?: Record<string, string | null> | null; description?: Partial<Record<Locale, string>> | null }, locale: Locale) {
  const hours = Object.entries(branch.hoursTable ?? {}).flatMap(([day, value]) => {
    const match = value?.match(/^(\d{2}:\d{2})-(\d{2}:\d{2})$/);
    return match && days[day] ? [{ "@type": "OpeningHoursSpecification", dayOfWeek: "https://schema.org/" + days[day], opens: match[1], closes: match[2] }] : [];
  });
  return {
    "@context": "https://schema.org", "@type": "LocalBusiness", "@id": absolute(`/nl/vestigingen/${branch.slug}`) + "#office",
    name: branch.name, url: absolute(`/${locale}/vestigingen/${branch.slug}`), image: branch.card ? absolute(branch.card) : undefined,
    telephone: branch.phone ? phone(branch.phone) : undefined, email: branch.email ?? undefined,
    description: branch.description?.[locale] ?? branch.description?.nl ?? undefined,
    address: { "@type": "PostalAddress", streetAddress: branch.street ?? undefined, postalCode: branch.postcode ?? undefined, addressLocality: branch.city ?? undefined, addressCountry: "NL" },
    ...(branch.lat && branch.lng ? { geo: { "@type": "GeoCoordinates", latitude: branch.lat, longitude: branch.lng } } : {}),
    ...(hours.length ? { openingHoursSpecification: hours } : {}),
    parentOrganization: { "@id": skSiteUrl + "/#organization" },
  };
}

export function articleLd({ title, description, date, image, path }: { title: string; description?: string; date?: string; image?: string | null; path: string }) {
  return {
    "@context": "https://schema.org", "@type": "Article", headline: title.slice(0, 110), description: description || undefined,
    datePublished: date, image: image ? [absolute(image)] : undefined, mainEntityOfPage: absolute(path),
    author: { "@type": "Organization", name: skBrand.name, url: skSiteUrl },
    publisher: { "@type": "Organization", name: skBrand.name, logo: { "@type": "ImageObject", url: absolute("/sk/logo.png") } },
  };
}

/** A yacht for sale as Product + Vehicle with one Offer; a sold yacht keeps no price. */
export function yachtLd(data: { title: string; description?: string | null; status: string; asking_price_minor: number | null; currency: string | null; images: string[]; make?: string | null; model?: string | null; build_year?: number | null; loa_cm?: number | null; path: string; reference?: string | null }) {
  const availability = data.status === "sold" ? "SoldOut" : ["reserved", "under_offer"].includes(data.status) ? "LimitedAvailability" : "InStock";
  return {
    "@context": "https://schema.org", "@type": ["Product", "Vehicle"], name: data.title, url: absolute(data.path),
    description: data.description?.slice(0, 5000) || undefined, image: data.images.length ? data.images.map(absolute) : undefined,
    sku: data.reference ?? undefined, brand: data.make ? { "@type": "Brand", name: data.make } : undefined, model: data.model ?? undefined,
    vehicleModelDate: data.build_year ? String(data.build_year) : undefined, productionDate: data.build_year ? String(data.build_year) : undefined,
    ...(data.loa_cm ? { length: { "@type": "QuantitativeValue", value: data.loa_cm / 100, unitCode: "MTR" } } : {}),
    offers: {
      "@type": "Offer", url: absolute(data.path), availability: "https://schema.org/" + availability, itemCondition: "https://schema.org/UsedCondition",
      ...(data.status !== "sold" && data.asking_price_minor != null && data.currency ? { price: (data.asking_price_minor / 100).toFixed(2), priceCurrency: data.currency } : {}),
      seller: { "@id": skSiteUrl + "/#organization" },
    },
  };
}
