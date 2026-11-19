# Task 05 — workflow, onboarding and email UI

Local frontend implementation, 18 November 2026. Production release and live-service acceptance are separate from this delivery.

## Reconciliation

| Area | Existing | Reuse | Fix / addition | Owner | Migration |
|---|---|---|---|---|---|
| Execution | Laravel canonical versioned engine; documented backend acceptance | Workflow management/runtime APIs, immutable references, guards, policies, outbox, audit | Added manager UI; no execution logic in browser | Existing backend / frontend integration | None |
| Identity | SessionWorkspace, role switcher, `/me`, role-scoped readiness | Existing CSRF, request IDs, scope query, live permission errors | Catalog permission visibility and role/scope remounting | Frontend | None |
| Workflow editor | Manager API and captured responses | Graph compiler, validation/impact, simulation, publish/rollback | Canvas, drag/keyboard visual ordering, explicit connections/branches, inspector, role selection, reference journeys, archive/clone/history | Frontend | None |
| Forms | Published Task 04 catalog and submission editor | Real active revision IDs; canonical form-submission action | Reference selectors and per-role progress history | Frontend | None |
| Email | Template catalog, current-brand renderer and shared delivery ledger | CMS SectionsEditor with optional text-only mode; preview/publish/test-send/status/retry | Localized subject/body, declared placeholders, sandboxed rendered preview, stable retry intent | Frontend | None |
| Review / migration | Authorized review queue and two-person migration APIs | Backend actions, current instance If-Match, impact token, reasons | Decision queue, history and explicit migration request/independent approval UI | Frontend | None |
| Branding | Existing logo component, typography and navy/teal shell | Existing local assets and brand API | Responsive studio styles | Frontend | None |
| Deployed site / providers | No authorized live session or deployment inspection in this work | Existing documented contracts | UNKNOWN: live DB/schema, homepage/login/chat parity, real SMTP/inbox, both isolated hosted deployments, SA release signoff | Release owner | No production writes |

## Routes

- `/admin/workflows`
- `/admin/email-templates`
- `/admin/workflows/reviews`
- Matching entries under `/en/dashboard/admin/…` and `/nl/dashboard/admin/…`
- Existing Buyer/Seller dashboard onboarding now includes fetched current step history and scheduled checks.

All mutations use the existing session and CSRF boundary. Definition and instance versions remain distinct. The backend decides access, current proof, transitions, approval independence, provider readiness and publication. Client-side simulation never establishes progress. Existing instances/references stay pinned. Required future-provider steps need valid adapters/references; the reference journey's contract number is only a label.

## Verification

Commands from this frontend directory:

```powershell
node scripts/sync-workflow-contract.mjs
node node_modules/typescript/bin/tsc --noEmit --project tsconfig.task05.json
node node_modules/@playwright/test/cli.js test --config workflows.playwright.config.ts
$env:NAUTICSECURE_NEXT_DIST = '.next/task-05-build'
npm run build
```

The schema sync extracts the required declarations recursively from the existing generated backend types. It excludes operation declarations, which currently contain duplicate `path` keys; it does not alter the backend generator. The dedicated typecheck avoids stale validator collisions from other Next.js output directories.

Production build PASS: compilation, TypeScript and 93 generated routes. Dedicated TypeScript check PASS. All 24 desktop/mobile browser checks PASS, including independent migration approval denial and reuse of the same delivery intent key after a lost test-send response. Tests intercept the API with synthetic responses matching the documented contract; they do not verify a live Laravel deployment or send real emails. Screenshots are under `test-results/task-05/` and were inspected at 1440px and 390px. Existing backend test results were read from the handoff, not rerun or re-certified here.

## Practical limits

Canvas reordering changes visual order; explicit connections define execution order. Branch priority/conditions, advanced actions and specialized provider bindings use bounded JSON fields with parse validation and server-side graph validation. History compares the metadata supplied by the existing versions APIs; they do not expose historical graph bodies. Migration uses explicit instance/revision IDs and the canonical approval process. Admin studio copy is English; email/node content supports NL/EN/DE and existing navigation retains Dutch/English labels. Authenticated live-site screenshot parity, real mail delivery, hosted isolation and release signoff remain unverified.
