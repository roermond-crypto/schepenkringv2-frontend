# Frontend navigation handoff

Scope: frontend only, per the user's instruction. No Laravel files, database configuration, migrations, controllers, services or API routes were changed or executed. This inventory describes contracts already called by the frontend; it is not a fresh `artisan route:list` verification. Controller/service names and server authorization need backend-owner verification.

## Page and API inventory

All API paths below are relative to `/api/v1`. Dashboard routes are relative to `/{nl|en}/dashboard`. Source references are relative to this frontend checkout.

| Page | Existing/legacy route | Existing API calls | Frontend implementation | Capability | Navigation / status |
| --- | --- | --- | --- | --- | --- |
| Overview | dashboard root | GET `/dashboard/cases`, `/yachts`, `/operational-tasks`, `/calendar/events`, `/conversations`, `/cases` | `app/components/module-overview.tsx` | Per-resource view capabilities | Overview / reuse; pending-task card restored |
| Yacht list | `/admin/yachts` | GET `/yachts` with search, status and cursor | `app/components/yacht-workspace.tsx` | `yachts.view` | `/yachts` / reuse |
| Create yacht | `/yachts?section=new` | POST `/yachts` | `YachtCoreForm` | `yachts.create` | `/yachts/new` / adjust URL |
| Yacht detail/edit | `/yachts?section=:id[/edit]` | GET/PATCH `/yachts/:id`, GET `/yachts/:id/completeness` | `Dossier`, `YachtCoreForm` | `yachts.view`, `yachts.update` | `/yachts/:id[/edit]` / adjust URL |
| Dynamic yacht fields | Dossier specifications | GET `/yachts/:id/attributes`, dossier-form and schema migration calls | `app/components/yacht-attributes.tsx` | Existing dossier permissions | Yacht dossier / reuse schema-driven fields |
| Photos | `/yachts?section=:id/media` | Existing dossier media calls | Existing `Dossier` media tab | Existing media permissions | `/yachts/:id/media` / reuse |
| Publication feeds | `/yachts?section=:id/feeds` | No connected publication API in this frontend | `app/components/module-pages.tsx` | `yachts.view` | `/yachts/:id/feeds` / integration dependency; no fake saves |
| Harbors | `/admin/harbors` | Existing locations/harbor calls | `HarbourWorkspace` | Existing location permissions | `/yachts/harbors` / reuse |
| Offers | `/admin/biddings` | GET `/cases`, `/cases/:case`, `/cases/:case/offers` | `app/components/sales-pages.tsx` | `cases.view`, `offers.view` | `/sales/bids` / reuse |
| Create offer | `/sales?section=bids/new&case=:case` | POST `/cases/:case/offers` | `OfferForm` | `offers.submit` | `/sales/bids/new?case=:case` / adjust URL |
| Offer detail/edit | `/sales?section=bids/:id[/edit]&case=:case` | Case offers and POST `/offers/:id/respond`; revision history | `SalesBids`, `OfferForm` | Existing offer action capabilities | `/sales/bids/:id[/edit]?case=:case` / separate pages |
| Sales dossiers | Existing deal workspace | GET `/cases`, existing case workflow calls | `DealWorkspace`, `DossierPage` | `cases.view` | `/sales/dossiers[/:id]` / reuse; contracts and finance contextual |
| Calendar | `/admin/schedule` | GET `/calendar/events` | `app/components/admin-schedule.tsx` | `appointments.view` | `/planning` / reuse |
| Tasks | `/admin/tasks` | GET `/operational-tasks`, GET `/locations` | `app/components/task-pages.tsx` | `operational_tasks.view` | `/planning/tasks` / reuse |
| Task create/detail/edit | `/planning?section=tasks/:id` | POST `/operational-tasks`, PATCH `/operational-tasks/:id`; detail selected from scoped task list | `TaskPages`, `TaskForm` | `operational_tasks.manage` for writes | `/planning/tasks/new`, `/:id`, `/:id/edit` / adjust URL |
| Appointment create | Existing booking flow | GET `/appointment-types`, `/availability/slots`, POST `/appointments` | `app/components/new-appointment.tsx` | `appointments.schedule` | `/planning/appointments/new` / reuse |
| Appointment detail/edit | Existing schedule dialog | GET `/appointments/:id`; existing action subresources for changes | `app/components/appointment-dialog.tsx` in page mode | Existing appointment action capabilities | `/planning/appointments/:id[/edit]` / reuse |
| Messages | `/chat` | GET `/conversations`, `/:id`, `/:id/messages`; POST `/:id/messages`; PATCH `/:id/read-state` | `app/components/admin-inbox.tsx` | `conversations.read`, `messages.send` | `/messages` / existing unified inbox |
| Administration | `/admin`, existing admin child routes, `/admin/content`, `/admin/media`, `/office` | Existing APIs of each embedded admin page | `app/navigation.ts`, `parent-administration.tsx` | Each item's existing capability | Header gear / five grouped sections reused |
| Login / recovery / reset | `/nl/auth`, `/en/auth` | Existing `/auth/*` session, recovery and MFA calls | Existing session/auth components | Public entry; server session checks | `/login`, `/forgot-password`, `/reset-password` / reuse |
| Security | Existing authenticator | Existing `/auth/mfa/*` calls | `Authenticator` | Authenticated session | `/account/security` alias / reuse |

