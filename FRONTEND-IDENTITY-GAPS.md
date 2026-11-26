# Task 02 frontend integration

Backend files are unchanged. The existing branded Roles & permissions page is reused.

## API integration

- Role create/clone sends `role_group`, `requires_invitation`, and `allowed_scope_types` to `POST /api/v1/roles` or `/roles/{id}/clone`, together with the existing key/name/reason. Clone initializes these controls from the source role.
- Role details display `effective_restrictions`. Assignment/invitation forms use the server's effective invitation requirement and allowed contexts, including an empty context intersection. These controls are advisory; backend authorization remains authoritative.
- The current PATCH contract only accepts name/reason, so existing roles' restrictions are displayed read only. Create/clone exposes the supported settings.
- Matrix edits debounce `POST /api/v1/roles/{id}/permissions/preview` with the proposed grants, `If-Match`, CSRF and an idempotency key (required by the current route middleware). Affected users, assignment counts by context, approval requirements and blockers appear before submission. Save is disabled until the preview matches the draft and role version and has no blockers. Further edits, version changes and workspace revisions invalidate the displayed impact. Saving retains the existing versioned PUT contract and backend enforcement.
- Access Preview sends `permission`, `resource_type`, and `resource_id` in addition to user/context to `GET /api/v1/access/preview`. Yacht, case and contract actions come from the registered permissions API. ALLOW/DENY comes exclusively from `decision`, with its reason and matched grants. Context-only results never claim record access. A missing record decision does not imply permission.

## Realtime limitation

The current backend routes expose no authenticated identity push stream, WebSocket subscription or permission-version event endpoint. Cross-browser immediate invalidation cannot be completed solely in this frontend. The existing `/me` polling fallback is reduced from 60 to 10 seconds for visible workspaces; focus, visibility restoration, online restoration and local BroadcastChannel updates also refresh. This is polling, not realtime. Backend requests continue enforcing revoked permissions immediately.

## Verification

Run `npx tsc --noEmit --incremental false` and `npx playwright test --config=identity.playwright.config.ts`.

The isolated browser suite uses API fixtures on desktop and mobile to check custom restriction payloads, server-driven invitation/context UI, pre-submit impact gating and invalidation, record-policy denial despite context capabilities, and remote permission-version changes via polling. These tests verify frontend contract behavior, not a live backend or production security sign-off.

Validation in this workspace: An initial TypeScript run passed with incremental output disabled; a final full-workspace run reported unrelated errors in `app/api-types.generated.ts` and public locale layouts. The desktop matrix impact test passed in an initial browser run. The complete suite could not be verified: the Next.js dev server repeatedly exhausted host memory, causing startup timeouts and connection-refused failures. A larger heap did not resolve host allocation failures. Rerun the browser suite on a host with sufficient available memory.
