# Requirements fixes — 28 November 2026

Scope: frontend source and regression tests only. No Laravel source, backend configuration, migrations, database records or provider settings were changed. Pre-existing backend working-tree changes were preserved.

## Delivered frontend changes

- Yacht editing has the eight requested sections: Basic advertisement details, Additional yacht details, Pricing, Descriptions, Complete specifications, Media, Languages, and Publication & feeds. Existing dossier fields, schema-driven specifications, ownership/documents, assignment controls, listing moderation and feed operations are reused. Navigation labels wrap on mobile.
- Existing yacht core records autosave valid changes after 1.2 seconds of inactivity. Saves use the returned server version, send only the fields in the active section, and stop after failures or conflicts. Unsaved values remain available. New yachts still require an explicit first save. Existing specification autosave and conditional/repeatable fields remain in place.
- Pricing, descriptions and listing-language forms PATCH only their own fields. Changing listing language does not generate translations. Supported listing locales remain NL/EN/DE, as required by the current Laravel contract.
- Yacht media accepts up to 50 selected photographs, uploads through the existing Media API, displays per-file progress and processing/errors, and attaches only scanned ready assets. Processing is checked again with the upload/check/retry button. Each attachment reads the current yacht version. Retries retain upload intent/finalization request keys, upload receipts and processing state in the open page. Existing attachments are reconciled before retries. Remaining browser file selections and pending receipts require keeping the page open; leaving prompts before discarding the queue.
- Drag-and-drop photo reordering uses the existing ordered media endpoint. Keyboard up/down controls and cover selection remain available.
- Yacht → Media → Videos lists only that yacht's published listings, with links to Generate AI Sales Video. Draft/unapproved listings remain blocked by the existing backend publication requirement. The media management route now enables authorized editing.
- Video Studio exposes saved versus unsaved scene JSON, an individual-scene storyboard selector, actual rendered video playback, and a playback subtitle preference using the artifact's VTT endpoint. Storyboards are explicitly labeled and are not represented as playable MP4 evidence. Existing revision, manual-lock, render-failure and publication-review protections remain intact.
- The three feed client checks previously blocked by missing Next.js test stubs have been repaired.

## Backend changes still required

1. **Staff passkeys and phone QR:** Implement maintained WebAuthn/FIDO2 registration, challenge verification, credential management and native cross-device authentication. The current MFA response explicitly returns `passkeys_available: false`. Real-device verification and assurance rollout must follow. The frontend cannot implement or bypass these security APIs.
2. **General customer passwordless entry:** The normal registration endpoint requires a 12-character password. Email contact verification does not itself log the customer in. Existing scoped magic-link redemption is retained, but a general email-login request/consume contract and buyer registration flow are still needed to meet the requested passwordless journey.
3. **Complete advertisement field contract:** Eight frontend sections are available, but the exact ten initial fields are not all representable by current core mutation keys. Internal advertisement name, new/used and category require approved schema/storage mappings; status must continue through its workflow. Existing broker assignment and location APIs should be reconciled with the requested broker/office fields, rather than adding duplicate records. A complete approved YachtShift inventory and source yacht 6465 are needed before exact missing/merged/N/A counts or a final comparison CSV can be certified. The feed mapping metadata currently says `expected_pdf_rows: 316`, `verified_pdf_rows: 0`, `complete: false`; it is not a completed YachtShift comparison.
4. **Video architecture and scene contract:** The current renderer calls FFmpeg directly. Remotion integration, versioned rich scenes, independent transitions, configurable subtitle/voice-over export, branded intro/outro and burned-in headlines require backend rendering/schema support. Current AI planning controls existing scene ordering/effects; language refresh restores approved facts rather than performing new translations.
5. **Configurable video variants:** Backend validation and publication require all four video languages, all three formats (including square) and narration. The frontend retains that gate. Optional square, selected-language output and silent videos require matching backend configuration, validation, job and publication changes before those controls can safely be enabled.
6. **AI/photo metadata:** Full category/room grouping in the broker media manager needs a canonical authorized classification/grouping contract. Do not infer room categories from filenames or invent photo/specification confidence. Existing intake AI and broker-review workflows must remain the source.

## Staging and operations acceptance still required

These are unverified deployment/integration requirements, not established code defects: real email delivery and inbox threading; provider-backed AI results; signing sandbox status and callbacks; Mollie sandbox status; feed destination delivery; GA4/Search Console; migrations and legacy comparison; private-media access tests; both deployments' isolation; physical-phone QR proof; and the requested MP4 recordings, Trello evidence and independent acceptance.

The local frontend configuration points to `127.0.0.1:8000`, which was unavailable during the audit. Local browser checks intercept API responses with synthetic fixtures. They validate frontend behavior and request contracts, not staging persistence, provider operation, real 50-photo scanning or a generated MP4. Do not use their screenshots or passing results as substitutes for the requested developer demonstration videos.

## Reproducing checks

Use the existing frontend dependencies. Run the test server with an isolated build directory and a deliberately unreachable API origin so an omitted fixture fails visibly. Existing `navigation.playwright.config.ts` expects port 4320; `VIDEO_STUDIO_TEST_URL=http://127.0.0.1:4320` allows Video Studio tests to reuse that server.

```text
node --max-old-space-size=3072 node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false
node --test scripts/foundation-client.test.mjs scripts/feed-client.test.mjs scripts/navigation-hierarchy.test.mjs
npx playwright test --config=navigation.playwright.config.ts --grep "requirements:"
npx playwright test --config=video-studio.playwright.config.ts
git diff --check
```

Browser evidence is stored under `test-results/navigation-requirements*` and `test-results/requirements-video*`. Earlier failed attempts remain separate from passing retests. Browser tests use desktop 1440px and mobile 390px viewports.

Verified results: full frontend TypeScript check passed; 19 client/navigation/feed checks passed; 14 requirements browser checks passed; 22 existing Video Studio browser checks passed; four added JSON/storyboard/subtitle browser checks passed. This is 40 unique passing browser checks across the two viewports. The focused editor-layout retest covers the final wrapping override separately. The passing requirements report is `test-results/navigation-requirements-verified-results.json`; the new video checks use `test-results/requirements-video-final/`.
