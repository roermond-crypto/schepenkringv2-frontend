"use client";

import { Suspense, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { cleanAnalyticsText, consentedAttribution, trackAnalytics } from "../analytics-tracking";

export function YachtAnalytics({ listingId, count, listingIds }: { listingId?: string; count?: number; listingIds?: string }) {
  return <Suspense fallback={null}><YachtAnalyticsEvents listingId={listingId} count={count} listingIds={listingIds} /></Suspense>;
}
function YachtAnalyticsEvents({ listingId, count, listingIds }: { listingId?: string; count?: number; listingIds?: string }) {
  const sent = useRef(false);
  const queryKey = useSearchParams().toString();
  useEffect(() => {
    sent.current = false;
    function report() {
      if (sent.current || !consentedAttribution()) return;
      sent.current = true;
      if (listingId) trackAnalytics("view_item", { listing_public_id: listingId });
      else if (count !== undefined) {
        trackAnalytics("view_item_list", { result_count: count, item_ids: listingIds ?? "" });
        const query = new URLSearchParams(location.search);
        const term = cleanAnalyticsText(query.get("q") ?? "");
        if (term) trackAnalytics("search", { search_term_normalized: term, result_count: count });
        for (const key of ["make", "location", "vessel_type[]", "min_amount", "max_amount", "min_metres", "max_metres", "year_min", "year_max", "currency", "include_sold"]) {
          if (query.get(key)) trackAnalytics("filter_applied", { filter_name: key.replace("[]", "") });
        }
        if (query.get("sort")) trackAnalytics("sort_applied", { filter_name: "sort" });
      }
    }
    report(); window.addEventListener("analytics-consent-change", report);
    return () => window.removeEventListener("analytics-consent-change", report);
  }, [listingId, count, listingIds, queryKey]);
  return null;
}

export function YachtInteractionTracking() {
  useEffect(() => {
    function clicked(event: MouseEvent) {
      const target = event.target instanceof Element ? event.target : null;
      const card = target?.closest<HTMLElement>("[data-analytics-listing]");
      const listing = card?.dataset.analyticsListing;
      const context: Record<string, string | number> = listing ? { listing_public_id: listing } : {};
      const anchor = target?.closest<HTMLAnchorElement>("a[href]");
      if (anchor) {
        const href = anchor.getAttribute("href") ?? "";
        if (href.startsWith("tel:")) trackAnalytics("phone_clicked", context);
        else if (href.startsWith("mailto:")) trackAnalytics("email_clicked", context);
        else if (/\/jachten\//.test(href) && listing) trackAnalytics("select_item", context);
        else if (/\/contact(?:[/?#]|$)|[?&]listing=/.test(href)) trackAnalytics("contact_clicked", { ...context, cta_position: "website" });
        else if (/\.pdf(?:[?#]|$)|\/brochure(?:[?#]|$)/i.test(href)) trackAnalytics("brochure_downloaded", anchor.dataset.analyticsBrochure ? { ...context, listing_public_id: anchor.dataset.analyticsBrochure } : context);
      }
      if (target?.closest(".yacht-market-gallery img")) trackAnalytics("photo_viewed", context);
    }
    document.addEventListener("click", clicked);
    return () => document.removeEventListener("click", clicked);
  }, []);
  return null;
}
