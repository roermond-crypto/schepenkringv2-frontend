# Task 03 frontend follow-up

Frontend changes only. Laravel source, migrations, database, storage and production content were not changed.

- The shared editor can submit a saved locale revision for review. Content Manager includes a review queue with status filters, an authorized revision preview, independent approval without publication, and request-changes notes. The UI prevents self-approval and approval of stale reviews; existing server policies remain authoritative.
- `/en`, `/de`, and their `/aankopen` and `/verkopen` pages reuse the existing public components and CMS document keys. Drafts, previews, publications and website links use the selected locale. The language picker links to these local routes. Missing translations show a visible Dutch-fallback notice. Existing static copy remains Dutch, with a notice on translated pages; no content was machine-translated. Published SEO uses the API canonical/hreflang values and marks API-declared fallback pages noindex.
- Stale saves include `base_revision_id`. The editor preserves local changes, fetches the authorized current locale draft, and compares original/local/current values, including SEO and structured sections. Overlapping changes require a selection. Applying choices rebases the draft onto the fetched version; normal draft autosave resumes with If-Match. Another concurrent write can still produce a fresh conflict. Reload-and-discard remains available.
- Media Studio loads replacement batches and previews the full reversal across documents/locales before one undo request. It displays drift and disables undo when a later page change prevents reversal. The server rechecks the operation atomically on apply. Original assets and revision history are retained by the existing backend.
- WorkspaceLoading uses the shared BrandLogo component and the workspace's bootstrap logo URL, including the Schepenkring fallback.

## Existing API contracts used

`POST /content/{id}/reviews`; `GET /content/reviews?status=&limit=100`; `POST /content/{id}/reviews/{review}/approve` with `publish:false`; `POST /content/{id}/reviews/{review}/request-changes`; existing authorized content/preview APIs; `GET /media/{id}/replacements`; `POST /media/{old_asset_id}/replacements/{batch}/revert` with `apply:false/true`; and existing bootstrap branding.

Review queue results are limited to the API's maximum 100 entries. Decisions on reviews or media reversals are always validated again by the API.

## Verification

Verified 25 November 2026: source TypeScript check passed; `git diff --check` passed; all 14 focused Chrome scenarios passed (7 at 1440×900, 7 at 390×844 with touch). Screenshots were inspected at both widths.

Local evidence: [desktop results](test-results/cms-gaps/desktop-results.json), [mobile results](test-results/cms-gaps/results.json), [desktop screenshots](test-results/cms-gaps), [mobile screenshots](test-results/cms-gaps-mobile). Reports and screenshots are generated artifacts and are gitignored.

```powershell
npx tsc --project tsconfig.cms-check.json --noEmit
npx playwright test --config cms-gaps.playwright.config.ts
```

The source check excludes stale generated Next route declarations from unrelated local QA builds. The Playwright suite runs the actual Next frontend against an isolated in-memory API fixture on localhost, with non-loopback browser requests blocked. It covers review handoff/decisions, both locale revision flows on all three public page bindings, three-way conflict reconciliation, successful full replacement reversal, drift-blocked reversal, and configured loading-screen branding. Each scenario checks horizontal overflow and saves a screenshot at 1440px desktop and 390px touch/mobile.

This is frontend contract and interaction coverage. It does not certify live Laravel authorization, database transactions, real media processing/cache invalidation, deployment, or production screenshot parity. The QA build uses a separate `.next-cms-gaps` directory and one build worker to reduce memory use.
