# Task 15 frontend integration

Only the `nauticsecure` frontend was edited. Existing Laravel controllers and services were read to establish the actual API contract. No backend code, database, production configuration, mailbox, or external website was changed.

## Entry points

- `/nl/verkopen/start`: real multipart Quick Start, optional photos, required seller consent and international phone number; authenticated name/email prefill from `/me`. Optional boat/address/mooring details are collapsed on the initial short form.
- `/embed/seller`: the reusable form without the public site header/footer, sending `X-Brand-Channel: schepenkring_embed`. Install on the existing Schepenkring site using an iframe pointing to this route on that brand's frontend/API deployment. The embedding site itself was not changed. Keep the deployments isolated; the browser header is a channel indicator, not a deployment selector.
- `/m#TOKEN`: displays a continue button, removes the token from the address bar, and redeems only after a click. Uses the API's session and returned scoped intake token. Redirects are restricted to supported resource paths. Invalid/expired links offer resend with the API-required email, purpose and resource ID.
- `/verkopen/aanmelding/ID`: saved checklist, progress, upload status/recovery, versioned draft editing with autosave, and explicit photo upload. Shows actual API statuses and AI suggestions distinctly. A prepared mandate remains a draft; no signing action was added.
- `/mijn/zaken/ID`: opens the existing authenticated case workspace, offers and history.
- `/inbox/zaken/ID`: opens the existing inbox filtered to the case and selects the first permitted conversation. Branch filters and API access controls remain in effect. Case workspaces also link to this filtered inbox.
- `/nl/jachten/SLUG`: approved public brochure download plus guest inquiry, viewing request and offer forms. The API enforces minimum offers; the frontend handles `OFFER_BELOW_MINIMUM` without exposing the private floor. Email status is described as queued when applicable.

## Recovery

Typed initial seller fields are stored locally; pending photos are stored in IndexedDB. They are removed from the pending queue only after an API receipt confirms storage. Resume credentials use the existing session storage mechanism; cross-device access uses the backend email verification link. Uncertain submissions retain their idempotency key. Draft updates send `If-Match` and stop on conflicts instead of silently replacing newer server data. Manual refresh/retry controls remain available.

The Thank You copy comes from the Quick Start response, including partial upload warnings. Photo scanning is separate from byte storage. The later presentation preparation action uses the existing submit endpoint, which requires at least one ready photo and all retained files to pass scanning; this is separate from the initial optional-photo submission.

## API boundaries and deployment checks

- Guest lookups use `/seller-intakes/places/{autocomplete,resolve,marinas}`, debounce input, require confirmation and retain manual fallback. Schepenkring embed does not query the NS marina directory.
- The guest asset API provides metadata and status, but no authorized thumbnail URL. Pending local photos have previews; already stored server assets are listed by status. A full guest gallery needs an existing authorized delivery capability to be exposed by the backend.
- Draft PATCH supports the short seller/boat schema, not arbitrary engine/equipment/dynamic checklist fields. Those missing items stay visible and require the existing authenticated dossier/review workflow or a broader backend completion contract.
- The new short form uses Dutch copy and supports a preferred email language. The existing localized English upload journey was preserved.
- The embed route is prepared locally; it has not been installed on the live Schepenkring site. Cross-site cookie restrictions need a first-party deployment/reverse proxy on that site.
- Mailbox activation, real mail delivery/threading, published listing availability, legacy mapping and migration remain backend/operations work. No live end-to-end mail, AI provider or production journey is claimed by frontend fixture tests.

## Local verification

`npx tsc --noEmit -p tsconfig.task15.json`

`npx playwright test --config=task15.playwright.config.ts`

The browser suite uses a local SSR listing fixture and intercepted synthetic API responses; it does not contact production or send email. It runs desktop and 360px mobile coverage.

Verified: the scoped TypeScript check passed; all 18 focused journey checks passed (9 desktop, 9 mobile), run as separate viewport groups to fit local memory limits. Coverage includes optional-photo Quick Start, retained local files and typed fields, idempotent uncertain retries, click-only magic redemption/expiry/resend, scoped seller redirects, guest Google confirmation/manual entry, partial upload recovery, versioned autosave, inquiry/viewing contracts, brochure URL and server-rejected/valid offers. Desktop and mobile checklist screenshots were visually inspected.

The two superseded initial upload scenarios in `seller-intake.spec.ts` were updated for Quick Start while preserving the existing review/approval scenarios. Both updated scenarios also passed at desktop and 390px mobile sizes (4 additional checks): `npx playwright test --config=seller-intake.playwright.config.ts --grep "Quick Start|failed upload"`.
