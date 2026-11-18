# NS2 Task 01 frontend audit

## Task 03 integration handoff

The attached diagrams describe the architecture and the design reference. The existing Next.js pages supply the local design and fallback copy. They already differ from some current live copy and interactions; adding CMS bindings does not establish live-site pixel parity.

| Existing | Reuse | Task 03 integration | Remaining release evidence | Owner |
| --- | --- | --- | --- | --- |
| Dutch home, buying and selling templates | Shared hero, typography, photos, nav, footer and assistant destination | Published SSR, field-level pencil controls, private preview on the actual page, published SEO | Compare the approved live site and local output at 1440 px and 390 px, including listing, consent and authenticated chat | Hassan |
| Laravel CMS, scoped roles and operational stores | Task 02 capabilities, cookie/CSRF, If-Match, audit and outbox | One content manager and shared editor for pages, blocks, translations and revision history | Hosted staging and sign-off | Frank / Hassan |
| Laravel media processing and brand slots | Signed uploads, original storage, variant jobs, metadata, usages and bootstrap | One Media Studio and picker, variant recipes and previews, replacement impact, canonical logo links | Validate worker, private storage, real antivirus and two isolated staging deployments | Frank / Hassan |

| Canonical route / key | Public binding | CMS fields |
| --- | --- | --- |
| `/` / `home` | `/nl`; title, hero photo and first CTA; “Waarom dit werkt” area | `hero.title`, `hero.description`, `hero.image`, `hero.image_variant`, `cta.label`, `cta.href`, `body.title`, `body.description` |
| `/verkopen` / `selling` | `/nl/verkopen`; title, hero photo and first CTA; “Begeleiding” area | Same registered fields |
| `/aankopen` / `buying` | `/nl/aankopen`; title, hero photo and first CTA; “Begeleiding” area | Same registered fields |

All three support typed sections and published SEO. Laravel returns the document, revision and asset IDs; the frontend has no hard-coded DB identities. Dutch is the only public marketing locale in this checkout. English and German revisions are available in the manager through the Laravel locale contract. Missing or archived CMS publications fall back to the checked-in Dutch template.

Bootstrap supplies the shared website and account logo. The legacy fallback remains `public/brand/nauticsecure-logo.png`, SHA-256 `82124f77eda147eb938bf756e0d5c96b147bed710913e04599dffcd55bd35003`. The original public asset was observed as `/_next/static/media/schepenkring-logo.ea9554b9.png`; the filename does not establish brand approval.

Configure `NAUTICSECURE_API_ORIGIN` with the matching Laravel deployment and set Laravel's `FRONTEND_URL` to the corresponding public origin for SEO URLs. Review/import approved content and logos as drafts with the existing [API handoff](../nauticsecure2-backend/docs/api/task-03.md) and [release and recovery runbook](../nauticsecure2-backend/docs/progress/task-03-runbook.md). Record the returned IDs and check permission, audit and publication linkage through Laravel. Roll back content with a previously published revision and a fresh version; use the previous compatible frontend build for a code rollback. No production import or deployment is part of this integration.

## English admin design follow-up

The supplied admin account reached the live English Admin Overview. Read-only navigation confirmed ten sidebar views and nine additional pages linked from Quick access, counting the overview among the sidebar views. The local previews are available from `/en/auth` and `/en/dashboard/admin`. They use the observed shell and route names with fictional records. Sample edits are held in page state and reset on reload. Live account credentials, sessions, and dashboard records are excluded from the local templates. Other roles remain outside this audit.

## Original public-site audit

The implementation notes and local screenshots below describe the parity pass. The subsequent design revision restored the modern layout and full-width carousel while retaining the NauticSecure logo, palette, and public content sections. The first slide uses the aerial yacht photo from the modern design.

This checkout is a local Next.js frontend. The public NauticSecure website served as the design and route reference. The foundation changes apply to the local frontend. Production remains the source for sign-in, authenticated sessions, and the assistant.

Local stack verified with Node.js 24.21.0, npm 11.19.0, Next.js 16.4.6, React 19.3.1, and TypeScript 5.9.3.

