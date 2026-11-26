# Central authentication frontend — 26 November 2026

Scope: frontend only. No backend source, dependencies, database, deployment configuration or production rollout changed. Existing working-tree changes in both repositories were preserved.

## Backend audit before implementation

- `../nauticsecure2-backend/composer.json` uses Laravel 13 with the `web` session guard (`config/auth.php`). Authentication is implemented by the application's identity services, rather than Fortify, Jetstream or a separate identity provider. There is no installed WebAuthn integration or passkey API in the inspected authentication routes.
- `app/Http/Controllers/Api/V1/Auth/SessionController.php` validates the password, clears old assurance, regenerates the session, binds deployment/session versions, and invalidates the session on logout.
- `app/Services/Identity/MfaService.php` retains encrypted TOTP enrollment in `mfa_factors`, encrypted recovery-code hashes, counter replay protection, one-use recovery consumption, session regeneration, and server session keys `mfa_at`, `mfa_factor_id`, `mfa_context`. The assurance context includes deployment and user permission/session versions.
- `RequireIdentityMfa` protects privileged routes. Safe requests can reuse session assurance when `IDENTITY_SESSION_MFA_ENABLED` is enabled; unsafe requests still require fresh assurance. Additional resource policies preserve sensitive-action step-up. The feature flag defaults to false; the frontend does not enable it or weaken these checks.
- `SecurityController::mfaStatus` exposes `GET /api/v1/auth/mfa?purpose=session|sensitive`. Mandatory enrollment currently follows Super Admin membership or roles with critical permissions, with sensitive purpose always requiring verification. It returns enrollment, methods, session/fresh verification, intended destination, and **`passkeys_available: false`**. This is the implemented policy; it does not yet implement the requested broker/admin passkey rollout matrix.
- Existing `MagicLinks` and `QuickStartController` issue/redeem deployment-bound hashed, expiring one-use customer links. `/m` consumes fragment tokens and supports the existing purpose/resource-bound resend endpoint. This is not a generic email-only login request API. Existing buyer/seller invitation, registration and contact-verification flows remain in place.
- Protected pages displayed forms because `ApiState` and several business components rendered `Authenticator` directly; dashboard account pages also embedded it. Its enrollment toggle was available independently of backend policy.

## Frontend implementation

- `/login/mfa`: standalone verification, existing TOTP/recovery-code submission, required first-time enrollment, recovery-code acknowledgement before leaving, server assurance recheck, error/rate-limit display, session-expiry handling, and logout. English/Dutch wording follows the caller's locale.
- `/account/security`: backend enrollment status, optional enrollment for customers, existing-factor verification and password-confirmed replacement after fresh verification. `/account/security/passkeys` accurately explains that this deployment cannot yet register or verify passkeys. No synthetic QR, passkey credentials, enrollment endpoint or bypass is implemented.
- Password login and magic-link redemption read the server's MFA state before opening the requested workspace. Existing calendar, payment and seller-review return flows are retained. A personal-access-link entry points to the existing `/m` flow. Customers with an additional privileged role follow the stronger backend policy after email redemption too.
- The shared API client redirects `MFA_REQUIRED` responses to the central page, including upload failures, preserving local destination queries and the server's fresh-verification requirement. Embedded forms were removed from shared error handling, tasks, media, identity administration, and dashboard account pages. Account screens now link to security settings.
- Redirect validation rejects external destinations, authentication loops, API destinations, backslashes, encoded paths and secret-bearing query keys. No verification status is persisted in browser storage. Failed mutations are not automatically replayed after verification.
- New security routes have private/no-store, noindex and no-referrer headers. Deployment branding continues to use the existing brand configuration; no identity data crosses deployments.

## Verification

Read-only backend baseline: `php artisan test --compact tests/Feature/MfaSessionAssuranceTest.php` passed **11 tests / 115 assertions**. No backend source was edited. Tests cover existing TOTP/recovery, permission changes, customer exemption, stronger combined roles, revocation, login/logout and deployment/session assurance.

Frontend commands:

```text
node --test scripts/foundation-client.test.mjs
npx tsc --noEmit -p tsconfig.authentication.json
npx playwright test --config=authentication.playwright.config.ts
```

Browser tests use mocked backend contracts on desktop/mobile, not staging accounts or real cryptographic/device verification. **24 unique browser cases passed** across the central MFA run (12), customer-link/refresh run (10), and endpoint-specific policy run (2). The last two use `--grep 'magic|email link|refresh rechecks' --output=test-results/authentication-links` and `--grep 'endpoint-specific' --output=test-results/authentication-policy`, respectively. Client/redirect unit tests: **5 passed**. Initial browser failures from cold compilation timing, a locator also matching Next's hidden alert, and memory pressure remain separate from the corrected passing runs; no staging outcome is implied.

Desktop and mobile `central-mfa.png` screenshots under `test-results/authentication-policy` were visually inspected. The layout keeps the verification fields, errors, recovery help and logout outside the dashboard. Recordings are generated for every browser case. The desktop enrollment walkthrough is `test-results/authentication/authentication-required-en-8b52e-ry-codes-until-acknowledged-desktop/video.webm`.

`git diff --check` passes for the changed tracked authentication files. The initial sandboxed Next.js runs hit Windows generated-file permissions; browser verification used an approved execution with an isolated `.next-authentication` build. A concurrent TypeScript/browser run exhausted host memory. The final separate `node --max-old-space-size=2048 node_modules/typescript/bin/tsc --noEmit -p tsconfig.authentication.json --incremental false` **passed with exit code 0**.

## Remaining backend / staging acceptance

Maintained WebAuthn library, challenge/signature/origin/RP verification, registration and management APIs, strong-role policy rollout, approved privileged recovery, security-change notifications, assurance rollout configuration and Android/iPhone/Windows Hello testing remain backend/staging dependencies. Backend policy alone decides access and sensitive-action step-up. No native passkey/QR/device proof or joint KCODER/Hassan acceptance is claimed by this frontend delivery.

The user clarified that frontend integration for both backend phases is desired. Reinspection still found no Phase 2 route, service, dependency or OpenAPI contract in this checkout. `php artisan route:list --path=auth --except-vendor --no-ansi` lists 14 authentication routes, all existing password/email/TOTP/recovery flows. Local `origin/main` matches the current remote main SHA `ad543eeba8e93e191de56b53c47abe0ff0097ab8`; the remote HassanDev branch matches the checkout SHA `2193445e6773db70018834019ce145a02b889eb2`. A Phase 2 backend branch/folder/deployment/API handoff was requested before inventing any frontend WebAuthn contract. Backend source remains untouched.