## Route compatibility

- Yacht, offer, task and appointment list/create/detail/edit links use full resource paths. Resource subtabs are normal links to those paths.
- Old resource `?section=` bookmarks migrate to the corresponding full path. Other query parameters (including sales `case` and task `location`) and fragments are retained. A resource path takes precedence over a stale `section` parameter.
- Administration retains its grouped layout and `?section=` links. Existing administration child paths still resolve through the shared layout.
- `next.config.ts` redirects legacy yacht, bidding, task, schedule, harbor and chat bookmarks. Nested bidding/task/schedule record links now retain the record suffix. Next.js preserves unrelated query parameters.
- Main navigation remains exactly Overview, Yachts, Sales, Planning, Messages. Administrative links use capability-filtered groups and the header gear.

## API and deployment limits

There is no new dashboard aggregate API or parallel bids/tasks/messages/auth backend. Overview composes existing requests, requests yachts with `status=active`, includes pending tasks, and explicitly labels capped lists rather than claiming global totals. All five statistic cards share a desktop row and wrap on mobile. Offer writes remain case-bound and use the existing response action API, preserving backend relationships and transitions.

The brand remains selected at build time using `PLATFORM_BRAND`; requests use same-origin `/api/v1` and the configured `NAUTICSECURE_API_ORIGIN`. Database/user isolation is an infrastructure/backend responsibility and was not changed or tested against live deployments in this frontend-only work.

No staging host, deployment authorization/configuration, design-reference HTML, or live test credentials were supplied for this session. Hosted staging evidence and a recording with real staging API writes remain outstanding. Frontend tests intercept API calls; their refresh/save checks validate frontend behavior, not database persistence, MFA enforcement or Laravel authorization.

## Reproduce frontend checks

```powershell
npm run typecheck -- --incremental false
# Separate terminal; use a distinct dist directory when another dev server exists.
$env:NAUTICSECURE_NEXT_DIST='.next-navigation-brief'
npm run dev -- --hostname 127.0.0.1 --port 4323
# Test terminal
$env:NAVIGATION_TEST_URL='http://127.0.0.1:4323'
$env:NAVIGATION_TEST_REPORT='brief'
npx playwright test --config navigation.playwright.config.ts
```

The suite covers desktop/mobile navigation, URL aliases and history, full-page yacht/offer/task flows, search and filters, cursor pagination, server-error presentation, unsaved changes, capability-dependent tools, auth forms, shared layouts and selected branding. JSON results are written to `test-results/navigation-brief-results.json`.

## Observed verification — 2026-11-25

| Check | Observed result | Evidence |
| --- | --- | --- |
| Functional navigation, desktop/mobile | 91 passed; one mobile browser setup timeout before the test body | `test-results/navigation-brief-results.json` |
| Targeted follow-up: timeout retry, legacy migrations, history, unsaved changes, MFA, English routes, stale-query/fragment preservation, active-yacht request and responsive five-card layout | 20 passed; includes the previously timed-out case and eight additional checks | `test-results/navigation-brief-followup-results.json` |
| Schepenkring frontend smoke checks, desktop/mobile | 14 passed, including brand assertion, navigation, yacht create/save/refresh, offer pages, planning, inbox, administration permissions and MFA responses | `test-results/navigation-brief-schepenkring-results.json` |
| TypeScript | Passed with `tsc --noEmit --incremental false` | Local command exit 0 |
| Whitespace / conflict markers in diff | Passed `git diff --check` | Local command exit 0 |

