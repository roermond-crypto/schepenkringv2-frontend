import type { Locale } from "../i18n";
import type { LocatorItem } from "./sk-locator";
import { skBranches, t, type SkBranch } from "./sk-content";

// Kept apart from sk-branches.tsx so the home page can build its locator without pulling the office pages'
// client components (contact form, form kit, API client) into the home page bundle.
export const routeUrl = (branch: SkBranch) => branch.route ?? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([branch.street, branch.postcode, branch.city].filter(Boolean).join(", "))}`;
export const address = (branch: SkBranch) => [branch.marina, branch.street, [branch.postcode, branch.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");

export function locatorItems(locale: Locale, offices: SkBranch[] = skBranches): LocatorItem[] {
  return offices.filter(item => item.branch && item.lat && item.lng).map(item => ({
    slug: item.slug, name: item.name, short: item.short, place: item.city ?? item.short, address: address(item), phone: item.phone,
    hours: t(locale, item.hours), image: item.card, lat: item.lat!, lng: item.lng!, href: `/${locale}/vestigingen/${item.slug}`, route: routeUrl(item),
  }));
}