## Existing, reuse, fix, missing, later

| Existing | Reuse | Fix in this checkout | Missing or unknown | Later work and owner |
| --- | --- | --- | --- | --- |
| Dutch public header, wordmark, navy and teal styling, split hero | Original header PNG and locale icon, Geist, Inter and Playfair Display assets, and original marketing photography | Restore live-style navigation, replace the prototype slider with the split hero, and share the hero across homepage, buyer and seller pages | Full page visual sign-off, footer and consent parity, additional locales, and the install flow | Hassan compares the remaining templates to the live baseline with the design approver |
| Public sign-in at `/nl/auth` and account entry points under `/nl/signup` | Existing production flows via normal links | Make sign-in available from desktop and mobile navigation | Approved test identities, session and CSRF details, logout, password reset results, and role-specific dashboards and notifications | Hassan audits with authorized accounts. Frank confirms the session and CSRF contract |
| Public NauticSecure AI Assistant opens on desktop and mobile | Existing production assistant | Link visitors to the live site for the assistant | Authenticated inbox, conversations, attachments, and chat error states | Hassan captures authorized UI. Inbox and AI implementation belongs to a later card |
| Published public yacht, harbour, contact, and FAQ URLs | Live listings, directory, and contact-form destinations | Keep local navigation to the prototype views and the existing live destinations for those workflows | The local discovery, contact, and FAQ templates still require full parity review | Hassan audits and reproduces approved templates |
| Next.js App Router, React, TypeScript, npm | Shared navigation, layout, CSS tokens and frontend components | Add the reusable public hero and retain the responsive shell | No Laravel checkout, OpenAPI document, staging API URL, or role fixtures were available | Frank supplies contracts and fixtures. Hassan implements the contract-checked frontend client and role-aware shell after verification |

## Route inventory

| Route | Local frontend behavior | Evidence |
| --- | --- | --- |
| `/`, `/nl` | Dutch homepage, shared header and footer | Live `/nl` rendered at 1440 and 390 px |
| `/nl/aankopen`, `/nl/verkopen` | Public service pages with original hero media and existing signup links | Both live routes rendered at 1440 and 390 px |
| `/nl/yachts`, `/nl/harbors` | Discovery templates with links to the live inventory and directory | Destinations appear in the live footer. Live directory content was unavailable to the audit fetch |
| `/nl/contact`, `/nl/faq` | Local contact and FAQ templates. Contact form opens on the live site | Both appear in the live footer |
| `/nl/auth` | Desktop and mobile sign-in links open the live site | Public sign-in page returned HTTP 200 at 1440 and 390 px. No form was submitted |
| `/nl/signup?role=buyer`, `/nl/signup?role=seller` | Existing live signup links | Links observed on the buying and selling pages. No accounts were created |

The live homepage uses Dutch copy and a Dutch locale indicator. Its browser title is reflected locally. Other locales and canonical or alternate metadata parity still need review.

## Frontend handoff

The observed header asset is `/_next/static/media/schepenkring-logo.ea9554b9.png` on the live site. The local copy is `public/brand/nauticsecure-logo.png`. The public palette includes `#003566`, `#001d3d`, `#08263d`, `#173f63`, `#0f6c86`, `#f2f6f8` and `#c6a46c`. The observed header is 80 px tall. The local hero uses Playfair Display italic, Inter for body text and Geist for navigation and labels.

The frontend currently makes zero calls to the proposed Laravel API. Before integrating it, confirm the published OpenAPI schema and base URL, supported credential and CSRF flow, and exact response fields for `/api/v1/bootstrap` and `/api/v1/me`. Supply scoped role and capability fixtures, authorized test accounts, and 401, 403, 422, 429 and 5xx fixtures with request IDs. The second platform's approved identity and asset set are also pending. Role and feature visibility should use the server response once available.

Production screenshots are named `live-{home,buyer,seller,login,assistant}-{1440,390}.png` in the audit evidence folder. The login screenshots are public only. The assistant was opened without submitting a prompt. Authenticated evidence and formal visual approval remain pending.