Across the main run and follow-up, all 100 distinct NauticSecure functional checks passed at least once. The original setup timeout is retained in its report; this is not a claim that the original 92-case run was entirely green. Both reports are needed to review the result. The full reference/screenshot suite was not completed; the functional runs excluded `template appearance`, `template dark`, `demo email` and `reference detail` checks. Desktop Overview screenshot was visually inspected; desktop and mobile final-statistics screenshots are in the follow-up test output.

The first broader attempts encountered local Node memory failures. The completed runs used one Playwright worker and temporary server environment limits `RAYON_NUM_THREADS=2`, `UV_THREADPOOL_SIZE=2`, `NODE_OPTIONS=--max-old-space-size=768`. Temporary dev servers were stopped and the temporary TypeScript configuration was removed. No dependency, persistent environment or backend configuration changes were made.

All browser results above use intercepted API responses. They establish frontend request/response behavior, not Laravel authorization, actual MFA verification, database persistence, cross-deployment data isolation or staging readiness. The production application continues to use the existing API client; no test fixture data was added to production components.

## Local redesign continuation — 2026-11-26

The user explicitly requested local frontend work and no backend updates. This continuation changes only the Next.js checkout. No Laravel source, database, migration, seed, credentials or backend deployment configuration was changed. The attached input contains the written brief only; the named HTML ZIP was absent. The existing hosted reference was located through read-only Sites metadata, but its rendered pages could not be retrieved because browser transport failed. Existing shared nautical light-theme components were retained and extended; pixel-exact reference matching is not claimed.

### Complete legacy navigation mapping

Destinations below are relative to `/{nl|en}/dashboard`, except the explicitly named API documentation page. Administration list links also retain their existing `admin?section=...` aliases through `ParentSection`; resource record URLs remain full paths.

| Original function | Canonical destination / location |
| --- | --- |
| Overzicht | Dashboard root |
| Taken toewijzen | Planning → `/planning/tasks` |
| Afspraken | Planning → `/planning`; records under `/planning/appointments/:id` |
| Gebruikers | Beheercentrum → Mensen & toegang → `/admin/users` |
| Biedingen | Verkoop → `/sales/bids?case=:case` |
| Jachthavens | Jachten → `/yachts/harbors` |
| Zoekwoorden | Beheercentrum → Inhoud & marketing → `/admin/keywords` |
| Jachten | `/yachts` |
| Berichten | `/messages`, the existing unified inbox |
| Accountinstellingen | Profile → `/account` |
| Formulieren | Beheercentrum → Processen & documenten → `/admin/forms` |
| Contract Studio | Beheercentrum → Processen & documenten → `/admin/contracts` |
| Financiën | Beheercentrum → Financiën & integraties → `/admin/finance` |
| Workflows | Beheercentrum → Processen & documenten → `/admin/workflows` |
| E-mailtemplates | Beheercentrum → Processen & documenten → `/admin/email-templates` |
| Workflowbeoordelingen | Beheercentrum → Processen & documenten → `/admin/workflows/reviews` |
| KYC-beoordelingen | Beheercentrum → Mensen & toegang → `/admin/forms/reviews` |
| Rollen en rechten | Beheercentrum → Mensen & toegang → `/admin/roles-permissions` |
| AI-kantoor | Beheercentrum → AI & platform → `/office` |
| Beheer en kwaliteit | Beheercentrum → AI & platform → `/admin/ops`; existing quality subroute retained |
| Modelrouter | Beheercentrum → AI & platform → `/admin/ai` |
| Inhoud | Beheercentrum → Inhoud & marketing → `/admin/content` |
| Media Studio | Beheercentrum → Inhoud & marketing → `/admin/media` |
| Marketingpagina’s | Existing CMS page catalog at `/admin/content`; no second implementation |
| Sociale media | Beheercentrum → Inhoud & marketing → `/admin/social` |
| Vertalingen | `/admin/translations`, linking to the existing multilingual CMS |
| Juridische pagina’s | Beheercentrum → Inhoud & marketing → `/admin/legal-pages` |
| Integraties | Beheercentrum → Financiën & integraties → `/admin/ops/integrations` |
| Systeemoverzicht | Beheercentrum → AI & platform → `/admin/system`, reusing the operations health view |
| Foutenoverzicht | Beheercentrum → AI & platform → `/admin/ops/incidents` |
| Activiteitenlogboek | Beheercentrum → AI & platform → `/admin/audit` |
| Additional AI Video Studio | `/video-studio`, accessible from administration; removed as a sixth primary tab |
| API documentation | Existing `/super-admin/api-docs`, under the profile menu when permitted |
| Authenticator | Profile → `/account/security`; no bidding-page authenticator form |

