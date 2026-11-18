# NauticSecure

A Dutch website template for NauticSecure, built with the Next.js App Router and TypeScript. It includes the homepage, buying and selling guides, yachts, marinas, contact, and FAQ.

## Run locally

Use Node.js 20.9 or later.

```sh
npm ci
npm run dev
```

Open [the Dutch homepage](http://localhost:3000/nl). The same homepage is available at the root route. Run `npm run build` for a production build and `npm start` to serve it.

## Customize

- Edit homepage content in `app/home-page.tsx` and buying, selling, yacht, and marina content in `app/interior-content.ts`.
- The template links to the live NauticSecure website for current listings, the marina directory, account creation, and contact form submissions.
- Edit colors, typography, and layouts in `app/globals.css`.
- Replace the WebP files in `public/images/` to update the photography.

## NS2 frontend audit

The homepage and buying and selling pages use public assets from the current NauticSecure site. The yacht and marina discovery templates still use illustrative photography. See [the frontend audit](NS2-FRONTEND-AUDIT.md) for the route inventory, parity status, and integration dependencies.

## Installable app and local QA

Build once per deployment with `PLATFORM_BRAND=nauticsecure` (default) or `PLATFORM_BRAND=schepenkring`. Set `NAUTICSECURE_API_ORIGIN` to that deployment's backend before building, and serve each brand from its own HTTPS origin. The manifest starts at `/nl`. The service worker activates updates after older tabs close and only supplies a generic offline page for the public landing pages. It stores no requests or responses. The existing CMS, branding and backend deployment settings still control the rest of the site.

For a loopback PWA smoke run (PowerShell):

```powershell
$env:PLATFORM_BRAND = 'nauticsecure'
$env:NAUTICSECURE_API_ORIGIN = 'http://127.0.0.1:4315'
npm ci
npm run build
npm run test:pwa -- --project=chrome --project=edge --project=mobile-390 --project=mobile-360
```

Repeat the build and tests with `PLATFORM_BRAND=schepenkring`. The browser tests use an isolated profile and mock account data; no provider calls are required. Install any missing Playwright engines with `npx playwright install chromium firefox webkit`. Then run the matching projects, or run `npm run test:pwa` for all projects if Chrome and Edge are also installed. JUnit reports are in `test-results/`. Emulation does not verify home screen installation on physical iOS and Android.

## Existing dashboard and supplemental controls

The existing dashboard layout, sidebar, overview graphs and API workflows remain active. The later modern redesign has been removed.

Missing screenshot controls are added through `app/components/screenshot-actions.tsx`, using the existing workspace styles and native dialogs. They cover personnel provisioning and access, local vessel tools, harbor filtering and outreach queues, a QR magazine export, keyword management and budgets, appointment records, conversation assignment and internal notes, and editable profile preferences.

These supplemental tools use hardcoded records from `app/dashboard-local.ts`, persisted under `nauticsecure.workspace.v2` in browser storage. They do not mutate live API records or send invitations, messages, postal orders or synchronization requests. Existing API-backed forms and the authenticator retain their original behavior. The QR magazine is a self-contained HTML download with embedded contact QR codes, ready to print to PDF.

To connect the supplemental controls later, replace the centralized local operations in `useScreenshotData`. Account preferences are scoped to the signed-in account ID. Clearing the storage key restores the starter records.

Run a development server on port 3013, then `npx playwright test --config reference.playwright.config.ts` for desktop/mobile layout, graph-period switching and supplemental-control checks. `npx tsc --project tsconfig.screenshot-check.json --noEmit` checks application sources without unrelated stale generated route validators.
