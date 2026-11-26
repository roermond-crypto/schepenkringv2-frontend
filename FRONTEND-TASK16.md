# Task 16 — frontend analytics

Frontend-only implementation. Laravel source, routes, migrations, credentials and provider jobs were not changed.

Open `/en/dashboard/admin?section=analytics` or `/nl/dashboard/admin?section=analytics`. The administration menu and admin overview link to this workspace. Access requires `analytics.view`; the API continues to enforce branch scope and fresh MFA.

## Reports

Eight views use the existing `/api/v1/admin/analytics` endpoints: overview, buyer/seller funnel, visitors/geography, yacht performance, search, channels/ROI, branches and data quality. A ninth tab connects the read-only AI analyst to `POST ask`. Its findings link back to filtered source reports. Email addresses, phone-like numbers and URLs are removed from questions before transmission; users are asked to exclude personal and confidential details. Responses render as text.

Date, branch, listing, broker and provider connection filters persist in the URL across views. Branch and yacht tables use API pagination, and yacht drilldowns call `listings/{listing}`. Branch drilldowns apply the selected branch to the overview. IDs are exposed as filters because the reporting API does not supply a complete scoped filter catalog.

The overview distinguishes the lead-created cohort from `sales` (completion-period reporting). Ratios, unavailable values and provider limitations come from the server. Missing figures remain N/A / NOT_CONNECTED / INSUFFICIENT_DATA. Geography explicitly retains the API's user-day caveat. No totals are inferred from truncated top-search or paginated listing rows.

CSV downloads use the authenticated API export, which returns listing performance with a 1,000-row backend limit. Print / save PDF uses the browser print dialog and a report-only stylesheet; it exports the loaded view and page, not all paginated rows.

## Browser configuration

At build/start, set one deployment-specific public identifier:

```text
NEXT_PUBLIC_GA4_MEASUREMENT_ID=G-...
```

or:

```text
NEXT_PUBLIC_GTM_ID=GTM-...
```

GTM takes precedence when both are supplied, preventing duplicate tag loaders. These are public identifiers; do not expose service account keys or Measurement Protocol secrets. No Google script is loaded when neither identifier is configured.

The consent implementation follows Google's [Consent Mode guidance](https://developers.google.com/tag-platform/security/guides/consent): all four v2 states default to denied, and Google scripts load only after analytics consent is confirmed by the server. Analytics and marketing have separate choices. Public EN/NL/DE pages show persistent cookie preferences. Admin, authentication, legal and seller-review routes do not produce application analytics events.

For direct GA4, disable automatic/enhanced measurement (including history-change pageviews, form interactions, outbound clicks and site-search detection) in the property. The frontend supplies sanitized manual pageviews and events; automatic collection can read raw URLs or form data outside this code's allowlist.

For GTM, configure the GA4 event tag using the consented custom events in `dataLayer`; use `items` for ecommerce item IDs, and map `analytics_client_id` / `analytics_session_id` to the Google tag. Disable automatic pageviews and enhanced measurement. Do not add All Pages, form scraping, URL/query-variable or independent click tags. Require the appropriate v2 consent checks on every marketing tag. The app cannot audit a remote container's custom tags.

Implemented events cover pageviews, listing impressions, yacht selection/detail views, search/result counts, applied filter names, sorting, successful favorites, photo clicks, and existing contact/phone/email/PDF links. No imaginary gallery/share/compare actions were added. GA4 item events include ecommerce `items[].item_id`. Search terms are conservatively filtered; query strings, fragments, contact values and private case identifiers are excluded from event payloads. `result_count` currently describes the displayed result page, since the public catalog API exposes cursor pages without a total.

Inquiry and seller-intake creation attach attribution only when analytics consent has a confirmed receipt. Attribution includes the stored public landing path, allowlisted campaign fields, receipt token and client/session identifiers. Consented sessions renew after 30 minutes of inactivity, with a versioned server receipt update before tracking resumes. New consented campaign parameters update the browser touch; Laravel owns first/last-touch persistence. Form retry idempotency changes when attribution changes. CRM conversion events remain server-owned to avoid browser duplicates.

Withdrawal immediately pauses local tracking, clears browser attribution and accessible Google cookies, and posts the original receipt token and `If-Match` version to `/api/v1/analytics/consent`. This API owns cancellation of queued conversions. Failed synchronization remains pending in browser storage and retries on reconnect/reload; tracking and attribution stay paused until confirmation. Version conflicts stay paused and surface an error. A browser cannot cancel a conversion on an unreachable server until that request succeeds, or recall events already transmitted.

## Verification

Run `npx tsc --noEmit --incremental false` and `npx playwright test --config=analytics.playwright.config.ts`. The browser suite uses frontend-owned fixtures, mocks existing Laravel response contracts and intercepts the Google script. It covers desktop/mobile reports, shared filters, pagination, branch/yacht drilldowns, CSV download, unavailable values, permissions, analyst evidence, consent gating, failed withdrawal recovery and attribution on form retries. It does not verify live Google properties, tags, provider delivery or backend KPI calculations.

The isolated `tsconfig.analytics.json` and `.next-analytics` output avoid changing other verification configurations.