`app/navigation.ts` is the shared registry for the five primary tabs, capability-filtered administration groups, destinations and translated descriptions. `PortalNavigation` now uses those same five primary tabs instead of rendering arbitrary administration entries in the main header. Header links retain selected-role and scope parameters. Search uses only accessible registry entries. Language selection remains available on mobile.

### Resource-page implementation

`app/components/resource-page.tsx` centralizes list/create/detail/edit links, preserves context queries, and supports refresh and browser history. Existing API clients and domain editors are reused. Forms, workflows, email templates, CMS content, media and roles now open `/admin/<resource>/new`, `/admin/<resource>/:id`, and `/admin/<resource>/:id/edit` where their existing APIs permit those operations. User detail, contract creation/detail/actions, invoice preparation/detail, and KYC review/detail/decision pages also have record URLs. Immutable financial/legal records retain their existing action APIs rather than gaining unsupported overwrite/delete operations. CMS links retain the selected content language.

Calendar record clicks and legacy `?appointment=` links now open the existing appointment detail page. Contextual public-site CMS editing reuses `CmsEditor` as a full-page content view, with a `cms_edit` focus query and Back/Forward support; draft previews remain private to the editor. The unused screenshot-only CRUD helper import was removed after confirming it had no mounted dashboard consumer. Explicit public demonstration routes were not deleted.

`DataTable` and `Pagination` are shared components used by Biddings. The existing API returns the complete authorized offer book for a selected case; the frontend filters, sorts and pages that returned collection in groups of 20. Newest sorting uses backend creation timestamps (ULID order as fallback). All offer writes still use `/cases/:case/offers` or `/offers/:id/respond`; revisions, relationships and optimistic version checks remain intact. A success notice appears after a successful API response. No parallel bidding store was introduced.

### Verification and remaining acceptance

`redesign.spec.ts` adds administration and role-menu regressions, create/save/reload request checks, deep links, context migration, unsaved changes, API 403/404/422/500 handling, destructive confirmation, mobile controls and KYC decision-page tests. These are explicitly intercepted frontend API-contract tests. `navigation.spec.ts` remains the broader existing navigation/auth/yacht/offer/task suite. Service workers are blocked in the browser fixtures so interception remains deterministic. `tsconfig.navigation.json` checks the application and these tests without scanning unrelated accumulated QA build directories.

Reproduce with the local app running and `NAVIGATION_TEST_URL` set to its origin:

```powershell
npx tsc --noEmit --incremental false --project tsconfig.navigation.json
npx playwright test --config redesign.playwright.config.ts
npx playwright test --config navigation.playwright.config.ts --timeout 120000 --grep-invert 'template appearance|template dark|demo email|reference detail'
```

Additional dedicated routes now cover legal templates and immutable version revisions (`contracts/templates/:id/versions/:version/edit`), harbor resource capacity and berth state (`yachts/harbors/:location/{resources|spaces}/:id/edit`), payment/refund management (`finance/{payments|refunds}/:id/edit`), permission matrices, user role assignments and QA scenarios. They reuse their existing API mutations, independent approval requirements and version checks. Assignment creation retains the chosen user and role in the URL. A mobile matrix regression exposed grid intrinsic-width overflow; the shared page grid now constrains wide tables to their own scroll region.

Auxiliary finance pages now include `finance/rules/new`, `finance/rules/:id`, `finance/rules/:id/edit`, `finance/reconciliation/new` and `finance/reconciliation/:id`. Existing fee-rule version approval and reconciliation retry actions remain intact. Model routing and daily budget settings now use `ai/routes/:task[/edit]` and `ai/budgets/:scope[/edit]`; the detail forms are read-only and their edit pages warn before leaving unsaved changes. Creating a daily budget still uses the existing version-zero PATCH contract.

Invoice lists now have `/admin/finance/invoices`, with `/new` and record descendants; the previous `/finance/:id` and query links still work. Invoice row navigation pushes browser history; successful preparation replaces the create route. Payment links now use the canonical invoice record route.

