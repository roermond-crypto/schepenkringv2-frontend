# Task 14 frontend release verification

Only frontend files are changed. Existing local work is preserved. The backend remains authoritative for access, response contracts, release blockers and sign-off eligibility.

## Reproduce from a clean checkout

Use Node 24 and `npm ci`, then `npx playwright install --with-deps chromium firefox webkit chrome msedge`.

For each brand (`nauticsecure`, `schepenkring`), set `PLATFORM_BRAND`, run `npm run build`, then `npm run test:release`. Build again when switching brands: branding is embedded at build time. Tests start their own production server on port 4314 or 4316. `npm run test:pwa -- --list` lists the checked-in PWA checks.

`npm run test:accessibility` runs the axe checks of the new release review area. `npm run test:lighthouse` collects three mobile runs of `/nl` and `/nl/auth`; repeat with `LIGHTHOUSE_DESKTOP=1` for desktop. Performance, accessibility and best practices must have a median score of at least 90 on both pages; SEO must reach 90 on the public home page. Login is intentionally `noindex`, so it has no SEO score requirement. Install Chrome for Lighthouse. `npm audit --audit-level=high` checks dependencies.

The frontend workflow runs both brand builds and seven browser/viewport projects, including Chrome tablet, Edge, Firefox, WebKit, desktop 1440, mobile 390 and 360. It preserves JUnit, JSON, axe attachments, screenshots, failure traces/video and a SHA/brand/run provenance file. Lighthouse and dependency checks run as separate required jobs. Configure these jobs as required repository checks before release.

## Quality Center

Open `/en/dashboard/admin?section=ops/quality` (or the Dutch equivalent), choose **Release review**, enter the exact build SHA, then review blockers, each brand's suites, missing task/role/browser cells, API/security/scenario summaries and sign-off history. Evidence is fetched only after a valid SHA is submitted. Changing the SHA or refreshing clears confirmation. Notes and an explicit review confirmation are required. Approval stays disabled while the server reports blockers. The server reevaluates the gate when recording a decision; 403/MFA/conflict errors remain visible and never become successful approvals.

The private documentation link defaults to `/super-admin/api-docs`. If the backend uses another host, configure `NEXT_PUBLIC_DEVELOPER_DOCS_URL` to its approved HTTPS documentation URL before building. The backend or ingress must serve that route and enforce its own Super Admin/MFA/session restrictions. The frontend does not download or publish a static OpenAPI copy or retain sandbox credentials. The backend documentation page owns sandbox availability and Try it.

## PWA updates

`prebuild` generates a non-secret deployment marker, imported by the service worker. Ship `public/pwa-version.js` with every build; it is generated and intentionally ignored by Git. This makes application-only deployments discoverable even if worker code did not change. A waiting worker offers **Update and reload** and **Later**. Reload occurs only in the tab that consents. Other tabs retain their page until navigation. Save open forms first. Returning to the tab or reconnecting checks for updates. Initial installation does not prompt. No API/private responses are cached; only `/` and `/nl` get the generic offline fallback.

The portable offline test serves the production worker bytes through a disposable local HTTP server and severs real connections, then checks fallback, private-request exclusion and online recovery. This avoids browser offline-emulation limitations documented in [Playwright's own service-worker tests](https://github.com/microsoft/playwright/blob/main/tests/library/browsercontext-service-worker-policy.spec.ts). App-level offline workspace locking is tested separately against the production frontend with browser offline events.

Release UI tests block service workers so API route fixtures remain deterministic. The separate PWA file enables real workers; its authenticated workspace fixture serves session responses at the HTTP boundary so reconnects cannot bypass protocol-level mocks.

## Evidence limits and remaining release work

Frontend release tests mock API responses. They prove rendering, safe text handling, client role filtering, CSRF/idempotency request construction, blocked approval and conflict handling. They do **not** prove server policies, cross-brand isolation, real response-schema conformance or the complete task/role matrix. No artificial matrix labels or PASS observations are added. A suite artifact alone must not satisfy those requirements.

The frontend workflow uploads artifacts, but does not hold an MFA session or import evidence into the backend register automatically. Use **Import executed test evidence** within release review to upload the original JUnit XML report (up to 20 MB) with the exact SHA, brand, tool/version, execution environment and artifact reference. It uses the existing MFA-protected backend importer with CSRF and idempotency, without inventing case properties or report results. CI's JSON provenance is retained alongside the original report. Lighthouse JSON/HTML must be converted by the existing trusted runner before JUnit import. The Findings, Test runs and API audit tabs expose the existing backend registers.

Backend API/schema/security suites, authorized staging DAST, physical iOS/Android installation, manual accessibility/CWV, full task journeys and Martijn's final sign-off remain independent release requirements. Lighthouse coverage here is limited to home/login; search, yacht detail and authenticated journeys need deployed fixtures and separate evidence. Do not interpret local or mocked checks as a completed production release audit.

## Local verification — 25 November 2026

Verification uses the uncommitted working tree, not a claimed release SHA. Both brand production builds succeeded during implementation; the final NauticSecure build also passed compilation and TypeScript after the fixes. Dependencies installed with zero reported vulnerabilities. The expanded release review/import form passed axe after fixing inherited button/header contrast.

The single-run Schepenkring desktop Lighthouse baseline recorded home Performance **84**, Accessibility **100**, Best Practices **96**, SEO **91**; login recorded **99 / 96 / 100** for Performance/Accessibility/Best Practices. Home performance therefore **fails** the configured 90 threshold. The report identifies slow initial server response (about 1.9 seconds of estimated savings) as its main opportunity. This local run includes the configured API origin and is not field CWV evidence. Raw reports are in `.lighthouseci/`; CI collects three runs per page and profile.

No evidence was imported into a real release register and no release was approved. Cross-browser results and failures are retained in `test-results/` and the HTML report, including host memory/process failures; those are not converted into passing cases.

WebKit verification completed with **6/6 PWA checks** and **11/11 release UI/accessibility checks** passing in separate runs. The network fixture validates automatic recovery using a new authenticated response, and the upload fixture verifies the XML bytes actually received over HTTP. The original failures remain available alongside retest reports; the latest passing WebKit release report is `test-results/nauticsecure-webkit-ui.xml`.

The final Chromium, Firefox and 360px mobile repeat passed **51/51 checks** with no skips or retries (`test-results/nauticsecure-verified.xml`). Combined with the WebKit PWA/UI runs, all **68 unique checks** in those four projects have passing local evidence. Chrome tablet, Edge and 390px coverage for the final source, the complete second-brand matrix, and GitHub Actions execution remain CI work; the checked-in configuration discovers **119 checks per brand** across seven projects. Earlier failures are retained, including one unexpected worker exit, rather than rewriting their results.

The final Chromium, Firefox and 360px mobile repeat passed **51/51 checks** with no skips or retries (`test-results/nauticsecure-verified.xml`). Combined with the WebKit PWA/UI runs, all **68 unique checks** in those four projects have passing local evidence. Chrome tablet, Edge and 390px coverage for the final source, the complete second-brand matrix, and GitHub Actions execution remain CI work; the checked-in configuration discovers **119 checks per brand** across seven projects. Earlier failures are retained, including one unexpected worker exit, rather than rewriting their results.
