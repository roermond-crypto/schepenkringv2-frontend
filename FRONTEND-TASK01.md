# Task 01 local foundation verification — 25 November 2026

The user requested local testing for every role. This work preserves the pre-existing uncommitted frontend changes. It does not approve a release or modify production data.

Observed local stack: PHP 8.4.25, Laravel 13.42.0, Next.js 16.4.6, Node 24.21.0 and TypeScript 5.9.3. Verification databases are disposable SQLite files, not the application database.

## Audit and implementation

| Area | Existing / reused | Fixed / added | Remaining evidence / owner |
| --- | --- | --- | --- |
| Public routes | Existing public templates, original NauticSecure assets, identity registration and public conversation APIs | English home copy and locale links; English contact route; local signup aliases matching bootstrap; legal routes using published CMS content; session-bound assistant UI | Approved legal publications and original-site visual comparison / content owner |
| API integration | Laravel `/bootstrap`, `/me`, generated DTO command and portal contract | Generated foundation DTO subset used by the main client; public menus from bootstrap; portal menus from `/me.portals`; shared branding context; concurrent foundation reads coalesced and invalidated on mutations; protected docs proxy | Custom role to portal association and complete secondary admin journey review / backend + frontend |
| Role checks | Six seeded roles, scoped memberships, real MFA and existing isolated browser harness | Disposable local Buyer, Seller, Harbour Staff, Harbour Manager, Broker and Super Admin fixtures; desktop 1440 and mobile 390 browser suite | Buyer/Seller fixtures are genuinely onboarding-only; completed onboarding/KYC journeys require their own approved fixtures |
| Brands | Separate backend brand configuration, runtime-selected logos and build-selected frontend brand | Public footer/metadata identity uses deployment brand; NauticSecure video excluded from Schepenkring | Approved Schepenkring logo/design assets and remaining interior copy audit / brand owner |
| Release | Existing frontend release CI and backend readiness/contract tests | Dispatchable real-API foundation CI with explicit backend repository/ref; local isolation assertions and screenshot attachments | Hosted CI execution, staging isolation, independent parity approval / release owner |

## Reproduce

The sibling backend must be available at `../nauticsecure2-backend`, with its Composer dependencies installed. No dependency changes were made.

1. Backend: `php artisan api:types --no-interaction`, then `php artisan api:types --check --no-interaction`.
2. Frontend: `npm run api:sync`, then `npm run api:check` and `npm run typecheck`.
3. Run `node scripts/foundation-local.mjs setup nauticsecure` and `node scripts/foundation-local.mjs setup schepenkring`.
4. Run `npm run test:foundation`; set `FOUNDATION_BRAND=schepenkring` to repeat the other brand. `FOUNDATION_REPORT` optionally separates retest artifact folders.

For stable production verification, build with `PLATFORM_BRAND=<brand>`, `NAUTICSECURE_NEXT_DIST=.next-foundation-build-<brand>` and `NAUTICSECURE_API_ORIGIN=http://127.0.0.1:<backend-port>` (`4422` for NauticSecure, `4424` for Schepenkring), using `npm run build -- --webpack`. Set `FOUNDATION_PRODUCTION=1` for the browser command. `node scripts/foundation-api.mjs <brand>` independently tests all six roles through real HTTP. Run it sequentially with browser checks against the same fixture. Each test report identifies its environment and build ID; HTML screenshot reports are in `playwright-report/foundation-*/`.

Login, contact and mobile-menu controls wait for their client event handlers before enabling interaction. Selected role and organization/location context travel in dashboard URLs and are reauthorized by `/me` after reload. Forged or revoked contexts are discarded after backend denial. Canonical locale-independent CMS bindings are preserved.

The harness reuses the guarded `cms-browser-runtime.php` fixture. Each deployment has a new SQLite database, application key, database-backed session cookie/cache/queue namespace and private storage root. External providers are disabled and outgoing backend HTTP is blocked. Credentials remain in ignored `.navigation-real-test-results/`; never upload that directory. Browser evidence is written to ignored `test-results/foundation-*/`.