Local comparisons are named `local-{home,buyer,seller}-{1440,390}.png`. The production build passed. Chrome checked the seven local public routes at 1440, 768, 390, and 320 px. The check covered asset loading, horizontal overflow, keyboard menu operation and focus restoration, the sign-in and assistant destinations, and zero requests to the proposed API.

## Task 06 handoff — 17 November 2026

This checkpoint builds on the earlier public-site audit. The public production check confirmed that the NauticSecure navigation links to `/nl/yachts`; the public HTML fetch exposed only the registry loading state. Authenticated production workflows, deployed database and route configuration, deployment isolation, and legacy yacht data remain **UNKNOWN**. No production writes were made.

| Existing | Reuse | Fix delivered | Missing or unknown | Migration | Owner |
| --- | --- | --- | --- | --- | --- |
| Existing Dutch site shell and yacht discovery route | Site header, footer, logo, fonts and button styles | Real marketplace at `/nl/yachts`; canonical approved details, sold state, slugs, Open Graph and sitemap | Live catalogue and responsive visual signoff | Keep existing entry route. Redirect stale listing slugs using the API's redirect result. | Frontend |
| Laravel Task 06 public and authenticated APIs | Public snapshots, cursors, facets, scoped sessions, CSRF, version checks and idempotency keys | Public filters and gallery, per-user favorites and saved searches, scoped dossier workspace and moderation | Hosted end-to-end test with buyer, seller, broker, harbour and Super Admin accounts | No new data store or migration. Laravel owns yacht/listing IDs and asking price. | Backend + frontend |
| Task 04 schema and Task 03 media | Existing form inputs and builder; upload, scan, variants and signed downloads | Grouped and repeatable specifications, autosave, migration preview, photo order/cover, ownership and mandate review | Approved production schema, media worker and seller readiness configuration. Yacht document uploads currently accept supported image formats. | Schema value migration requires explicit selection and remains server-authorized. | Super Admin + backend |
| Existing session, verified login and messaging | Existing login, dashboard, MFA, chat and audit workspace | Introduce yacht navigation and the API's moderation deep link | Authenticated production parity and joint release signoff. No marketplace inquiry action is exposed. | No auth, messaging or legacy backfill migration introduced by the frontend. | Site owner + frontend |

For local browser verification from the frontend checkout, run `npm run build`, then `npx playwright test --config marketplace.playwright.config.ts`. The fixture server replays sanitized Task 06 API captures from the sibling Laravel checkout. Playwright exercises buyer, seller, broker, harbour and Super Admin screens at 1440 px and 390 px and writes screenshots to `test-results/task-06`. This is frontend contract evidence; hosted readiness, media scanning and access enforcement must still be verified against the deployed Laravel API.

Backend verification on this checkout: `php vendor/bin/phpunit tests/Feature/Yachts` passed 57 of 58 tests. The concurrent yacht creation test fails parsing a worker response at `ListingConcurrencyTest.php:65`; the focused rerun reproduced that error. The price-edit and duplicate-publish cases passed on the rerun. No backend code was changed in this frontend handoff.

Frontend verification: the production build passed. All 14 fixture-backed browser cases passed across 1440 px and 390 px, with the desktop moderation case passing on a focused rerun after a timeout in the full run. The public checks cover loaded media, canonical redirects, sold state, sitemap and hidden drafts. Workspace checks cover scoped harbour access, stale edits, conditional autosave and versioned moderation.

## Task 05 frontend — 18 November 2026

Added the visual workflow studio, localized email catalog/editor, independent workflow review queue, explicit migration console, and richer role-specific onboarding history on the existing Laravel contracts. Reused the current session/scope/brand shell, CMS section controls, published form/email revision references and canonical delivery APIs. No backend schema, database activation or production writes were needed. See [Task 05 frontend reconciliation and verification](TASK-05-FRONTEND.md) for routes, exact commands and verification boundaries. Desktop/mobile contract tests cover 1440px/390px; deployed authenticated parity, real SMTP/inbox, hosted isolation and SA signoff remain UNKNOWN.
