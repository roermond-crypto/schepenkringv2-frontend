# Dual-feed frontend integration

Scope: frontend only, against the existing Laravel API. No backend files, database records, partner accounts or remote listings were changed during implementation. The supplied PDF and pasted card were treated as reference requirements, subject to the user's instruction to leave the backend unchanged.

## Available screens

- Yacht dossier → Publication & feeds, also available at `/en/dashboard/yachts/{yachtId}/feeds` (Dutch: `/nl/...`). Select a listing and independently save destination category, sale class and enabled state. Category and sale class use explicit verified codes because the existing API does not return an allowed-values registry. A new mapping can be saved with the selection disabled.
- Listing preview validates either requested format through `POST /listings/{listing}/feed-previews`. OpenMarine's `SPEC_REQUIRED` response remains a blocking error; the browser never fabricates XML.
- Feed Management at `/en/dashboard/admin?section=ops/integrations/feeds` scopes connection reads/creation by organization. Account profiles now include verification SLA and sold behavior. Profile approval remains independent.
- Per-destination preparation uses a fresh request key and connection version. It prepares the complete destination inventory, as required by the existing endpoint; it cannot retry only one yacht within that inventory. Other destination build endpoints are not called.
- Error panels support status filtering, listing filtering, manual failure creation, source/XPath/build details and versioned review. Generated errors cannot be dismissed; resolution requires a newer verification build. Review retains the original failure. The API has no error-delete endpoint.
- Build inspection shows nested schema validation, blockers, item count, hash, XML, download and server-redacted XML comparisons.
- Delivery controls cover scoped token rotation, explicit snapshot promotion, inventory-drop approval requests, independent approval and connection disable. Tokens stay in component memory and are not saved in browser storage. Rotation requires reloading and rebuilding at the new connection version. Backend gates remain authoritative.
- Partner evidence can be reported and independently confirmed against an inspected proof digest. The reporter cannot see a self-confirmation form. Only confirmed evidence for an active snapshot is used for the table's partner status. Evidence from earlier builds remains visible in history. Evidence is paginated; the summary checks the latest 100 records and does not infer a status when evidence is absent there.
- Feed media administration covers rights approval, grant ID/version, actual backend MD5/SHA-256, URL probing and rights revocation. The API has no grant-list endpoint, so this administrative screen requires listing/asset/grant identifiers and displays the returned grant. Reload the connection after media changes before rebuilding.

## Existing backend dependencies

The existing backend deliberately blocks production export while the verified 316-row mapping is incomplete, and blocks OpenMarine until an authoritative schema is implemented. Frontend changes cannot remove these blockers.

The exact ten-field broker wizard cannot be persisted as specified using the current core yacht/listing endpoints: they do not expose the complete canonical Step 1 contract. The existing dynamic dossier editor, autosave, repeatable groups and unknown semantics remain in use. No browser-only fields were added that would be silently lost on reload. A complete versioned mapping-management endpoint is also absent.

Legacy connection selections, Dingo source snapshots, full price-history migration and migration reconciliation need authorized source data and backend/import work. No source selections or migration outcomes were invented.

Two independent XML receiver applications, real feed transport, official schema validation, Boat24/HISWA receipts and broker UAT are separate acceptance gates. The UI tests below are controlled API integration tests and supply no evidence for those gates. No claim of real marketplace publication is made.

## Verification

Run from the frontend directory:

```text
npm run typecheck
node --test scripts/feed-client.test.mjs
npx playwright test --config=feeds.playwright.config.ts
```

The browser suite exercises blocked schema handling, destination-scoped preparation, absence of automatic promotion and versioned error resolution at desktop and mobile sizes. It uses intercepted API responses and does not modify the backend. Next.js uses a separate `.next-feed-ui` directory and `tsconfig.feeds.json` for this suite.

Verified in this checkout: nine client tests passed; four browser tests passed across desktop/mobile; the frontend type check passed. The final XML-download guard was additionally checked by a client regression test. The mobile validation screenshot was visually inspected. These results do not establish G2 receiver transport or G4 partner publication.
