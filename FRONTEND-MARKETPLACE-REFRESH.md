# Seller signup, public marketplace and draft examples

Scope: changes are in the `nauticsecure` frontend only. No Laravel source, database, users, authentication policy, external feed or production deployment was changed.

## Routes and behavior

- `/nl/signup?role=seller` redirects to `/nl/signup/seller`, which renders the existing `SellerQuickStart`. Initial submission uses `/seller-intakes/quick-start`, optional photos, existing consent, idempotency, draft recovery and continuation email flow. No password or initial KYC was added.
- `/nl/signup?role=buyer` and generic signup use `/nl/signup/buyer`. Registration uses the existing `/auth/register` contract with a fixed `buyer` role. Public role selection and query-driven role assignment were removed. Unknown/privileged role queries never select privileged roles.
- `/nl/login`, `/nl/forgot-password`, `/nl/reset-password`, `/nl/verify-email`, `/nl/invitations/accept`, `/nl/login/mfa` and `/nl/account/security` reuse the existing identity and centralized MFA components. Login, signup and account help use separate route links. Existing unprefixed security routes remain available for existing MFA redirects.
- Generic `/nl/auth` redirects to `/nl/login` with query parameters preserved. Explicit legacy `mode` links retain their intended flow. Ambiguous token links require the visitor to choose invitation or password recovery; both backend token formats are 64 characters, so length cannot determine purpose. Token input is populated and the query secret removed from the address bar without submitting it. No GET redeems a token.
- `/nl/yachts` has a responsive collection header, filter sidebar, sorting, cursor pagination, image cards, location, price, unknown-year handling and loading/empty/error states. Saving a search remains available in an expandable section. Query-filter pages are noindex with the collection canonical.
- Existing `/nl/jachten/{slug}` pages remain public and server-rendered. The shared presentation adds a keyboard-accessible native-dialog gallery, description/specifications layout, enquiry sidebar and related yachts. Existing brochures, video, offers and saved favorites are retained. Viewing date/time preferences are included in the existing enquiry message; they do not create a confirmed reservation.
- `/nl/yachts/{brand}/{model}/{year}/{backend-issued-slug}` is supported when returned as the backend's approved canonical path. Legacy or stale paths redirect to that approved path. Without an approved friendly canonical, the existing slug URL remains authoritative. The frontend does not generate public references, assume a missing year, or modify sitemap/feed data.
- `/nl/yachts/drafts` is **development-only** and returns 404 outside `NODE_ENV=development`. It provides five synthetic presentation examples: sail, motor cruiser, sport boat, unnamed vessel and missing/corrected year. They include illustrative existing images, test prices, broker/office labels and an explicitly labelled in-memory review simulation. No records are created, no publication API is called, and no synthetic listing enters the public collection, sitemap or feeds. Refresh clears edits. Existing real private previews and publishing remain in Yacht Management with backend permissions.
- Sensitive routes have private/no-store, noindex and no-referrer response headers.

## Existing | Reuse | Broken | Missing | Required fix | Evidence

| Area | Existing / reuse | Broken or missing | Frontend action / remaining dependency | Evidence |
| --- | --- | --- | --- | --- |
| Seller intake | Quick Start and continuation flow | Seller signup did not route into intake | Clean seller route and legacy redirect | `app/components/seller-quick-start.tsx`; backend `routes/api.php` intake routes |
| Customer registration | Password account and six-digit contact verification | Public role dropdown; generic email-only login unavailable | Fixed buyer role, separate route; passwordless registration/login still requires a backend contract | `app/components/identity-entry.tsx`; backend `Identity/SecurityController.php::register`, `requestOtp`, `verifyContact` |
| Account recovery / invitation | Existing POST endpoints | Combined entry; token purpose ambiguous | Dedicated routes, preserve secrets, explicit confirmation | Backend `Identity/InvitationController.php::accept`, `Identity/ContactSecurity.php::issue` |
| MFA / passkeys | Central TOTP, recovery and assurance already implemented | API explicitly reports passkeys unavailable | Localized route aliases preserve existing security; real WebAuthn remains backend/device work | `FRONTEND-AUTHENTICATION.md`; backend `Identity/SecurityController.php::mfaStatus` |
| Public collection | Approved public read model, facets, cursors | Basic presentation | Responsive visual redesign with existing API contracts | `app/marketplace-public.ts`; backend `Yachts/PublicListings.php::query`, `cards`, `detail` |
| Enquiries | Anonymous inquiry, offer and brochure endpoints | Viewing date/time only in free text | Explicit preference fields appended to permitted message; reservation confirmation remains server/staff controlled | `app/components/public-buyer-actions.tsx`; backend `Yachts/PublicBuyerController.php::inquiry` |
| SEO | Server canonical, schema, sitemap and slug history | Backend still generates flat `/nl/jachten/{slug}` canonicals | Friendly-route support prepared; authoritative reference/path migration and verified Schepenkring mappings remain backend work | Backend `Yachts/PublicListings.php::canonical`, `sitemap`, `seo` |
| Public broker contact | Enquiries route to assigned backend case | Public detail serializer has no approved broker/office contact payload | Keep enquiry contact available; do not expose internal seller/assignment records or invent contact details | Backend `Yachts/PublicListings.php::presentation` |
| Drafts | Existing real draft/revision previews and approval workflow | Five requested examples absent | Development-only synthetic UI fixtures; actual staging database records/authorized publication remain existing management/staging work | `app/marketplace-drafts.ts`; `app/components/yacht-listings.tsx` |

## Verification

Focused TypeScript command:

```text
node --max-old-space-size=2048 node_modules/typescript/bin/tsc --noEmit -p tsconfig.marketplace-refresh.json
```

Desktop and 390px mobile browser checks:

```text
npx playwright test --config=marketplace-refresh.playwright.config.ts
```

Tests use a local synthetic SSR API fixture plus browser-intercepted responses. They do not send email, create database records, publish advertisements or prove production security/device authentication. Coverage includes legacy seller redirects, password-free seller UI, fixed buyer role and actual registration request shape, token preservation, public collection/filter/pagination states, gallery navigation, guest viewing request payload, approved canonical redirects and five isolated draft scenarios. Screenshots are written under `test-results/marketplace-refresh`.

Results: focused TypeScript check passed. The full desktop/mobile run passed 14 checks. After requiring names for guest questions/viewing requests, the targeted desktop/mobile enquiry run passed all 4 checks (`--grep 'public detail|anonymous questions' --output=test-results/marketplace-enquiries`). This covers 16 distinct browser cases, including the two new question cases. Desktop marketplace/detail/draft screenshots and the mobile marketplace were visually reviewed. The pre-existing Task 15 enquiry scenario was updated for required names and explicit viewing date preferences; that separate legacy suite was not rerun.

The first verification attempts found and corrected an incomplete local bootstrap fixture, invalid fixture image URLs and invitation-token clearing during development effect replay. Earlier failing/aborted runs are not counted as passing. Screenshot caret hiding caused development hydration warnings in the collection capture; the final enquiry run had no such warning. Existing brand-image sizing warnings remain outside this change.

Backend-only acceptance (generic magic-link/email-code login, passkeys/QR, cryptographic checks, actual staging publication, feed/canonical migration, CRM delivery, cross-company isolation and real-device proof) is not claimed by these frontend tests.
