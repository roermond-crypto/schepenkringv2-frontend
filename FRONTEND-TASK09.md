# Task 09 frontend integration

Backend source, migrations, routes and services were left unchanged. The local API already exposes staff assignment, workflow blockers and email delivery records; the frontend now consumes those contracts.

- Calendar: `/nl/dashboard/planning` and `/en/dashboard/planning`. Appointment cards open a keyboard-dismissible detail dialog. Existing appointment detail/edit routes remain available.
- Assignment: `GET /appointment-types`, `GET /resources?location_id=…`, and `POST /appointments/{id}/assign` with `resource_id`, required `role`, audited `reason`, `If-Match` and a retry-stable idempotency key. The server validates eligibility, skills and availability.
- Confirmation: missing assignment and workflow blockers remain visible. Dimension review requires an explicit acknowledgement that the dossier was verified before offering a server recheck and confirmation. The checkbox never overrides server validation.
- Rescheduling: drag an appointment onto a calendar date, retaining its Amsterdam wall time. Explicit confirmation calls the existing versioned API. No optimistic booking change is made; a 409 preserves the old appointment and displays server alternatives. Keyboard and touch users retain the reschedule dialog. DST gaps/ambiguities are validated by the API.
- Harbour: the task link opens the live task workspace with the current location. The legacy task component also uses the live workspace. Harbour route access checks `resources.view`, independently of yacht access.
- Language: calendar-local NL/EN/DE selector, translated appointment labels and localized dates; routing and the surrounding portal retain their existing languages.
- Offline: only the loaded calendar window is kept in memory, scoped to account, context and permission revision. No appointment data is written to browser storage. Navigation and role switching are blocked offline. Other workspace routes retain their existing offline lock. Logout broadcasts and authorization failures clear access. An offline viewing draft is explicitly labelled **Not submitted**, survives only while its form remains mounted, reserves no time, and requires online availability review followed by explicit submission. There is no automatic replay.
- Workflow and mail: display the API's workflow blocker, workflow instance link and email delivery status. Sending approved templates, KYC enforcement, resource locking and atomic confirmation remain backend responsibilities. Signed ICS download continues through the existing API.

Validation:

```powershell
npm run typecheck
npx playwright test --config=calendar.playwright.config.ts --workers=1
```

The browser suite uses intercepted API fixtures at 1440px and 390px. It checks empty calendars, real returned slot selection, conflicts, harbour resources/task navigation, assignment headers and payload, confirmation blockers, German Monday-first dates, offline snapshots, explicit draft submission and drag conflict rollback. It does not prove live database concurrency or email delivery.

Verification on 2026-11-25: full TypeScript checking passed. One browser run passed 17 functional cases; a browser startup crash affected the mobile drag case intended to be skipped. The skip now runs before page setup. The final rerun passed its first six cases, then the development server stopped responding (one loading timeout and subsequent `ERR_CONNECTION_REFUSED` failures); the mobile drag case was correctly skipped. A clean final browser-suite run remains outstanding.
