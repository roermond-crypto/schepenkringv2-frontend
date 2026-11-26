# Task 04 — Hassan frontend handoff

Scope: the Next.js frontend only. No backend code, migrations, configuration, production data, external research calls, or Trello comments were changed. The supplied diagram is an architecture reference, not a page design.

## Frontend audit

| Existing | Reuse | Fix / missing | Owner | Risk |
| --- | --- | --- | --- | --- |
| `/admin/forms` with search, create, clone, archive, draft/publish and versions | Existing versioned forms API and optimistic locking | Replaced JSON-only editing with visual field/group/type/order/options controls, translations, editable conditions, validation/access JSON and per-field research policies | Hassan | Server remains authoritative for schema cycles, type compatibility and published immutability |
| Published schema viewer | Existing POST `/forms/{id}/preview` | Added saved-version role/locale/value preview through the participant renderer; evidence upload and address lookup are disabled in previews | Hassan | Unsaved edits must be saved before server preview; repeatable row preview is not implemented |
| Buyer/Seller KYC, typed answers, autosave, conditional projection, correction, private uploads | Participant renderer, Task 03 upload intents/scans, existing session and API client | Added unsaved/required-field feedback, offline status/reconnect handling and unload warning; fixed stale draft editor reset after reloading latest version | Hassan | Session security locks the workspace offline; last saved draft resumes, unsaved edits are not persisted |
| Reviewer queue/detail, claim, reasons, sensitive read and signed evidence downloads | Existing KYC APIs and MFA authenticator | Added frontend approval block for evidence that is not ready; existing MFA-required response opens authenticator | Hassan / Frank | Server must still enforce self-review, scope, MFA and evidence readiness |
| AI research availability-only panel | Existing research routes and server eligibility | Added single research, run history/status, bounded polling, cost/reservations, source library, supported human Accept/Edit/Reject, incident/attempt history, retry and extra budget approval | Hassan | Ambiguous/conflicting identity cannot be accepted; no automatic KYC approval |
| Existing identity directory | Scoped `/users`, research eligibility and bulk endpoints | Added paged existing-client search, separate Buyer/Seller selection, eligibility check and bulk start, run inspection | Hassan | Directory access requires existing `users.view` authorization; no fallback user creation |
| Task 01 API envelope; Task 02 session/roles; Task 03 media; Task 08 AI; Task 12 operations; Task 14 Playwright | Existing clients, hooks, signed URL helper, MFA UI, CSRF/idempotency/If-Match | No duplicate engine, storage or API client | Hassan / Frank / Peter | Production security and legal approval are UNKNOWN; browser fixtures do not prove them |

## API differences and backend handoff

The implementation follows the checked-in routes rather than the proposed routes in the task notes:

- Start: `POST /kyc/reviews/{submission}/research-runs` with `purpose`.
- Browse/read: `GET /kyc/research-runs` and `GET /kyc/research-runs/{run}`.
- Eligibility/bulk: `POST /kyc/research-runs/eligibility` and `/bulk` with existing `{user_id, role}` records. The backend is all-or-nothing for bulk start, maximum 20 records; the UI matches it.
- Human decision: `POST /kyc/research-runs/{run}/candidates/{candidate}/decisions` with `action`, reason, source, identity confirmation and the candidate's If-Match version.
- Budget/resume use existing `/budget` and `/resume`; reconciliation of uncertain provider charges remains an Operations/backend responsibility. Retry is disabled while calls are running or uncertain.

Frank must resolve these gaps before acceptance/release:

1. The actual API reports **USD daily person budgets** and configured search estimates/token costs, not the brief's EUR 1/person/run or reconciled invoice amount. UI labels the supplied currency and cost basis truthfully.
2. Run details do not expose model, duration, structured identity match reasons, missing-information checklist or provider failure details. The UI does not invent them. Sources expose observed date and hostname when publisher is absent.
3. The checked-in `KycResearch::decide()` records the candidate decision/history but does not update `form_answers`. UI reports a recorded suggestion decision; do not treat that as a saved typed KYC answer. No frontend workaround writes research values directly into protected submissions.
4. Ambiguous, conflicting, unknown or uncited suggestions are blocked from acceptance in this UI. Conflicts require lawful independent resolution and a new corroborated result; backend conflict overrides are deliberately not exposed here.
5. No `/admin/kyc-research/settings` endpoint exists in the checked-in research route file. Reuse existing AI/Operations settings; privacy approval and provider enablement remain server controlled.
6. Public source URL rendering is HTTPS-only, uses no-referrer/noopener and treats titles/excerpts as text. Acceptance requires the returned source excerpt to contain the exact quote and proposed answer. This is not independent identity verification.
7. Published field IDs are not supplied on candidates (only field keys); model, retention/legal hold, EU privacy/Wwft approval, audit durability, billing and both staging DBs remain Frank/Peter verification items. UNKNOWN where not executed.

## Verification

The Task 14-compatible fixture suite uses Playwright, Chrome, retained failure traces, JUnit XML, 1440px desktop and 390px mobile. All requests are intercepted with synthetic identities; no real people are researched and no backend writes occur.

```powershell
npx tsc -p tsconfig.forms.json --noEmit
npx playwright test --config=forms.playwright.config.ts
$env:PLATFORM_BRAND = 'schepenkring'
npx playwright test --config=forms.playwright.config.ts
```

Reports: `test-results/{brand}-forms.xml`; failure traces/screenshots: `test-results/{brand}-forms/`. The dedicated TypeScript config avoids conflicting pre-existing `.next/types` and `.next/dev/types` generated route definitions that make the repository-wide default check fail.

Coverage: conditional company registration, stable field keys and version headers; translations/preview/mobile overflow; form conflicts; cited decisions with identity confirmation; unsafe source URL/markup; ambiguous identities; single/bulk legal gating; existing-client IDs; Buyer/Seller idle autosave and conflict reload. Live backend integration, provider billing/failure injection, 50 consented identities, full cross-brand authorization, Peter's independent QA and SA/legal release approval are not proven by fixture tests.

## Recorded results — 25 November 2026

- Final focused TypeScript check: PASS (`node --max-old-space-size=512 --max-semi-space-size=4 node_modules/typescript/bin/tsc -p tsconfig.forms.json --noEmit`). Changed tracked files also passed `git diff --check`.
- NauticSecure: 19/20 checks passed in the final full run; the mobile cited-decision case timed out before the queue loaded and then passed in a focused rerun. Evidence: `test-results/nauticsecure-forms.xml` and `test-results/nauticsecure-forms-retry.xml`.
- Schepenkring: 19/20 checks passed in the sequential rerun; the desktop preview case timed out before the form loaded and then passed in a focused rerun. Evidence: `test-results/schepenkring-forms-retry.xml` and `test-results/schepenkring-forms-preview-retry.xml`. The first interrupted run remains in `test-results/schepenkring-forms.xml`.
- All 40 distinct brand/viewport/scenario combinations passed across those runs and focused retries. These are **not clean single-pass suite results**. Initial attempts also encountered Windows file permissions and process memory failures; the test build now uses one compilation worker. Success screenshots were visually inspected; automatic failure screenshots/traces remain enabled.
- Additional UI recovery checks cover 429 and 503 responses, re-enabled explicit retry controls, sanitized request IDs and no false successful research run.

For a fresh clean matrix on a host with sufficient memory, rerun the commands above. Optional `FORMS_REPORT_SUFFIX` keeps additional reports separate. No live API, provider, production or release acceptance is implied by these results.