AI Office actions now use `/admin/office/actions/:encoded-kind-and-id[/edit]`, resolving the item from the existing authorized worklist with `status=all`; completed items that disappear from that computed API list show an explicit unavailable state. Feed connection creation/detail/edit use `/admin/ops/integrations/feeds/{new|:id|:id/edit}`. Company and collection-page context are retained in the URL because Laravel has no connection-by-ID GET endpoint. If a record moves between pages, the UI offers a return to the current company list rather than inventing a detail API. New connection creation returns to the list with an API-success notice. Existing verification, independent approval, credential, delivery, error, evidence and media controls are reused on the edit page. Read-only detail pages disable their mutations.

Yacht feed settings now have separate `/yachts/:id/feeds` and `/yachts/:id/feeds/edit` routes. The selected listing remains in the query when refreshing and opening Edit; selection is locked while editing. Mapping changes use the original listing feed-selection PUT API and have an unsaved-change warning. Administrative tab navigation also triggers that warning. Payment and permission-matrix Edit links are hidden when the required capability is absent.

This is not full global acceptance. A final inventory audit of every specialized operational/portal screen remains necessary. Hosted staging, real Laravel persistence, provider actions, actual MFA enforcement and deployment data isolation were not verified in this local frontend-only continuation. The missing reference ZIP also prevents exact template comparison. The original acceptance criteria remain open for those items.

### Local verification evidence from this continuation

The final scoped TypeScript command and whitespace checks passed. The redesign suite now contains 50 distinct scenarios. Across the retained NauticSecure reports, every scenario has a passing desktop and mobile result (100 distinct project/scenario pairs), plus 13 tablet checks. These results were gathered across the main and focused runs; no claim is made that the large combined run was fully green. The browser fixtures intercept every API call, and the QA server used an unreachable API origin to keep Laravel completely outside these checks. Production components contain no test records or mock transport.

| Report under `test-results/` | Observed result |
| --- | --- |
| `navigation-redesign-mobile-final-results.json` | 52 passed |
| `navigation-redesign-desktop-closure-results.json` | Yacht status request/filter and dark theme: 2 passed |
| `redesign-catalogs-final-results.json` | 60 passed, 2 failed, 24 not run; retained page-load/browser-setup timeouts |
| `redesign-catalogs-final-desktop-followup-results.json` | 3 passed, including the fee-rule timeout rerun and capability/unsaved-navigation guards |
| `redesign-catalogs-final-mobile-followup-results.json` | 21 passed, 1 failed, 5 not run; scoped bookmark encountered the offline workspace state |
| `redesign-catalogs-mobile-bookmark-closure-results.json` | 6 passed, covering that bookmark, KYC pages/history, CMS dirty state and logout |
| `redesign-catalogs-auxiliary-verified-results.json` | Fee rules, reconciliation, model routing and budgets: 12 passed across desktop/mobile/tablet |
| `redesign-catalogs-operational-results.json` | AI Office and feed connections: 9 passed across desktop/mobile/tablet |
| `redesign-catalogs-yacht-feed-routing-results.json` | Feed edit route, unsaved warning and existing PUT contract: 3 passed |
| `redesign-catalogs-listing-context-results.json` | Listing refresh/Edit context: 3 passed |
| `redesign-catalogs-schepenkring-results.json` | 5 desktop checks passed; account-control startup timed out and 12 cases did not run |
| `redesign-catalogs-schepenkring-logout-results.json` | Isolated desktop logout/login rerun: 1 passed |
| `redesign-catalogs-schepenkring-responsive-results.json` | 12 mobile/tablet smoke checks passed |

The earlier failing matrix mobile click was a layout defect and was fixed by constraining the shared grid. Later startup/offline failures are retained with their screenshots/context; their fresh-process reruns passed. API success assertions check requests and responses only, not database writes. Screenshots in the report directories include administration, the mobile/desktop login and the permission matrix. The exact report set and these limitations must accompany any handoff.

Schepenkring smoke coverage totals six distinct scenarios per viewport (desktop, mobile, tablet): five primary tabs and branding, permission-matrix detail/edit, feed creation, listing context, form creation and logout/login. This is frontend branding/behavior evidence with intercepted APIs, not proof of tenant or deployment data separation. The QA server was stopped after testing and the normal NauticSecure local preview restored; no environment file was changed.