The real-API workflow is `.github/workflows/foundation.yml`. Dispatch with a reviewed backend commit. A private backend repository requires `FOUNDATION_REPOSITORY_TOKEN` with read access. The existing automatic release workflow still owns production builds, its browser matrix, Lighthouse and dependency checks.

## Observed checks

- OpenAPI 0.31.4 types and YAML regeneration/check passed. Regeneration produced no backend Git diff; the checked-in generated handoff was already current.
- Frontend generated foundation DTOs match the backend handoff. Full generated operation declarations have duplicate `path` properties and incompatible error index signatures, so only the transitive `Me`/`Bootstrap` schema declarations are consumed here; no hand-edited generated types or suppression was used.
- TypeScript passed with `node --max-old-space-size=1024 node_modules/typescript/bin/tsc --noEmit --incremental false`.
- Backend focused checks passed: **39 tests, 198 assertions** across `ReadinessControllerTest`, `PortalNavigationTest`, `PublicConversationTest` and `BootstrapControllerTest`.
- The focused backend suite also passes under `PLATFORM_BRAND=schepenkring` after making the existing NauticSecure-specific bootstrap fixture explicit. The default bootstrap repeat passes **15 tests / 70 assertions**; Pint passes.
- Both brand production builds pass compilation, TypeScript validation and static generation. Three client tests pass: concurrent response sharing, caller-owned cancellation and identity-read invalidation after authentication.
- Real HTTP role journeys pass **6/6 for NauticSecure and 6/6 for Schepenkring**, including MFA, scoped identity, chat and unread collections, protected API documentation access, logout and post-logout 401. Sanitized reports: [NauticSecure](test-results/foundation-api-nauticsecure/results.json), [Schepenkring](test-results/foundation-api-schepenkring/results.json). One earlier concurrent NauticSecure run saw a Harbour Staff MFA 500; the full repeat passed and the earlier error is not treated as a pass.
- Browser evidence covers both desktop (1440px) and mobile (390px). Schepenkring's original matrix passes **18/18 in one run**, without retries or skips: [HTML report](playwright-report/foundation-schepenkring-production/index.html).
- NauticSecure's original 18 unique cases all have passing evidence across the [initial production run](playwright-report/foundation-nauticsecure-production-final/index.html) (**12 passed / 6 failed**) and targeted [desktop](playwright-report/foundation-nauticsecure-desktop-recovery/index.html) (**2/2**) and [mobile](playwright-report/foundation-nauticsecure-mobile-recovery/index.html) (**4/4**) retests. Initial failures exposed fixture warmup, login-navigation timing and an open notification popover intercepting mobile clicks; the harness now waits for API readiness and settled login, and closes the popover before opening navigation. This is not a claim of one clean 18/18 NauticSecure run.
- Additional NauticSecure signup and Super Admin checks pass **4/4** on the final production bundle: [report](playwright-report/foundation-nauticsecure-signup-and-admin/index.html). Signup reaches Laravel's 202 verification state and `/me` remains 401 before verification. Super Admin private docs return 200 for JSON and HTML; other roles receive 403.
- Additional Schepenkring signup submissions pass **2/2**: [report](playwright-report/foundation-schepenkring-signup/index.html). Together the reports provide passing evidence for **40 unique brand/viewport/scenario combinations** (20 per brand), with the NauticSecure retest qualifications above.
- Isolation checks pass for separate database, application/monitoring keys, cookie, cache, queue and private storage namespaces; cross-brand sessions receive 401 and cross-brand credentials 422. Readiness rejects missing/wrong tokens and accepts its deployment token. These checks use local fixtures.
- Early development attempts hit allocation failures and timeouts; they are not passing release evidence. Production verification uses one worker and explicit PNG attachments without memory-heavy tracing. No baseline comparison approval is implied.

## Limits

Local fixture separation does not prove staging Redis, storage permissions, secrets, backups, provider isolation or hosted monitoring configuration. No staging deployment was changed. Empty legal CMS content is visibly unavailable and no legal policy was invented. Schepenkring falls back to its existing text identity when no approved logo is published; that is not brand-parity sign-off. Screenshots establish the observed local state, not approved parity with the original live site. Task 01 remains open for those acceptance items.
