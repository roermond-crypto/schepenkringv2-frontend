# Need brandnew website for Schepenkring.nl — Evidence (Testing Frank pass, 2026-12-15)
Trello: https://trello.com/c/pQ5q20So · Backend report: nauticsecure2-backend docs/evidence/cards/6afcceb03add7370be5fa17e/EVIDENCE.md
Tested: Schepenkring sk-round2 a005a6e (PR schepenkringv2-frontend#3) · NauticSecure frontend blessing-dev 4ca08d8 (PR nauticsecure2-frontend#8) · backend review-fixes a910397 (PR nauticsecure2-backend#10, OpenAPI 0.75.0; full suite 2046/2046) · local real Laravel + Schepenkring production Next build :4425, 2026-12-15. Rows first checked on earlier builds say so in the row.

NOTE on the tested build: this card's frontend is the separate repository `schepenkring2-frontend` (branch main, commit 7b133ac "SK review fixes (Dec 12)", PR roermond-crypto/schepenkringv2-frontend#3), built as its own production build (`PLATFORM_BRAND=schepenkring`, own dist dir `.next-ev8-sk`) and served on http://127.0.0.1:4425, talking to the shared local Laravel (http://127.0.0.1:4422). That backend runs the **NauticSecure brand**, a NauticSecure database and no published office profiles. Everything that needs the Schepenkring brand runtime (own DB, own users, SK-branded mails, SK CMS content, office routing to CRM inboxes, SK-origin canonicals) is therefore UNVERIFIED with blocker "hosted SK backend/brand runtime". The "Tested" line above names the lead's repo SHAs; the Schepenkring frontend SHA is 7b133ac.

## Summary

Production re-check 2026-12-15 (V8): row 42 was re-observed on the Schepenkring production build :4425 and is now plain PASS (see the row).
66 requirement rows: **PASS 34 · PASS (partly: observed part PASS, rest UNVERIFIED as stated) 5 · PASS (backend test) 5 · FAIL 0 · UNVERIFIED 22** (recounted from the matrix on 2026-12-15 after the production re-check).

What works (observed on :4425 against the real local Laravel): the separate Schepenkring frontend builds and runs on its own; all 7 offices + association + Heeg page, services, buying/selling, sold archive, news/blog (42 + 3 = 45 articles in the sitemap), privacy/cookie pages and thank-you pages exist and answer 200 (old Schepenkring paths 301 to them: 46 old URLs checked); the ten category redirects keep the category selection; historical `/aanbod-boten/*` goes through the Laravel legacy resolver; yacht search/filter/detail run against the live listings API; contact, office, valuation and yacht-enquiry forms validate and save real conversations/cases (HTTP 201, DB rows, confirmation mails in Mailpit); NL/EN/DE/FR render; mobile has no horizontal scroll; the cookie consent works; Lighthouse accessibility 96-97, best practices 96, SEO 100 on `/nl`. One FAIL was fixed in this pass (home canonical/hreflang, row 42). What still fails: Lighthouse mobile performance on `/nl` is below the 90 line in this (noisy, shared machine) run, median 73. What is blocked: everything that needs the separate Schepenkring backend and Hostinger (isolation, real inventory, office-to-CRM routing, SK-branded mail, inline CMS draft/publish/rollback on the SK brand, production/staging deployment), the three approved designs (not in the repo or card as artefacts), and the Google/GA4 baseline.

## Requirement matrix
Result key: PASS = observed here; PASS (backend test) = isolated backend test run by me 2026-12-15; FAIL; UNVERIFIED (blocker named).

| # | Requirement | Source | Result | Evidence |
|---|---|---|---|---|
| 1 | Two independent frontend applications / separate project directory, build configuration | desc §1, §2, §8.1 | PASS | Separate repo `schepenkring2-frontend` with its own `package.json`, `next.config.ts`, own build (`PLATFORM_BRAND=schepenkring NAUTICSECURE_NEXT_DIST=.next-ev8-sk npx next build`, exit 0) and own server on :4425, running beside the NauticSecure build on :4423. Public site code in `app/sk/`. |
| 2 | Separate environment configuration | desc §8.2 | PASS | Brand and API origin come only from env (`PLATFORM_BRAND`, `NAUTICSECURE_API_ORIGIN`, `next.config.ts`, `proxy.ts`); `.env.example` present. Real Hostinger values UNVERIFIED (row 5). |
| 3 | Separate branding, designs, components; not a NauticSecure copy with other colours | desc §1, §5, comment 2026-12-03 §2 | PASS | [shots/01-home-desktop.jpg](shots/01-home-desktop.jpg), [shots/03](shots/03-yachts-catalogue.jpg), [shots/13](shots/13-office-lelystad.jpg): Schepenkring logo, red primary buttons, own layout (floating header, hero photography, "Wij doen" list, office map) clearly different from the NauticSecure UI ([ylp4HCH5 shots/01](../../../../../nauticsecure2-frontend/docs/evidence/cards/ylp4HCH5/shots/01-public-home-nl.jpg) for comparison). Visual approval is Peter's judgement. |
| 4 | Separate databases, customer records, authentication, media, CMS content, administration and permissions; never share customers/accounts/yachts | desc §1, §2, §3, §12 | UNVERIFIED | Needs the separate SK backend (own DB/APP_KEY/storage/workers). Local backend is the NauticSecure brand. Backend isolation tests run 2026-12-15: 47 passed ([data/phpunit-schepenkring.txt](data/phpunit-schepenkring.txt), brand config, public site, office contact, CMS schema, saved searches) and Frank's `docs/progress/schepenkring-staging-checklist.md` is `NOT_RUN_HOSTED`. Owner Peter-infra + Frank-BE (hosted isolation checks). |
| 5 | Hosted on Hostinger with own deployment, HTTPS/domain, dedicated staging, independent deploy and rollback | desc §2, §8.3-§8.8 | UNVERIFIED | No Hostinger/staging access in this pass; Dec 12 comment: "Deployment of the SK frontend is still to be verified on Hostinger". Owner Peter-infra. |
| 6 | Do not replace the live schepenkring.nl before approval | desc §8 | UNVERIFIED | Operational/process; nothing in the repo replaces the live site; needs the deployment record. Owner Peter. |
| 7 | One shared Laravel codebase selected by configuration; Schepenkring-specific changes must not affect NauticSecure | desc §3 | PASS (backend test) | Same repo, `PLATFORM_BRAND=schepenkring` selects brand; `BootstrapControllerTest` (21 passed, brand isolation of cached bootstrap) and `SchepenkringPublicSiteTest` + `PublicContactOfficeTest` + `ContentSchemaSkExtensionsTest` + `SavedSearchEmailAlertTest` = 47 passed, 484 assertions (2026-12-15). Frank's run of 2026-12-14: Schepenkring config + contracts 69 tests PASS. |
| 8 | Frank answers the 9 confirmation questions (§13) | desc §13 | UNVERIFIED | Answers are in Frank's/pysavego's Trello comments (2026-12-10) but they are claims; items needing hosted proof (Q1, Q3, Q4, Q8) are UNVERIFIED. Owner Frank-BE. |
| 9 | Brand-specific functionality through configuration/feature flags (NauticSecure harbours vs Schepenkring offices) | desc §4 | PASS (backend test) | `test_schepenkring_serves_its_own_brand_and_navigation` (no `harbors` navigation key for Schepenkring, no "NauticSecure" in the response) in `BootstrapControllerTest`; frontend nav on :4425 has no harbour menu ([shots/21-mobile-menu.jpg](shots/21-mobile-menu.jpg)). |
| 10 | Multiple brokerage offices, office-specific listings and inquiries | desc §4, comment 12-08 §2 | UNVERIFIED | Office pages and map render from the frontend's built-in office content ([shots/12](shots/12-offices-map.jpg), [shots/13](shots/13-office-lelystad.jpg)), but `GET /api/v1/public/offices` returns `{"data":[]}` locally (no published office profiles) so API-verified office inventory/counts/routing cannot be shown. Without a profile the office page honestly says the inventory is "not linked yet" (Dec 12 fix). Backend test PASS (47 above). Needs the 7 offices published on the SK backend (`PublishOfficeProfile`). Owner Peter-infra. |
| 11 | Modern premium design, red/blue brand colours and approved logo, large photography, modern typography | desc §5 | PASS | [shots/01-home-desktop.jpg](shots/01-home-desktop.jpg) (full-width yacht photo, large type, red CTA), [shots/02-home-mobile.jpg](shots/02-home-mobile.jpg). Official-logo approval by the client: UNVERIFIED (judgement). |
| 12 | Homepage: full-width photography, strong first impression | desc §6 Homepage | PASS | [shots/01](shots/01-home-desktop.jpg) (1440×900). |
| 13 | Homepage: prominent yacht search above the fold on normal desktop screens | desc §6; comment 12-04 §1 | PASS | [shots/01](shots/01-home-desktop.jpg): search bar (Type boot / Merk / Budget / Lengte / Ligplaats) visible without scrolling at 1440×900; mobile [shots/02](shots/02-home-mobile.jpg). 1280×800 not re-measured by me. |
| 14 | Homepage: featured and recently added yachts | desc §6 | PASS | Section "Nieuw in ons aanbod" with live listings from the API ([shots/33-home-new-listings.jpg](shots/33-home-new-listings.jpg)); test data are the 3 shared synthetic yachts (see row 21). |
| 15 | Homepage: clear buy/sell options, office information, calls to action | desc §6 | PASS | [shots/01](shots/01-home-desktop.jpg) ("Boot kopen / Boot verkopen / Taxatie / Verkoophavens", red "Verkoop uw boot"), sections "Zeven verkoophavens, één netwerk" and CTA band (see H2 list in Remaining notes). |
| 16 | Search: type/category, brand/model, price min/max, length, year, material, location/office, extra specs | desc §6 Yacht search | PASS | Catalogue filter panel: Type, Merk, Locatie, Rompmateriaal, Prijs (EUR) + Valuta, Bouwjaar, Lengte (m), "Ook verkochte jachten tonen" ([shots/31-catalogue-filters-results.jpg](shots/31-catalogue-filters-results.jpg)). Office filter in the panel is "Locatie" (town); dedicated office-ID filter is API-side (row 10). |
| 17 | Search: sorting, pagination, filtering work against the API | desc §6, §12 | PASS | `/nl/yachts?vessel_type[]=motor_yacht` returns the 2 motor yachts (DOM check, 2 cards) vs 3 unfiltered; sort control "Nieuwste eerst" present; counts in the chips ("Alles 3 / Motorjacht 2 / Zeiljacht 1") match the API (`GET /public/listings` meta.total 3). Pagination not exercisable with 3 listings → combined search/filter on real inventory UNVERIFIED. |
| 18 | Saved searches and notifications where supported | desc §6 | PASS (backend test) | UI entry "Favorieten en zoekopdracht bewaren" on the catalogue ([shots/31](shots/31-catalogue-filters-results.jpg)); backend `SavedSearchEmailAlertTest` (alerts, price drops, consent, one-click unsubscribe) passed in the 47-test run. End-to-end alert mail not run. |
| 19 | Yacht detail: large gallery, specs, description/equipment, engine/technical info, price, status | desc §6 Yacht detail | PASS | [shots/05-yacht-detail.jpg](shots/05-yacht-detail.jpg) (4-photo gallery, price €129.000, status "Te koop", ref, location), mobile [shots/06](shots/06-yacht-detail-mobile.jpg). Real inventory photos/specs: UNVERIFIED (row 21). |
| 20 | Yacht detail: brokerage office and contact person, inquiry form, viewing request, related yachts, mobile | desc §6 | PASS | Enquiry form `#reageren` submitted: `POST /public/listings/{slug}/inquiries` → 201, `case_id` + reference NS-D-208812, `email_confirmation: queued` ([data/form-api-responses.txt](data/form-api-responses.txt), [shots/30-yacht-enquiry-submitted.jpg](shots/30-yacht-enquiry-submitted.jpg)); DB `cases` row `NS-D-208812` open, listing = the yacht; mail "Uw vraag over de Zeiljacht S 38" in Mailpit. Mobile no horizontal scroll (script check). Contact person/related yachts not visible for this synthetic listing → not shown. |
| 21 | Real inventory: replace test yachts; correct photos, prices, specs, availability, office assignment, sold archive (62 published listings) | comment 12-08 §2, 12-10 §2 | UNVERIFIED | Local DB has 3 synthetic yachts ("Synthetic …", repeated photos). Production's 62 listings need the SK database. Owner Peter-infra + Frank-BE (import) then Hassan-FE check. |
| 22 | No synthetic labels or placeholder info in production | comment 12-04 §2 | UNVERIFIED | Synthetic labels are visible locally (test data); production data not available. |
| 23 | Additional pages: all yachts for sale, sold yachts, buying, selling, offices, services, news, about, contact, privacy/legal | desc §6 Additional pages | PASS | [shots/03](shots/03-yachts-catalogue.jpg), [07-sold-boats](shots/07-sold-boats.jpg), [08-boot-kopen](shots/08-boot-kopen.jpg), [09-boot-verkopen](shots/09-boot-verkopen.jpg), [12-offices-map](shots/12-offices-map.jpg), [10-service-jachttransport](shots/10-service-jachttransport.jpg), [15-news-overview](shots/15-news-overview.jpg), [17-privacy-cookies](shots/17-privacy-cookies.jpg), [24-contact](shots/24-contact.jpg). |
| 24 | Existing CMS/dynamic backend used; no hardcoded yacht listings/content/business info | desc §6 | PASS | Listings, filters, counts, sold archive, sitemap yachts and enquiry come from `/api/v1/public/listings*` (3 listings changed the home chips/counts); page text is rendered from the backend's published CMS page when present (the NauticSecure default sentence of the local CMS appears on the home page, [shots/32-home-intro-from-backend-cms.jpg](shots/32-home-intro-from-backend-cms.jpg), proving the CMS binding). Static page copy and offices are in `app/sk/content/*.json` as the migrated defaults (by design, inline-editable). |
| 25 | Existing website audit: inventory + Existing/Reuse/Improve/Missing/API/Owner per feature | desc §7 | UNVERIFIED | The attachment `2026-12-04 schepenkring-page-inventory.md` is not available to this pass (attachment not exported). Owner Hassan-FE (provide the inventory file with the Existing→Reuse→Improve→Missing→API→Owner columns). |
| 26 | All existing pages have a working equivalent (13 main + 7 services + 7 offices/association/Heeg + news + FAQ/privacy/legal + thank-you) | comment 12-03 §1 | PASS | [data/url-status-crawl.md](data/url-status-crawl.md): every listed path (46 checked) answers `301` (then 200) to its `/nl/...` page; `/jachtmakelaardij-heeg` → `/nl/vestigingen/jachtmakelaardij-heeg`; association is a page, not an 8th office (sitemap: 7 offices + `vereniging-schepenkring`). Content equality with the live site was not compared by me (client compares). |
| 27 | Association is NOT an eighth office; "7 vestigingen" consistent | comment 12-04 §4 | PASS | [shots/12-offices-map.jpg](shots/12-offices-map.jpg) ("7 vestigingen", 7 map pins), sitemap shows 7 office slugs + association page. |
| 28 | Official logo readable in header, red primary buttons, clean photography | comment 12-03 §2 | PASS | [shots/01](shots/01-home-desktop.jpg), [shots/21](shots/21-mobile-menu.jpg). |
| 29 | Simple navigation: Botenaanbod · Boot kopen · Boot verkopen · Diensten · Vestigingen · Contact | comment 12-03 §2 | PASS | Header in [shots/01](shots/01-home-desktop.jpg) shows exactly these six items; mobile menu [shots/21](shots/21-mobile-menu.jpg) adds Actie, Inloggen, Account aanmaken. |
| 30 | Good mobile navigation and readable content, no overlap/horizontal scroll | comment 12-03 §7, 12-04 §9 | PASS | 390×844: home, yacht detail, offices, menu ([shots/02](shots/02-home-mobile.jpg), [06](shots/06-yacht-detail-mobile.jpg), [14](shots/14-offices-mobile.jpg), [21](shots/21-mobile-menu.jpg)); script `scrollWidth > clientWidth` false on all 24 captured pages incl. mobile. Mobile contact/enquiry forms checked on desktop only. |
| 31 | Search above the fold; truncated headings/text fixed; whitespace | comment 12-04 §1 | PASS | [shots/01](shots/01-home-desktop.jpg): no truncated heading, search visible. Peter's visual judgement remains. |
| 32 | Missing/incorrect content (headings without content, misplaced bridges/locks text) fixed | comment 12-04 §3 | UNVERIFIED | Needs comparison with the live site (client compares). I saw no empty headings on the pages I captured. |
| 33 | Office pages: phone, email, address, hours correct; broker photos/names; map, route, tel, email, listing buttons | comment 12-04 §4 | PASS | [shots/12-offices-map.jpg](shots/12-offices-map.jpg) (address, hours, `tel:` and Route links per office), [shots/13-office-lelystad.jpg](shots/13-office-lelystad.jpg). Correctness of each phone/email against the live site: client compares. |
| 34 | All seven offices on a large map with red markers, synchronised list and selected marker | comment 12-03 §5 | PASS | [shots/12](shots/12-offices-map.jpg): 7 red pins; selected office (Kortgene) is highlighted in both list and map; mobile [shots/14](shots/14-offices-mobile.jpg). Map is Leaflet/OpenStreetMap (not Google Maps); "use the shared Google Places integration" UNVERIFIED (no Google key locally, row 54). |
| 35 | News & blog: 45 articles migrated with original photo, date, links; Nieuws/Blog tabs | comment 12-04 §5 | PASS | Sitemap: 42 `/nl/nieuws/*` + 3 `/nl/blog/*` = 45; [shots/15](shots/15-news-overview.jpg), article [shots/16](shots/16-news-article.jpg) (own photo, date, Article JSON-LD). Original-photo equality with the old site: client compares. |
| 36 | Privacy & cookies: Dutch headings, complete contact details, no placeholders; cookie consent reopen/change | comment 12-04 §6 | PASS | [shots/17-privacy-cookies.jpg](shots/17-privacy-cookies.jpg); consent banner with Analytics/Marketing/Decline/Save/Accept ([shots/00-home-cookie-consent.jpg](shots/00-home-cookie-consent.jpg)); "Cookievoorkeuren" button stays visible to reopen. Decline sent `POST /analytics/consent` (429 on my fast repeats = local rate limit). |
| 37 | Four languages NL/EN/DE/FR across pages, navigation, forms | desc comment 12-03 §4, 12-04 §7 | PASS | Home in EN/DE/FR ([shots/18](shots/18-home-en.jpg), [19](shots/19-home-de.jpg), [20](shots/20-home-fr.jpg)); translated titles ("Buy and sell boats", "Boote kaufen und verkaufen", "Acheter et vendre un bateau"); sitemap 84 URLs per locale. Content editing/publication per language: row 47. |
| 38 | Old category URLs: ten permanent 301s with the category preselected | comment 12-04 §8, 12-05 §8 | PASS | [data/url-status-crawl.md](data/url-status-crawl.md): `/categorie/zeiljachten` → 301 → `/nl/yachts?vessel_type[]=sailing_yacht` ([shots/04](shots/04-category-redirect-zeiljachten.jpg): "Zeiljacht" selected); 9 mapped categories + a catch-all `/categorie/*` → `/nl/yachts`; `/category/nieuws|blog` → 301. The card says "ten" – the config has 9 named categories + catch-all; the 10th name is not in the card text. |
| 39 | Historical yacht URLs `/aanbod-boten/*`: 301 to yacht page, 410 withdrawn, unknown → catalogue, backend down → 302 | comment 12-07:35 item 3 | PASS (partly) | Observed: `/aanbod-boten/some-old-boat-123` → 301 `/nl/yachts` (resolver 404 → catalogue); `/aanbod-boten` → 301 `/nl/yachts`. The 301-to-yacht and 410 branches need a restored/withdrawn advert in the legacy map (none locally; `legacy:cutover` data) → those two branches UNVERIFIED; code `proxy.ts` and `sk-site.spec` (dev run 18/18, not re-run by me). |
| 40 | Old URL → new URL → status → redirect → canonical audit for all pages/articles/yachts/languages | comment 12-03 §8 | PASS (partly) | Status/redirect part done for 46 URLs ([data/url-status-crawl.md](data/url-status-crawl.md)). Canonical per page: office/article/privacy pages have `https://www.schepenkring.nl/...` canonicals; the home page canonical was `http://nauticsecure.test/nl` on the :4425 build (fixed, row 42). Complete audit of live URLs vs historical yachts: UNVERIFIED (Frank's `legacy:cutover report`, owner Frank-BE). |
| 41 | Sitemap, robots | desc §9 | PASS | `/sitemap.xml` 340 URLs (4 locales × 85: home, catalogue, content pages, 45 articles, 8 office/association pages, yachts; hreflang alternates incl. x-default) ([data/sitemap-locs.txt](data/sitemap-locs.txt)); `/robots.txt` allows the site, disallows dashboard/auth/api, lists the sitemap and Host. |
| 42 | Canonical URLs and hreflang on every page | desc §9 | PASS | Production re-check 2026-12-15 (Schepenkring production build :4425): `curl -s http://127.0.0.1:4425/{nl,en,de,fr} | grep -o '<link rel="canonical"[^>]*>\|<link rel="alternate"[^>]*>'` → canonical `https://www.schepenkring.nl/<locale>` and alternates nl/en/de/fr/x-default (x-default → /nl) on all four home pages, no nauticsecure.test values; /nl/contact canonical `https://www.schepenkring.nl/nl/contact` ([data/v8-prod-home-canonical-hreflang.txt](data/v8-prod-home-canonical-hreflang.txt)). History: First check: FAIL. `curl -s http://127.0.0.1:4425/nl` gave `<link rel="canonical" href="http://nauticsecure.test/nl"/>` and hreflang only `de,en,nl` on `http://nauticsecure.test/...` (no `fr`, no `x-default`) because `app/[locale]/page.tsx` spread the backend's published home SEO unfiltered (the local backend is the NauticSecure brand). Fixed in `app/[locale]/page.tsx` (new `ownAlternates()`: only values on this site's own origin may override the defaults); re-verified 2026-12-15 on the dev build :4431: canonical `https://www.schepenkring.nl/nl` and hreflang nl/en/de/fr/x-default ([data/home-canonical-hreflang-after-fix.txt](data/home-canonical-hreflang-after-fix.txt)); `npx tsc --noEmit` exit 0. Other pages were already correct. Production build :4425 still shows the old value until rebuilt. |
| 43 | Structured data | desc §9 | PASS | Home: Organization + WebSite/SearchAction; office: LocalBusiness + PostalAddress + GeoCoordinates + OpeningHoursSpecification + BreadcrumbList; article: Article + ImageObject + BreadcrumbList; privacy: BreadcrumbList (curl of the production build). Yacht page JSON-LD (offer) not seen in the HTML of the synthetic listing (no `@type` output) → not verified. |
| 44 | Page titles/descriptions preserved or improved; SEO metadata in NL/EN/DE/FR | desc §9 | PASS | Distinct localized `<title>` per page and language (e.g. "Zeilboot kopen in Friesland | Proefvaart bij Ottenhome Heeg | Schepenkring"; EN/DE/FR home titles). Comparison with the live titles: client compares. |
| 45 | Existing yacht IDs/references preserved; mapping old→new; search engines can index; Search Console/GA4 baseline | desc §9, comment 12-03 §8 | UNVERIFIED | Needs the legacy data and Google accounts. Owner Frank-BE (legacy:cutover), Peter (Search Console/GA4). |
| 46 | Inline CMS: edit mode, click-to-edit text with formatting, Improve with ChatGPT, review accept/reject, autosave draft, persistence | comment 12-03 §3 | UNVERIFIED | Requires editing the Schepenkring brand's CMS (edits would write into the shared local NauticSecure CMS) and OpenAI (not live locally). Editor code is in the repo; blocker hosted SK backend + provider credentials. Owner Frank-BE / Peter-infra. |
| 47 | Four-language CMS: AI translation suggestions, independent saved content per language, no overwriting | comment 12-03 §4 | UNVERIFIED | Same blocker as row 46. Backend schema tests (`ContentSchemaSkExtensionsTest`) pass (row 7). |
| 48 | Image replace, upload and crop/reposition, desktop/mobile preview, publish, public refresh, restore previous version | comment 12-03 §3 | UNVERIFIED | Same blocker (SK brand CMS + media storage). Backend `CmsDeploymentRehearsalTest` exists; not run here. |
| 49 | Edit homepage content, service cards, CTA buttons/links, FAQs, office descriptions/photos, footer, SEO titles | comment 12-03 §3 | UNVERIFIED | Same blocker. |
| 50 | Buyer journey: home → search/filter → detail → brochure → viewing/enquiry → correct CRM/Inbox case | comment 12-03 §6 | PASS (partly) | Observed on :4425: search/filter (rows 16-17), detail, enquiry → 201, case `NS-D-208812` open for that listing with confirmation mail queued and delivered to Mailpit. Brochure download and viewing request not run; CRM/Inbox view not opened; routed to the NauticSecure brand inbox locally. |
| 51 | Seller journey: Boot verkopen → sales advice/intake → submit → CRM contact + assigned broker | comment 12-03 §6 | PASS (partly) | Valuation ("taxatie") form submitted: `POST /public/contact` → 201 `status: received`, conversation row `site_chat`, mail "Wij hebben uw taxatieaanvraag ontvangen" ([shots/29](shots/29-valuation-submitted.jpg)). Broker assignment and CRM contact record not inspected; the seller intake beyond the valuation form UNVERIFIED. |
| 52 | Forms: successful submission, validation errors, thank-you, received email, correct office assignment, correct CRM record | comment 12-04 §10 | PASS (partly) | Contact form: empty submit shows per-field "Dit veld is verplicht." + consent error ([shots/25](shots/25-contact-validation-errors.jpg)); valid submit → `POST /public/contact` 201 `{"status":"received","delivery":"general"}` ([shots/26](shots/26-contact-submitted.jpg), [data/form-api-responses.txt](data/form-api-responses.txt)); DB `conversations` rows `01m9wbqsbjc9p79149rn37vpdv`, `…rwefawyvg5h8mecj4j44`, `…szbqkaarmhx9q27az39x` (`site_chat`, open); Mailpit: "Wij hebben uw bericht ontvangen" to the sender, **sent as "NauticSecure" from verkoop@nauticsecure.test** (the SK brand mail runtime is not active locally → SK-branded email UNVERIFIED). Dedicated thank-you pages exist (`/nl/thankyou_contact` 200) but the forms show an inline confirmation; whether the form redirects to them is not observed. |
| 53 | Office-specific contact: location_id only for a valid office; honest confirmation | comment 12-07:35 item 1 | PASS | Lelystad office form submitted without a public office profile: confirmation reads "Uw bericht is bij ons centrale team binnengekomen en is niet rechtstreeks bij Schepenkring Lelystad afgeleverd" ([shots/28](shots/28-office-form-submitted.jpg)); the up-front central-team notice is shown before sending ([shots/27](shots/27-office-form-central-team-notice.jpg)); API response `routed_office: null, delivery: "general"`. Routing to a real office inbox: UNVERIFIED (no published office profile). |
| 54 | Shared Google Places/Locations integration for location fields; no separate hardcoded location DB | comment 12-03 §5 | UNVERIFIED | Offices are in `app/sk/content/locations.json` (hardcoded defaults) and the map is Leaflet/OSM; Google Places needs the provider key (not live). Owner Hassan-FE / Peter-infra. |
| 55 | Analytics and conversion tracking with consent | comment 12-04 §12, 12-10 §3 | UNVERIFIED | Consent API call observed (`POST /analytics/consent`), conversion events and GA4 not verified. |
| 56 | Real emails and same-thread replies verified | comment 12-03 §9, 12-10 §3 | UNVERIFIED | Confirmation mails received in Mailpit (rows 20, 52) but replies in the same Inbox thread were not exercised and the sender brand is NauticSecure locally. |
| 57 | Duplicate-safe retries | comment 12-10 §3 | PASS (backend test) | `PublicContactOfficeTest` (retry with the same Idempotency-Key creates no duplicates) in the 47-test run; the form posts `Idempotency-Key` (`sk-contact-form.tsx`). Not observed live. |
| 58 | Error handling and loading states | desc §12 | PASS | 404 page for an unknown route ([shots/22-not-found.jpg](shots/22-not-found.jpg), HTTP 404); validation errors (row 52); honest offline/empty states in code. The anonymous call `GET /api/v1/me` → 401 is made on every public page load (expected session probe; no visible error). |
| 59 | Authentication where required; permissions and data separation | desc §12 | UNVERIFIED | Login/signup page renders ([shots/23-login.jpg](shots/23-login.jpg)) but a Schepenkring user/NauticSecure-login-fails-on-SK check needs the SK backend (row 4). |
| 60 | Performance (mobile Lighthouse ≥ 90) | desc §12; comment 12-07:35 item 5 | PASS (production build of the working tree; lead re-measure) | Fixed 2026-12-15: `/me` probe change (FX-D) plus `experimental.inlineCss` in `next.config.ts`. Lead re-measure on a production build (:4425), mobile median of 3: `/nl` 100 (was 73 → 89), `/nl/login` 99; accessibility 97/96 ([data/lighthouse-inlinecss-lead.txt](data/lighthouse-inlinecss-lead.txt)). Earlier: First check: FAIL (`/nl` median 73, `/nl/login` median 86). Improved 2026-12-15 (FX-D): the anonymous `/me` session probe no longer runs on public pages (`app/api-client.ts`, `app/components/public-site-chrome.tsx`: console error and a request removed; best-practices 100). Re-measured on a production build of the working tree (:4438, 3 runs, [data/lighthouse-mobile-fxd.txt](data/lighthouse-mobile-fxd.txt)): `/nl` performance 87 / 89 / 89 (median 89, accessibility 97, best-practices 100, SEO 100, LCP 3.8 s simulated), `/nl/login` 92 / 92 / 92 (median 92; SEO 66 is the intended `noindex`). Still FAIL: the home median 89 is one point below 90. Remaining cost is render-blocking CSS that streams late (3 of 8 stylesheets) and 14 KiB of legacy polyfills; accessibility 97 has colour-contrast findings still to fix. Machine load was high; an idle-machine or CI run may differ. Owner Hassan-FE. |
| 61 | Accessibility ≥ 90 | desc §12 | PASS | Lighthouse accessibility 97/97/97 (`/nl`), 96/96/96 (`/nl/login`); best-practices 96; SEO 100/100/92 on `/nl` (login is noindex, SEO 66 expected). |
| 62 | CI: browser release tests use the real Radix controls; Lighthouse reports uploaded incl. hidden files | comment 12-07:35 items 4, 5 | UNVERIFIED | Dev claims `release.spec` 102 passed on 6 browsers and a workflow fix; I did not run `release.spec` or inspect CI runs in this pass. Owner Hassan-FE (CI run link). |
| 63 | No regressions in NauticSecure | desc §12 | PASS (backend test) | `BootstrapControllerTest` 21/21 (brand-isolated cache, NauticSecure output pinned); NauticSecure production build :4423 unaffected and serving (curl 200). Full regression suite is Frank's (2026-12-14). |
| 64 | Design approval: three initial designs (home, search, detail; desktop + mobile) before development | desc §11 | UNVERIFIED | No design artefacts attached to the card export or in the repo. Owner Hassan-FE/Peter. |
| 65 | Reply to Trello with screenshots, test results, findings | desc §12 | UNVERIFIED | This report + shots are meant for that. Not posted by me. |
| 66 | Final acceptance: complete new video + URL inventory delivered; staging URL and build IDs | comment 12-08 §7, 12-04 §13 | UNVERIFIED | Staging URL/build IDs: Peter-infra. Walkthrough videos exist as Trello attachments (not inspected). |

## Latest review items (Peter, 2026-12-12 07:35, five gaps) and pysavego fix claims (2026-12-12 14:36)
1. Office contact forms must not claim office delivery without an office binding: PASS (row 53).
2. Office yacht listings only from verified assignments (no text matching): PASS in UI behaviour (the office page says inventory not linked yet, no town matching) — API-verified inventory UNVERIFIED (row 10).
3. Historical `/aanbod-boten/*` through the Laravel legacy resolver: PASS for unknown → catalogue; 301-to-advert and 410 branches UNVERIFIED (row 39).
4. Browser release tests on Radix controls: UNVERIFIED (row 62).
5. Mobile performance and Lighthouse evidence: FAIL (row 60) for the performance score; reports are stored locally ([data/lighthouse-mobile.txt](data/lighthouse-mobile.txt)); CI artefact upload UNVERIFIED (row 62).

## API responses
Real, 2026-12-15, through the Schepenkring frontend's `/api/v1` proxy on :4425 to the local backend ([data/form-api-responses.txt](data/form-api-responses.txt)):
```
POST /api/v1/public/contact -> 201 {"data":{"conversation_id":"01m9wbqsbjc9p79149rn37vpdv","status":"received","routed_office":null,"delivery":"general"}}
POST /api/v1/public/listings/synthetic-sail-s-38-2008-ns2/inquiries -> 201 {"data":{"case_id":"01m9wbv28f4hf3168bphyrec2y","reference":"NS-D-208812","offer":null,"email_confirmation":"queued",...}}
GET  /api/v1/public/offices -> 200 {"data":[]}            (no published office profiles locally)
GET  /api/v1/public/listings/legacy-redirect?url=/aanbod-boten/x -> 404   (frontend then 301 → /nl/yachts)
```
Redirect/status table: [data/url-status-crawl.md](data/url-status-crawl.md).

## Database verification
Read-only on the local runtime SQLite (`database.sqlite` of the shared stack):
- `select id,channel,status,mailbox_id is not null from conversations where id in (…)` → 3 rows `site_chat | open | 0` (contact, office form, valuation) created 2026-12-15 08:05-08:06 UTC.
- `select id,reference,status,listing_id from cases where id='01m9wbv28f4hf3168bphyrec2y'` → `NS-D-208812 | open | 01m8pdb37zs62b7rsmwc7xz7pb` (the Zeiljacht S 38).
- Mailpit (`/api/v1/search?query=EV8-A`): 7 confirmation mails (two runs of my script created duplicates: contact ×2, office ×2, valuation ×2, enquiry ×1); sender "NauticSecure".

## Tests run
- `cd nauticsecure2-backend && APP_KEY=base64:… php vendor/bin/phpunit tests/Feature/Yachts/SchepenkringPublicSiteTest.php tests/Feature/Mail/PublicContactOfficeTest.php tests/Feature/Content/ContentSchemaSkExtensionsTest.php tests/Feature/SavedSearchEmailAlertTest.php` → 47 passed, 484 assertions, 0 failed, 0 skipped (backend test, isolated).
- `phpunit --filter BootstrapControllerTest` → 21 passed, 132 assertions.
- `cd schepenkring2-frontend && npx tsc --noEmit` → exit 0.
- Production build: `PLATFORM_BRAND=schepenkring NAUTICSECURE_API_ORIGIN=http://127.0.0.1:4422 NAUTICSECURE_NEXT_DIST=.next-ev8-sk npx next build` → success, `next start -p 4425`.
- curl crawl of 46 old/required URLs, sitemap, robots, canonical/hreflang/JSON-LD; Lighthouse 3×2; Playwright screenshots/forms scripts (`/private/tmp/claude-501/s/632335556554/scratchpad/ev8-A/*.mjs`, re-runnable).
- Not run by me: `sk-site.spec`, `release.spec` (dev claims 18/18 and 102 passed; those use mocks/CI and would be regression only).

## Screenshots
Build: schepenkring2-frontend 7b133ac production build on :4425, real Laravel (NauticSecure brand) :4422, role anonymous, brand Schepenkring (frontend). Desktop 1440×900 unless noted.

| file | route | role | viewport | what it proves |
|---|---|---|---|---|
| shots/00-home-cookie-consent.jpg | /nl | anonymous | 1440×900 | The cookie consent panel offers Analytics, Marketing, decline, save and accept on first visit. |
| shots/01-home-desktop.jpg | /nl | anonymous | 1440×900 | The Schepenkring home page shows the full-width photo, six-item navigation and the yacht search above the fold. |
| shots/02-home-mobile.jpg | /nl | anonymous | 390×844 | The home page is usable on a phone without horizontal scrolling. |
| shots/03-yachts-catalogue.jpg | /nl/yachts | anonymous | 1440×900 | The catalogue hero offers search by model, type, price and location with live type counts from the API. |
| shots/31-catalogue-filters-results.jpg | /nl/yachts | anonymous | 1440×900 | The filter panel offers type, brand, location, hull material, price, year and length, plus sorting and saved searches. |
| shots/04-category-redirect-zeiljachten.jpg | /categorie/zeiljachten | anonymous | 1440×900 | An old category URL redirects permanently and lands on the catalogue with Zeiljacht preselected. |
| shots/05-yacht-detail.jpg | /nl/jachten/synthetic-sail-s-38-2008-ns2 | anonymous | 1440×900 | A yacht page shows the photo gallery, price, status, reference and location from the API. |
| shots/06-yacht-detail-mobile.jpg | /nl/jachten/synthetic-sail-s-38-2008-ns2 | anonymous | 390×844 | The yacht page works on a phone. |
| shots/07-sold-boats.jpg | /nl/verkochte-boten | anonymous | 1440×900 | The sold-boats archive page exists. |
| shots/08-boot-kopen.jpg | /nl/boot-kopen | anonymous | 1440×900 | The buying information page exists with its content. |
| shots/09-boot-verkopen.jpg | /nl/boot-verkopen | anonymous | 1440×900 | The selling information page exists with its content. |
| shots/10-service-jachttransport.jpg | /nl/services/jachttransport | anonymous | 1440×900 | A service page exists and renders its content. |
| shots/11-valuation-form.jpg | /nl/taxatie | anonymous | 1440×900 | The valuation page offers a structured boat-details form. |
| shots/12-offices-map.jpg | /nl/vestigingen | anonymous | 1440×900 | The offices page lists seven offices with address, hours, phone and route links and shows seven red map pins with the selected office highlighted. |
| shots/13-office-lelystad.jpg | /nl/vestigingen/jachtmakelaardij-lelystad | anonymous | 1440×900 | An individual office page shows its details and contact section. |
| shots/14-offices-mobile.jpg | /nl/vestigingen | anonymous | 390×844 | The offices list and map work on a phone. |
| shots/15-news-overview.jpg | /nl/nieuws | anonymous | 1440×900 | The news overview with Nieuws and Blog tabs exists. |
| shots/16-news-article.jpg | /nl/nieuws/friesland | anonymous | 1440×900 | A migrated article shows its own photo, date and text. |
| shots/17-privacy-cookies.jpg | /nl/privacy-cookies | anonymous | 1440×900 | The privacy and cookie statement is complete in Dutch. |
| shots/18-home-en.jpg | /en | anonymous | 1440×900 | The home page is available in English. |
| shots/19-home-de.jpg | /de | anonymous | 1440×900 | The home page is available in German. |
| shots/20-home-fr.jpg | /fr | anonymous | 1440×900 | The home page is available in French. |
| shots/21-mobile-menu.jpg | /nl | anonymous | 390×844 | The mobile menu lists the main sections, login and the sell button without overlap. |
| shots/22-not-found.jpg | /nl/does-not-exist | anonymous | 1440×900 | An unknown page returns a proper 404 page. |
| shots/23-login.jpg | /nl/login | anonymous | 1440×900 | The login page exists for customer accounts. |
| shots/24-contact.jpg | /nl/contact | anonymous | 1440×900 | The contact page has the message form next to the general and per-office contact details. |
| shots/25-contact-validation-errors.jpg | /nl/contact | anonymous | 1440×900 | Submitting an empty contact form shows field-level validation errors and the consent requirement. |
| shots/26-contact-submitted.jpg | /nl/contact | anonymous | 1440×900 | A valid contact form is accepted and a confirmation is shown after the API returned 201. |
| shots/27-office-form-central-team-notice.jpg | /nl/vestigingen/jachtmakelaardij-lelystad | anonymous | 1440×900 | The office form states up front that without a published office profile the message goes to the central team. |
| shots/28-office-form-submitted.jpg | /nl/vestigingen/jachtmakelaardij-lelystad | anonymous | 1440×900 | The office confirmation honestly says the message reached the central team and was not delivered directly to the office. |
| shots/29-valuation-submitted.jpg | /nl/taxatie | anonymous | 1440×900 | The valuation request is accepted and confirmed. |
| shots/30-yacht-enquiry-submitted.jpg | /nl/jachten/synthetic-sail-s-38-2008-ns2 | anonymous | 1440×900 | A yacht enquiry is saved as a case and a confirmation is shown. |
| shots/32-home-intro-from-backend-cms.jpg | /nl | anonymous | 1440×900 | The home intro text is delivered by the backend's published CMS page (here the NauticSecure copy of the shared local database), showing why the SK site needs its own backend. |
| shots/33-home-new-listings.jpg | /nl | anonymous | 1440×900 | The home page shows the recently added yachts from the API. |

## Code references
- Schepenkring frontend repo `schepenkring2-frontend` main @ 7b133ac (SK review fixes Dec 12) and 51d84b3 (round 2): `app/sk/*` (site), `app/sitemap.ts`, `proxy.ts` (legacy advert resolver, 410), `next.config.ts` (301 redirects, category mapping), `app/cms-public.ts` (published SEO/page binding), `app/sk/sk-contact-form.tsx`, `app/sk/sk-valuation-form.tsx`, `app/sk/sk-yacht-enquiry.tsx`, `app/sk/sk-branches.tsx`, `lighthouserc.cjs`, `.github/workflows/frontend-release.yml`.
- Backend `review-fixes` 6d0b760 (Schepenkring public site support), 9048984, b9fbacd: `tests/Feature/Yachts/SchepenkringPublicSiteTest.php`, `tests/Feature/Mail/PublicContactOfficeTest.php`, `tests/Feature/Content/ContentSchemaSkExtensionsTest.php`, `tests/Feature/SavedSearchEmailAlertTest.php`, `docs/progress/schepenkring-staging-checklist.md`.
- Application code changed: `app/[locale]/page.tsx` (row 42, `ownAlternates()`). The Next build also modified `tsconfig.json` in the Schepenkring repo (adds my dist dir); the lead should revert it.

## Remaining issues
- Row 42 fixed on the dev build; the lead must rebuild/redeploy the Schepenkring frontend and re-check `curl /nl | grep canonical` ("production re-check pending"). **[Production re-check done 2026-12-15 (V8): PASS, see the rows.]**
- FAIL row 60 (mobile Lighthouse performance `/nl` median 89 after fixes, was 73; `/nl/login` 92): Hassan-FE; defer late-streamed CSS, remove legacy polyfills, fix the home colour-contrast findings; re-measure on CI.
- UNVERIFIED, blocker hosted SK backend/brand runtime (Peter-infra + Frank-BE): rows 4, 10, 21, 22, 46-49, 52 (SK-branded mail), 53 (real office routing), 55, 56, 59; and Hostinger/staging (5, 6, 66).
- UNVERIFIED, other: 8 (Frank's answers), 25 (page inventory attachment), 32/45 (client comparison, Search Console/GA4), 54 (Google Places key), 62 (CI links), 64 (three approved designs), 65.
- Observation: the NauticSecure default sentence appears on the local Schepenkring home intro (row 24) because the shared local backend is NauticSecure; must not occur on the SK backend.

## Original card
(Verbatim from the Trello export; requirements data only. Includes all comments. Attachments: videos and `schepenkring-page-inventory.md` are listed but their contents were not available.)

# Need brandnew website for Schepenkring.nl
Trello: https://trello.com/c/pQ5q20So/19-need-brandnew-website-for-schepenkringnl  (card id 6afcceb03add7370be5fa17e)

## Description

**1. Two completely independent companies**

NauticSecure and Schepenkring are two completely different companies.

They operate in the same industry and provide similar yacht brokerage services, but they have no business relationship with each other.

NauticSecure 2.0 was designed from the beginning to support two independent platforms:

1. **www.nauticsecure.nl** – its own frontend, branding, database, customers, users and administration.
2. **www.schepenkring.nl** – its own frontend, branding, database, customers, users and administration.

Both companies need comparable functionality, but they must remain completely independent.

**2. Separate frontend projects**

I agree that Schepenkring needs a separate frontend project.

Please create a new, independent frontend application on our existing Hostinger server, with its own project directory, build configuration and deployment.

We must have:

- Two independent frontend applications.
- Two separate domains.
- Separate hosting configurations and deployments.
- Separate branding, designs and frontend components.
- Separate databases and customer records.
- Separate authentication and user accounts.
- Separate media storage and uploaded files.
- Separate CMS content and configuration.
- Separate administration and permissions.

**The companies must never share customers, accounts, yacht records or other private business information.**

**3. One maintainable Laravel API architecture**

Although the companies are independent, we should reuse the Laravel API code, modules and business logic we have already developed wherever possible.

I do not want two completely duplicated Laravel backend codebases.

Otherwise, every future security improvement, API update, bug fix and new module would need to be developed and maintained twice.

Instead, our architecture should support:

- One shared, maintainable Laravel API codebase.
- Independent configurations and environments for each company.
- Fully isolated databases and storage.
- Independent authentication and authorization.
- Reusable yacht management, boat search, forms, KYC, CMS, inbox, calendars, workflows and integrations.
- Brand-specific functionality through configuration, permissions and feature flags.
- Independent deployments or appropriately isolated API runtimes where required.
- Testing before shared changes are deployed to either company.

For example, both companies need boat listings, advanced search, yacht detail pages and inquiry forms.

We should not need to develop the same Laravel functionality twice.

However, Schepenkring-specific changes must never unintentionally affect NauticSecure.

Frank should confirm the backend deployment and data-isolation architecture before implementation.

**4. Important differences in functionality**

NauticSecure and Schepenkring have similar objectives, but they do not necessarily need identical modules.

For example:

**NauticSecure**

- Yacht management.
- Buyer and seller management.
- Yacht brokerage workflows.
- Harbour database and harbour-related functionality.
- NauticSecure-specific services and business processes.

**Schepenkring**

- Yacht management.
- Buyer and seller management.
- Yacht brokerage workflows.
- Multiple yacht brokerage offices.
- Office-specific yacht listings and inquiries.
- Schepenkring-specific services and business processes.

These differences should be supported without duplicating the complete backend.

**5. Schepenkring needs a completely new, modern website**

Please understand that the new Schepenkring website must not be a copy of NauticSecure with different colours.

The two websites should have their own visual identities.

Schepenkring needs a substantially more modern, premium and professional website than its existing website.

**Design references:**

- www.schepenkring.nl – existing functionality, content and branding.
- www.devalk.nl – reference for a professional yacht brokerage experience.
- www.nauticsecure.nl – reference for functionality we have already developed, not for copying the visual design.

Please study these websites carefully.

Use Schepenkring's original, approved logo and its red/blue brand colours, but create a fresh visual design with modern typography, large photography, excellent spacing and a premium appearance.

I want Schepenkring to look like a modern, professional yacht brokerage platform.

**6. Required frontend functionality**

The new Schepenkring website should include:

**Homepage**
- Beautiful full-width yacht photography.
- Strong first impression and professional branding.
- Prominent yacht search.
- Featured and recently added yachts.
- Clear options for buying and selling.
- Yacht brokerage office information.
- Clear calls to action.

**Yacht search**
- Modern, responsive search interface.
- Yacht type and category.
- Brand and model.
- Minimum and maximum price.
- Length and dimensions.
- Construction year.
- Material.
- Location and brokerage office.
- Additional relevant specifications.
- Sorting, pagination and filtering.
- Saved searches and notifications where supported.

**Yacht detail pages**
- Large professional photo galleries.
- Full yacht specifications.
- Description and equipment.
- Engine and technical information.
- Asking price and status.
- Brokerage office and contact person.
- Inquiry form.
- Request a viewing.
- Related yachts.
- Excellent mobile experience.

**Additional pages**
- All yachts for sale.
- Sold yachts.
- Buying a yacht.
- Selling a yacht.
- Individual brokerage offices.
- Services.
- News and articles.
- About Schepenkring.
- Contact.
- Privacy and legal information.

The website must use our existing CMS and dynamic backend functionality wherever appropriate.

We should not hardcode yacht listings, content or business information into the frontend.

**7. Existing website audit before development**

Before building the new frontend, inspect the current www.schepenkring.nl website carefully.

Create an inventory of:

- Existing pages.
- Navigation structure.
- Yacht listings.
- Search filters.
- Individual yacht URLs.
- Brokerage office pages.
- Forms and inquiries.
- Saved search functionality.
- News and content.
- SEO metadata.
- Images and media.
- Existing redirects and important URLs.

For every feature, document:

**Existing → Reuse → Improve → Missing → Required API → Owner**

We must preserve all important functionality while creating a much better design and user experience.

**8. Hostinger setup and deployment**

Please create a separate frontend project for Schepenkring on our existing Hostinger infrastructure.

Requirements:

1. Separate project directory and build.
2. Separate environment configuration.
3. Independent frontend deployment.
4. Correct API connection and authentication.
5. Separate brand assets and media configuration.
6. Dedicated staging environment.
7. HTTPS and correct domain configuration.
8. Independent deployment and rollback procedure.

**Do not replace the existing live Schepenkring website yet.**

Develop and test the new website on staging first.

Only after my approval should we replace the existing www.schepenkring.nl website.

**9. SEO and website migration**

This is a replacement of an existing website, not the launch of a new company.

Therefore, we must protect its existing content and search engine visibility.

Requirements:

- Preserve existing yacht IDs and references where applicable.
- Create a mapping from old URLs to new URLs.
- Implement permanent redirects where URLs change.
- Preserve or improve important page titles and descriptions.
- Generate XML sitemaps.
- Implement canonical URLs.
- Include appropriate structured data.
- Preserve relevant content and images.
- Ensure search engines can index the new website.
- Test every important redirect before launch.
- Keep the existing website available until the replacement is approved.

**10. Development order**

I agree with your suggestion that we should first finish and thoroughly test the current NauticSecure functionality.

However, the architecture must support both companies now.

We should not discover later that everything was hardcoded specifically for NauticSecure.

After the backend is verified, Schepenkring can reuse the relevant API functionality while receiving its own independent frontend.

**11. Design approval before development**

Before building every page, please prepare three initial designs:

1. Schepenkring homepage.
2. Yacht search/results page.
3. Individual yacht detail page.

Show the desktop and mobile versions.

I want to approve these designs before the full frontend implementation.

The designs must use Schepenkring branding and should be inspired by the professional presentation of established yacht brokers such as De Valk.

**12. Testing and acceptance**

The new Schepenkring frontend is not complete simply because it has been coded.

Please test:

- Homepage and all navigation.
- Desktop and mobile layouts.
- Yacht listing API integration.
- Search and filter combinations.
- Individual yacht pages.
- Images and galleries.
- Contact forms and viewing requests.
- Correct brokerage office assignment.
- CMS integration.
- Authentication where required.
- Permissions and data separation.
- Error handling and loading states.
- SEO metadata and redirects.
- Performance and accessibility.
- No cross-company data exposure.
- No regressions in NauticSecure.

Provide screenshots, test results and exact findings in the relevant Trello cards.

Resolve issues before Peter performs his independent acceptance testing.

**13. Please confirm before proceeding**

I need your answers to these questions:

1. Can you create the separate Schepenkring frontend project on Hostinger?
2. Can both frontends reuse our existing Laravel API code without duplicating the backend?
3. How will the two independent databases and authentication environments be isolated?
4. How will Schepenkring-specific functionality be prevented from affecting NauticSecure?
5. Can improvements to shared API modules be made available to both platforms through controlled, tested deployments?
6. Which existing API endpoints can the new Schepenkring frontend already use?
7. Will you provide the three initial designs before starting full development?
8. How will you preserve the existing Schepenkring website's yacht listings, content and SEO?
9. Can all this remain within our existing NS2 development roadmap instead of creating another unrelated backend project?

**Final objective**

We need two completely independent, professional yacht brokerage websites.

They should have different visual identities, separate databases, separate users and separate business operations.

At the same time, we should benefit from the Laravel API architecture, functionality and modules we have already invested in.

**Separate companies. Separate frontends. Separate data. Reusable technology.**

Please review the original NS2 roadmap and existing implementation before choosing the final project structure.

## Existing attachments
- 2026-12-02 schepenkring-website-walkthrough-9mb.mp4
- 2026-12-03 schepenkring-design-walkthrough.mp4
- 2026-12-04 schepenkring-1-home-and-buying.mp4
- 2026-12-04 schepenkring-2-selling.mp4
- 2026-12-04 schepenkring-3-services.mp4
- 2026-12-04 schepenkring-4-offices.mp4
- 2026-12-04 schepenkring-5-offices-and-news.mp4
- 2026-12-04 schepenkring-6-articles-and-legal.mp4
- 2026-12-04 schepenkring-7-languages-and-mobile.mp4
- 2026-12-04 schepenkring-page-inventory.md
- 2026-12-05 schepenkring-8a-final-corrections-part1.mp4
- 2026-12-05 schepenkring-8b-final-corrections-part2.mp4

## Comments (newest first)

### 2026-12-12T14:36 · pysavego · comment 6b1d5bd917a3a062ea0a4233

Schepenkring frontend fixes (Peter's Dec 12 review) — PR roermond-crypto/schepenkringv2-frontend#3, commit 7b133ac.

**1. Office contact forms** — fixed. location_id is only sent for a valid office id, and the office-specific confirmation only appears when the API accepted that office. Without a public office profile the form says up front that the message goes to the central team (NL/EN/DE/FR); a rejected location_id shows "office cannot receive messages online".

**2. Office yacht listings** — fixed. Office inventory and counts come only from the API office filter (verified assignments + meta.total); the town/harbour text matching is removed. An office page without a public office profile shows "inventory not linked yet" with a link to the full catalogue. Office pages bind to a public profile only on the same slug or exact public name.

**3. Historical /aanbod-boten/* URLs** — fixed. Resolved through the Laravel legacy resolver: 301 → the yacht page on the SK site, 410 → a real 410 noindex page, unknown → catalogue, backend unreachable → temporary 302 (no wrong permanent redirect cached).

**4. Release tests** — fixed. Radix dropdowns are driven with real clicks instead of selectOption, release-review selectors and the 403 text match the current UI, and the JUnit test's timeout (receiver route also catching the Quality Center GET) is fixed. release.spec: 102 passed on chromium, chrome, mobile-390, mobile-360, firefox and webkit (Edge not installed locally).

**5. Mobile performance + Lighthouse evidence** — improved:
- Lighthouse mobile, local lhci, median of 3 runs: /nl 0.79 → 0.90, /nl/login 0.68 → 0.91 (login CLS 0.235 → 0.003).
- Changes: mobile login layout-shift fix; WebP and responsive images (logo 150 KB PNG → 11 KB WebP); the inline-CMS editor, language-picker dropdown, analytics/consent, map, public assistant and 404 code no longer in the visitor bundle; below-the-fold images lazy and low priority.
- Workflow uploads the Lighthouse reports with include-hidden-files, and an always-run lhci upload writes the reports even when an assertion fails.
- Note: /nl sits right at the 0.90 line locally (individual runs 0.88–0.90), and the CI runner scored lower than local before, so CI may still land just under 90.

Tests: sk-site.spec 18/18 (contact routing, office inventory, legacy URLs), tsc clean. Deployment of the SK frontend is still to be verified on Hostinger. @oluwasolapeter @kcoder

### 2026-12-12T07:35 · Oluwasola Peter · comment 6b1cf92849393d7ff3328fbb

### Remaining code gaps

Reviewed Schepenkring frontend `51d84b3` and backend `90e0d49`. The deployed frontend commit remains unverified.

1. **Office contact forms can silently lose CRM routing.** When a public office profile is unavailable, the form submits without `location_id` but still displays an office-specific confirmation. Require a valid office binding before confirming office-specific delivery.
   - `schepenkringv2-frontend/app/sk/sk-contact-form.tsx:43-57`
   - `nauticsecure2-backend/app/Services/Mail/PublicConversations.php:46-53`
2. **Office yacht listings can include incorrectly assigned boats.** Without a published office profile, the frontend matches yachts by town, harbour or location text. This can produce incorrect office inventory and counts. Use verified office assignments for office-specific results.
   - `schepenkringv2-frontend/app/sk/sk-api.ts:93-111`
   - `schepenkringv2-frontend/app/sk/sk-branches.tsx:94-96`
3. **Historical yacht redirects are not connected to the backend mapping.** The frontend redirects `/aanbod-boten/*` to the general catalogue. Laravel already supports individual historical URL resolution and withdrawn-listing HTTP 410 responses. Connect the frontend to that resolver.
   - `schepenkringv2-frontend/next.config.ts:43-44`
   - `nauticsecure2-backend/app/Http/Controllers/Api/V1/Yachts/PublicListingController.php:39-49`
4. **Browser release tests use outdated controls.** The failing CI tests use native `selectOption()` calls against custom Radix dropdowns and contain failing release-review selectors. Update the interactions and assertions to match the current interface.
   - `schepenkringv2-frontend/release.spec.ts:46-67`
   - `schepenkringv2-frontend/release.spec.ts:137-138`
   - `schepenkringv2-frontend/app/components/ui-select.tsx:111-123`
5. **Mobile performance and Lighthouse evidence collection remain incomplete.** CI recorded mobile performance scores of 79% for `/nl` and 62% for `/nl/login`, below the required 90%. The workflow also failed to retain the hidden Lighthouse report directory. Address the performance failures and enable hidden-file artifact collection.
   - `schepenkringv2-frontend/lighthouserc.cjs:7-15`
   - `schepenkringv2-frontend/.github/workflows/frontend-release.yml:60-65`
   - [GitHub Actions failure report](https://github.com/roermond-crypto/schepenkringv2-frontend/actions/runs/48535168883 "‌")

### 2026-12-10T15:24 · Frank Emmanuel · comment 6b1ac449ce51e308c6461861

@oluwasolapeter

**Backend:** no code changes needed for this round. Everything below is release acceptance on production.

**Status per item:**

1. **Office profiles:** the API returns offices only after their profile is published. Publish each of the seven offices with the `PublishOfficeProfile` command (public slug, name, address, contact details). Then verify each office's listings and that its contact form reaches the correct CRM inbox.
2. **Yacht inventory:** reconcile the 62 published listings against the approved source: photos, prices, specifications, availability, office assignment, sold archive, filters and counts.
3. **Customer journeys:** run guest contact, valuation, yacht inquiry and viewing, and the buyer and seller flows. Check received emails, duplicate-safe retries, CRM linkage, Inbox replies and consented conversion tracking.
4. **CMS and SEO:** run draft, preview, publish and rollback in NL/EN/DE/FR, and confirm NauticSecure is unaffected. For historical yacht URLs:
   - `legacy:cutover redirects` builds the redirect map.
   - `legacy:cutover report` gives the go/no-go reconciliation.
   - `legacy:cutover export --format=nginx` (or CSV) exports it.
   - The old URLs answer 301 for a restored advert and 410 for a withdrawn one.
5. **CI and sign-off:** fix and rerun the browser and mobile Lighthouse jobs, complete the isolation and restore checks, and share the build IDs, results and recordings for the outstanding flows.

### 2026-12-10T14:09 · Oluwasola Peter · comment 6b1ab2a6b3b4c75b044d5325

**The production deployment is done. Release acceptance is still open.**

1. **Publish and verify all seven office profiles.** The live API returns zero published offices. Confirm each office’s yacht listings and that its contact form reaches the correct CRM inbox.
2. **Reconcile the yacht inventory.** Production has 62 published listings. Verify photos, prices, specifications, availability, office assignments, sold archive, filters, and counts against the approved source.
3. **Test the customer journeys.** Run guest contact, valuation, yacht inquiry and viewing, and buyer and seller flows. Verify received emails, duplicate-safe retries, CRM linkage, Inbox replies, and consented conversion tracking.
4. **Verify CMS and SEO.** Prove draft, preview, publish, and rollback in Dutch, English, German, and French. Check that Schepenkring changes leave NauticSecure unchanged. Complete the legacy redirect and SEO audit, including historical yacht URLs.
5. **Close CI and sign-off.** Resolve and rerun the failing browser and mobile Lighthouse jobs, complete the isolation and restore checks, and give Peter the build IDs, results, and recordings for the outstanding flows. The seven general walkthroughs do not need to be repeated.

### 2026-12-10T11:48 · pysavego · comment 6b1a918e42a98b19d359c9c3

Update: backend PR #7 was merged before the Schepenkring backend commits, so they are now in a new PR: https://github.com/nauticsecure-dev/nauticsecure2-backend/pull/8 (review-fixes, commits 6d0b760 + 9048984). Full backend suite on that code: 1864/1864 passed. Frontend: https://github.com/roermond-crypto/schepenkringv2-frontend/pull/3 (unchanged).

### 2026-12-10T11:25 · pysavego · comment 6b1a8c231b78b9b65a9cc64a

@oluwasolapeter @kcoder

**Schepenkring 2.0: frontend and backend code done, ready for the Schepenkring deployment**

Code

- Frontend PR: [https://github.com/roermond-crypto/schepenkringv2-frontend/pull/3](https://github.com/roermond-crypto/schepenkringv2-frontend/pull/3 "smartCard-inline") (branch sk-round2)
- Backend: commit 6d0b760 on review-fixes, PR [https://github.com/nauticsecure-dev/nauticsecure2-backend/pull/7](https://github.com/nauticsecure-dev/nauticsecure2-backend/pull/7 "smartCard-inline") (OpenAPI 0.50.0). Same Laravel codebase as NauticSecure; Schepenkring is selected with PLATFORM_BRAND=schepenkring.

**What was done (from the Dec 8 list)**

1. **Branding (backend):** Schepenkring brand settings: legal name, logo, favicon, red/navy colours, head-office contact, mail sender name, and the real Schepenkring menu paths. E-mails, brochures, contract PDFs, calendar files and intake texts follow the brand of the deployment. NauticSecure output is unchanged (pinned by tests).
2. **Offices and yachts (§2, §4):** new public office directory (list and detail by slug); listing filters for office, sold-only, model, hull material and draft, with real totals; facet counts match the results; related yachts; the yacht's office links to its office page. On the site: "Boten in deze haven" per office, sold archive with paging, office/material filters, live counts on the home search.
3. **Forms (§3, §10, §12):** contact, office contact, valuation (structured boat details), yacht question and viewing request. Messages route to the chosen office's inbox; a branded confirmation e-mail is queued; retries never create duplicates; field errors and confirmations in NL/EN/DE/FR. Viewing requests are requests, not booked appointments.
4. **Inline CMS (§4, §7):** every Schepenkring page, office and home block is editable inline in a side panel (text, photos, sections, buttons, SEO), per language, with desktop/mobile preview and the rich-text display from NauticSecure. The CMS schema now supports hidden headings, external/phone/e-mail buttons and the site's own photos.
5. **SEO (§6, §8):** canonical and hreflang (nl/en/de/fr/x-default) on every page, sitemap with content, news, offices and yachts, robots.txt, structured data (Organization, LocalBusiness per office, Article, yacht offer, breadcrumbs). All old URLs redirect with 301 (72 paths checked).
6. **Saved searches:** e-mail alerts for new matching yachts and price drops, with consent and a one-click unsubscribe.
7. **Platform:** the Schepenkring dashboard is synced with the latest NauticSecure platform code.

Checks: backend full suite passed before the final rebase (1852/1852), contract checks pass; frontend typecheck and production build pass.

@oluwasolapeter **: needed on Hostinger (you have the access)**

1. **Separate Schepenkring backend** from the same review-fixes code: its own database, APP\_KEY, storage, mailbox, queue workers, scheduler and backups. Set PLATFORM\_BRAND=schepenkring, FRONTEND\_URL (Schepenkring domain), and if needed BRAND\_LOGO\_URL / BRAND\_CONTACT\_PHONE / BRAND\_CONTACT_EMAIL. Run the new migration on the Schepenkring database only.
2. **Isolation checks:** follow docs/progress/schepenkring-staging-checklist.md in the backend repo (a NauticSecure login must fail on Schepenkring, separate CMS/media, separate mail and workers, rollback).
3. **Offices:** publish the 7 offices with `php artisan locations:public-profile {location} {file.json}`, using the site's office slugs (e.g. jachtmakelaardij-lelystad). Until then the site shows its built-in office content and forms are not yet routed per office.
4. **Data import:** real yachts (live and sold) and offices into the Schepenkring database, no NauticSecure harbour data.
5. **Frontend deploy:** sk-round2 build with PLATFORM\_BRAND=schepenkring and NAUTICSECURE\_API_ORIGIN pointing at the Schepenkring API.

### 2026-12-08T17:08 · Oluwasola Peter · comment 6b18399b0635b02f5fd74d0d

### What is still left

1. **Connect and verify the independent Schepenkring deployment (§11).** Pin the frontend to its own Laravel deployment and verify separate users, database, CMS content, media, sessions, workers, backups, and integration accounts. Reconcile the yacht and office migration without importing NauticSecure’s harbour master database. The shared code supports deployment separation, but the hosted isolation and rollback checks remain unverified. [Staging isolation checklist (line 7)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/docs/progress/schepenkring-staging-checklist.md:7)
2. **Replace test inventory with real yachts and verify office listings (§§2, 4).** Check that actual photos, prices, specifications, availability, and brokerage offices agree across search results and individual adverts. Test the sold archive, sorting, filters, counts, and search state on return. The shared listing API supports a text location filter and `include_sold`. I found no public brokerage-office directory, dedicated office-ID filter, or sold-only filter in the reviewed routes. Verify **Boten in deze haven** against the actual office relationship. [Listing filters (line 30)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/app/Services/Yachts/PublicListings.php:30) · [API handoff (line 19)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/docs/api/schepenkring-handoff.md:19)
3. **Prove the existing forms, email, CRM, and customer journeys (§§10, 12).** Run the contact, valuation, yacht inquiry and viewing, seller, and office-specific forms as logged-out users. Verify validation, successful retry without duplicate records, and the right confirmation. Then open the exact CRM record, confirm its yacht and office assignment, show the received email, and verify replies stay in the same Inbox thread. Finish both Buyer and Seller journeys and confirm consented analytics and conversion events. The shared APIs exist for several of these flows. Their Schepenkring wiring and delivery remain unverified. [Existing API handoff (line 7)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/docs/api/schepenkring-handoff.md:7)
4. **Finish the Schepenkring Inline CMS integration (§§7, 12).** The attachment identifies the rich-text public display as missing from the Schepenkring frontend. Verify the shared editor and public renderer on its own backend. Demonstrate edit, draft persistence, AI suggestion review, image upload and crop, desktop and mobile preview, publish, and rollback. Check independent NL, EN, DE, and FR content and verify that a Schepenkring publish leaves NauticSecure unchanged. [Shared rich-text editor integration (line 229)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-frontend/app/components/cms-editor.tsx:229)
5. **Reconcile content and verify the reported visual corrections (§§1, 3–7, 9).** The attachment reports fixes to the homepage, missing content, seven office pages, 45 articles, privacy and cookies, translations, and mobile layout. On staging, check the search above the fold at both desktop sizes, all seven office profiles and map interactions, each article’s original photo, date and links, and cookie preference changes after reopening the panel. Complete the four-language check through yacht details, forms, validation, confirmations, and emails. Check mobile again with real inventory and form data. [Public office baseline](https://www.schepenkring.nl/vestigingen/ "‌")
6. **Complete the URL and SEO audit (§8).** The attachment reports ten permanent category redirects with the category preselected. Verify the actual HTTP status and destination for all ten and reconcile historical yacht adverts, articles, service pages, and language URLs against the complete inventory. Check canonicals, hreflang, sitemap, robots, structured data, office SEO, and the Search Console and GA4 baseline. [SEO staging checklist (line 40)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/docs/progress/schepenkring-staging-checklist.md:40)
7. **Deliver the final acceptance evidence (§13).** Provide the staging URL and build identifiers, completed page and URL inventories, test results, and normal-speed recordings of the corrections and previously untested flows. The latest brief asks to skip repeating the seven general walkthroughs. The remaining recording should show real yachts, received emails and CRM records, Inline CMS publishing and rollback, both customer journeys, and backend isolation.

### 2026-12-05T11:15 · pysavego · comment 6b13f26f6d9e2f5ad0c498c9

**Schepenkring 2.0: final corrections (frontend)**

Attached:

•[https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b13f24a3d581ba522db4eab/download/schepenkring-8a-final-corrections-part1.mp4](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b13f24a3d581ba522db4eab/download/schepenkring-8a-final-corrections-part1.mp4 "‌"): homepage, content, offices

•[https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b13f24dfc34e9ff6422b9ec/download/schepenkring-8b-final-corrections-part2.mp4](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b13f24dfc34e9ff6422b9ec/download/schepenkring-8b-final-corrections-part2.mp4 "‌"): news, privacy, languages, URLs, mobile

Only the corrected issues are shown; the seven walkthroughs are not repeated.

**Timestamps (approximate)**

Part 1

•0:00 §1 Homepage: large photo kept, search directly under the intro (no scrolling at 1280×800), full headings

•0:11 §3 Missing content: headings have their original text again; the misplaced bridges/locks sentence is removed

•0:40 §4 Offices:

•7 locations everywhere;

•contact card with phone, e-mail, opening hours, route and "Boten in deze haven";

•map pin;

•broker photos with the right names;

•Randmeren phone and seasonal hours.

Part 2

•0:00 §5 News & blog: each of the 45 migrated articles has its own original photo, date and links; Nieuws/Blog tabs

•0:32 §6 Privacy & cookies: Dutch headings, complete contact details, no placeholder text; cookie consent can be reopened and changed

•1:02 §7 Four languages: English, German, French

•1:20 §8 Old category URLs: `/categorie/zeiljachten` → 301 → boat overview with "Zeiljacht" selected (same for motor yachts)

•1:38 §9 Mobile: search, readable text, aligned buttons, navigation

**What was corrected**

1. **Homepage (§1):** search moved up into the first screen; no truncated title or lead text at 1440×900 and 1280×800; header no longer clipped; better contrast on light heroes.

1. **Content (§3):** empty headings filled (forms, Zoek boten, FAQ); title-only sections no longer shown; original calls to action kept.

1. **Offices (§4):**

•consistently 7 offices;

•Randmeren phone and seasonal hours, Kortgene winter hours;

•route links go to the street address;

•marina cards with address and phone from the original site;

•working `tel:` links (the "(0)" is dropped).

1. **News & blog (§5):** original article photos and links (branches, YouTube, /actie, /contact, phone); the HISWA te Water and Boot Holland articles have their opening hours and route links.

1. **Privacy & cookies (§6):** rebuilt in NL/EN/DE/FR with the correct contact details.

1. **Translations (§7):** remaining Dutch labels translated (menu, breadcrumb, footer, map, HISWA badge); all extra pages in EN/DE/FR.

1. **URL migration (§8):** the ten old category URLs redirect permanently (301) with the category preselected.

**Listings (§2):** the "We kunnen het aanbod niet laden" message in video 7 was a missing backend connection. Locally the overview loads with working filters and counts. The boats shown are still the shared local test yachts, including "Synthetic …" names and repeated photos. Real photos, prices, specifications and office listings need the Schepenkring database (§11).

**Still waiting on Frank's Schepenkring backend (§10–§12):**

•real yacht data;

•form submissions with received e-mails, office assignment and CRM records;

•Inline CMS;

•the Buyer and Seller journeys.

These reuse the existing NauticSecure functionality and will be recorded once the Schepenkring API is connected.

**For Frank:**

•Schepenkring needs its own database and content. Locally it shares the NauticSecure test backend, so a NauticSecure CMS edit even showed up on the Schepenkring homepage. That is local only.

•The Schepenkring frontend does not yet have NauticSecure's new rich-text CMS display. Before rich text is enabled for Schepenkring content, this display needs to be brought over.

### 2026-12-04T07:34 · Schepenkring · comment 6b126cefd4d43ce0cb0b9b9a

@pysavego1 # SCHEPENKRING 2.0 — FINAL CORRECTIONS & ACCEPTANCE

@blessing @frank @kcoder

**STATUS: IN TESTING**

Thank you for the seven videos. The website is moving in the right direction.

We must now finish the existing project. Do not introduce new features, modules or unnecessary redesigns.

## 1. HOMEPAGE & DESIGN

- Keep the large homepage photograph. I like it.
- Position the yacht search significantly higher so visitors can search without scrolling on normal desktop screens.
- Keep the existing commercial footer, large yacht photograph and buying/selling buttons. Generating inquiries is our main objective.
- Fix truncated headings and texts.
- Improve small text, excessive whitespace and inconsistent alignment.
- Keep the existing red Schepenkring branding.

Only make necessary improvements.

## 2. YACHT LISTINGS

Video 7, approximately 00:36, shows “We kunnen het aanbod niet laden.”

Resolve this with Frank.

Video 1 also shows different test yachts using identical photographs.

Once the actual database is connected, verify:

- Correct yacht photographs, prices and specifications.
- Working search, filters and sorting.
- Correct individual yacht pages.
- Correct office-specific yacht listings.
- Correct mobile presentation.
- No synthetic labels or placeholder information in production.

## 3. MISSING OR INCORRECT CONTENT

Video 2, approximately 00:27–00:30, shows headings without visible supporting content.

There is also potentially misplaced text about bridges, locks, weather and tides.

Compare these pages with the original website and correct missing or incorrectly positioned content.

Check that all original texts, photographs, links and forms have been preserved.

## 4. OFFICE PAGES

Improve the existing office pages where necessary.

- Verify all telephone numbers, email addresses, addresses and opening hours.
- Correct unclear relationships between broker photographs and names.
- Improve alignment and unnecessary empty spaces.
- Test the existing map, directions, telephone, email and yacht-listing buttons.

Verify the inconsistent references to seven and eight sales locations.

Do not introduce a new office management system.

## 5. NEWS & BLOG

Video 5 shows many articles using identical harbour photographs.

Verify that all 45 original articles have been correctly migrated, including their original photographs, content, dates and links.

Improve readability where necessary.

Test the existing Nieuws/Blog tabs and article links.

## 6. PRIVACY & COOKIES

Video 6 shows unfinished content:

- English headings on Dutch pages.
- Empty contact email address.
- Incomplete contact details.
- “Nog niet gesynchroniseerd” reference.

Correct these issues and verify that the existing cookie consent functionality works.

## 7. FOUR LANGUAGES

NL, EN, DE and FR were already agreed.

Verify the existing translations across pages, navigation, yacht listings, forms and emails.

Correct untranslated or partially translated content.

Reuse our existing translation system.

## 8. URL MIGRATION

The Page Inventory is good progress.

However, all ten old yacht category URLs redirect to the general yacht overview.

Preserve the corresponding category selection.

Verify the original yacht advertisement URLs, article URLs and actual permanent 301 redirects.

Ensure existing Google links remain functional.

## 9. MOBILE

Improve the existing mobile layouts where necessary:

- Search positioning.
- Text readability.
- Button alignment.
- Navigation.
- Forms.
- Yacht listings.
- Unnecessary whitespace.

Keep the attractive photography and commercial footer.

## 10. EXISTING FORMS & EMAILS

Test every existing contact, valuation, yacht inquiry and seller form.

Show:

- Successful submission.
- Validation errors.
- Correct thank-you page.
- Actual received emails.
- Correct office assignment.
- Correct CRM record where applicable.

Do not create additional forms that were not originally agreed.

## 11. BACKEND CONNECTION — FRANK

Complete the separate Schepenkring backend connection.

Reuse the existing NauticSecure Laravel application and modules.

Schepenkring must have its own database, users, yacht records, content and integration configuration.

Verify the yacht database migration without importing NauticSecure's harbour master database.

Provide Blessing with the existing working APIs.

## 12. INLINE CMS & CUSTOMER JOURNEYS

These are original requirements, not new features.

Once the backend is connected, demonstrate:

- Existing Inline CMS editing, saving, publishing and translations.
- Complete existing Buyer journey.
- Complete existing Seller journey.
- Existing CRM, Inbox and related workflows.
- Existing analytics and conversion tracking.

Everything must reuse our previously developed NauticSecure functionality.

## 13. FINAL RECORDINGS

Do not repeat the seven general website walkthroughs.

Only demonstrate:

- Corrected issues.
- Previously untested functionality.
- Actual yacht data.
- Working forms and received emails.
- Inline CMS.
- Buyer and Seller journeys.
- Backend integration.

Frank can provide automated backend test results. Blessing must demonstrate the working frontend.

## IMPORTANT — SCOPE FREEZE

- No new features.
- No new modules.
- No unnecessary redesign.
- No duplicate functionality.
- No expansion of the original project scope.

Fix existing problems, complete previously agreed functionality and test everything properly.

**Our priority is to finish and launch Schepenkring 2.0, not to continuously expand the project.**

Keep this task in TESTING until the original requirements are working and verified.

### 2026-12-04T03:09 · pysavego · comment 6b122f0458c7e37a7f639fc6

Remaining walkthrough are backend for Frank @kcoder to handle

### 2026-12-04T03:09 · pysavego · comment 6b122ed058c7e37a7f635f48

[http://Schepenkring.nl](http://Schepenkring.nl "smartCard-inline") **: new website, missing pages and frontend (7 clips)**

The full walkthrough of the new Schepenkring site is split into 7 clips (each under 10 MB) so they can be uploaded to Trello. The clips play at 1.5× speed.

1. [**schepenkring-1-home-and-buying.mp4**](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b122e7d750ea4bcf2a58b75/download/schepenkring-1-home-and-buying.mp4 "‌"): home page and the "Boot kopen" pages (boat listings, sold boats, buying a motorboat or sailing yacht, step-by-step plan, financing).
2. [**schepenkring-2-selling.mp4**](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b122e807754e44de32c3ecf/download/schepenkring-2-selling.mp4 "‌"): the "Boot verkopen" pages (selling your boat, selling a motorboat or ship, why sell through Schepenkring, presentation and advertising, free berth campaign).
3. [**schepenkring-3-services.mp4**](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b122e8353dc464818ceb0a6/download/schepenkring-3-services.mp4 "‌"): the services pages (valuation, yacht transport, yacht experts, HISWA membership, opening hours, contact).
4. [**schepenkring-4-offices.mp4**](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b122e855aaa226eecf75034/download/schepenkring-4-offices.mp4 "‌"): the offices overview with the interactive map, followed by the office pages.
5. [**schepenkring-5-offices-and-news.mp4**](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b122e886cf7907649f37178/download/schepenkring-5-offices-and-news.mp4 "‌"): the remaining office pages (Gelderland, Dordrecht, Roermond, De Randmeren, Heeg; the old /jachtmakelaardij-heeg URL redirects) and the new news overview.
6. [**schepenkring-6-articles-and-legal.mp4**](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b122e8ac82a1ae34235d594/download/schepenkring-6-articles-and-legal.mp4 "‌"): news and blog articles migrated from the old site, the blog overview, the privacy statement, the EU cookie policy and the thank-you pages.
7. [**schepenkring-7-languages-and-mobile.mp4**](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b122e8d168e70f460fa580f/download/schepenkring-7-languages-and-mobile.mp4 "‌"): the site in English, German and French, then the mobile layout.

**Delivered in this round**

- Pages that were missing compared with the old site: Gebruikte boot verkopen, Gratis ligplaats, Privacy & cookies, Cookie policy (EU), and the three thank-you pages.
- News and blog: 45 articles from the old site, with their dates and images, plus a news overview with Nieuws/Blog tabs.
- Old URLs redirect to the matching new page, so links from Google and existing bookmarks keep working. The full old URL → new page list is in [_Page Inventory_](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b122f155a257cc098a54d7d/download/schepenkring-page-inventory.md "‌").
- The footer privacy and cookie links point to the new pages.
- The header is the same on every page: a separate white bar above the hero.

**Not in this round which needs**@kcoder FRANK’s BACKEND for Schepenkring

- **CMS (inline page editing):** this needs Frank's backend and the Schepenkring backend, the same as the buyer and seller customer journey. It will be recorded once that backend is connected.
- **Buyer and seller walkthroughs:** left out on purpose for the same reason.

### 2026-12-03T06:42 · Schepenkring · comment 6b110f6b9e77c37998f8596f

@blessing @frank

# SCHEPENKRING 2.0 — FINAL MISSING PAGES, FUNCTIONALITY & VIDEO ACCEPTANCE

**STATUS: KEEP IN TESTING**

The latest red Schepenkring design is a major improvement. The branding, yacht photography, navigation and locations map look significantly better.

**KEEP these improvements. No complete redesign required.**

However, the recordings still show only a small selection of the website. Most of the agreed Super Inline CMS, i18n and customer functionality has not been demonstrated.

We need to see the **COMPLETE new Schepenkring website**, not another short homepage walkthrough.

## SECTION A — FRONTEND: BLESSING

### 1. ALL EXISTING PAGES — MANDATORY

Every existing Schepenkring page must have a working equivalent on the new website.

All paths below belong to `https://www.schepenkring.nl`.

**MAIN PAGES & SALES**

- `/`
- `/aanbod-boten`
- `/verkochte-boten/`
- `/boot-kopen/`
- `/boot-verkopen/`
- `/boot-verkopen/schip-verkopen/`
- `/gebruikte-boot-verkopen/`
- `/zeiljacht-verkopen/`
- `/motorboot-verkopen/`
- `/actie/`
- `/gratis-ligplaats/`
- `/contact/`
- `/contact/openingstijden/`

**ALL SERVICES**

- `/services/`
- `/services/jachtexperts/`
- `/services/jachthavens/`
- `/services/jachttransport/`
- `/taxatie/`
- `/services/vaarberichten/`
- `/services/hiswa-vereniging/`

**ALL SEVEN OFFICES + ASSOCIATION**

- `/vestigingen/`
- `/vestigingen/vereniging-schepenkring/`
- `/vestigingen/jachtmakelaardij-lelystad/`
- `/vestigingen/jachtmakelaardij-gelderland/`
- `/vestigingen/jachtmakelaardij-dordrecht/`
- `/vestigingen/jachtmakelaardij-limburg/` (Roermond)
- `/vestigingen/jachtmakelaardij-zeeland/` (Kortgene)
- `/vestigingen/jachtmakelaardij-randmeren/`
- `/jachtmakelaardij-heeg/`

The association is NOT an eighth office.

**NEWS, BLOGS & HISTORICAL CONTENT**

- `/nieuws/`
- `/blog/`
- `/nieuws/friesland/`
- `/nieuws/contract-bij-bootverkoop/`
- `/nieuws/wanneer-loont-het-om-een-boot-te-restaureren/`

These article paths are examples, NOT the complete inventory.

Also include all existing articles, FAQs, privacy/cookie pages, legal information, campaigns, yacht listings and other URLs found through the sitemap/crawl.

**Required demonstration:**

Open every unique NEW information/service page, keep its URL visible and scroll slowly from top to bottom.

Show actual headings, paragraphs, images, buttons, links and contact actions.

**Do not skip pages or replace valuable old content with generic marketing text.**

The existing website is our content source. Preserve existing company facts and claims; remove unsupported additions. Flag contradictory or outdated information rather than inventing replacements.

Provide the complete new-page inventory and staging URLs.

**We will compare the old website ourselves. No old-versus-new split-screen recording required.**

### 2. BRANDING, NAVIGATION & UX

Keep the improved official red Schepenkring design.

Verify:

- Official logo consistently positioned and readable in the header.
- Red primary buttons and selected states.
- Clean photography without unnecessary logo overlays.
- Simple navigation: Botenaanbod | Boot kopen | Boot verkopen | Diensten | Vestigingen | Contact.
- No unnecessary duplicate links or oversized megamenus.
- Calm page layouts without excessive cards, shadows or repeated CTAs.
- Correct existing service descriptions and company information.
- Clear customer actions.
- Good mobile navigation and readable content.

**Schepenkring must remain recognisable as Schepenkring, not NauticSecure with another logo.**

### 3. SUPER INLINE CMS — NOT DEMONSTRATED

This is a CORE requirement.

Use our existing Inline CMS, Media Studio, ChatGPT and i18n infrastructure.

**The client must be able to edit content directly on the website without developer assistance.**

Show on an actual service page:

1. Activate Edit Mode.
2. Click directly on a heading/paragraph.
3. Edit text with simple Word-like formatting: headings, bold, lists and links.
4. Click Improve with ChatGPT.
5. Review and accept/reject the suggestion.
6. Automatically save the draft.
7. Leave and reopen; verify persistence.
8. Replace an existing image.
9. Upload and crop/reposition the replacement.
10. Preview desktop/mobile.
11. Publish.
12. Refresh the public page and verify the actual changes.
13. Restore a previous version.

Also demonstrate editing:

- Homepage content.
- Service cards.
- CTA buttons and links.
- FAQs.
- Office descriptions/photos.
- Permitted footer content.
- SEO titles and descriptions.

**No new complicated pagebuilder or second CMS.**

### 4. COMPLETE FOUR-LANGUAGE i18n

A language selector alone is NOT proof.

Demonstrate actual content editing and publication in:

**NL / EN / DE / FR**

Show:

- Editing Dutch content.
- AI translation suggestions.
- Reviewing/approving translations.
- Independent saved content per language.
- Correct page text, buttons, forms and validation.
- No accidental overwriting of other languages.

### 5. LOCATIONS & GOOGLE MAPS

Demonstrate:

- All seven offices.
- Large map with red markers.
- Synchronised office list and selected marker.
- All seven individual office pages.
- Correct address, phone, opening hours and contact information.
- Office-specific yachts.
- Directions.
- Location-specific enquiry.
- Mobile map usability.

**Use our existing shared Google Places/Locations integration for relevant location fields throughout the platform.**

No separate hardcoded location database.

### 6. REAL CUSTOMER JOURNEYS

Show actual working flows:

**BUYER**

Homepage → Yacht search/filter → Yacht detail → Brochure → Viewing/enquiry → Correct CRM/Inbox case.

**SELLER**

Boot verkopen → Sales advice/intake → Submit → Correct CRM contact and assigned Broker.

**OFFICE**

Select office → View yachts → Contact office → Correct office-specific CRM enquiry.

For each flow, show the saved record after refresh and the actual received confirmation email.

A frontend success message alone is insufficient.

### 7. MOBILE

Demonstrate the latest mobile frontend:

- Main menu.
- Homepage.
- Yacht catalogue/details.
- Buying/Selling.
- Service pages.
- Offices/map.
- Contact and enquiry forms.

No overlapping buttons, horizontal scrolling or unusable forms.

---

## SECTION B — BACKEND: FRANK

### 8. SEO/GEO & COMPLETE URL MIGRATION

Provide a complete URL audit covering ALL existing pages, articles, yachts and relevant language versions.

For every existing URL verify:

**OLD URL → NEW URL → HTTP STATUS → REDIRECT → CANONICAL**

Requirements:

- Preserve existing paths where practical.
- Correct permanent redirects where changed.
- No missing valuable pages.
- Correct canonical and hreflang.
- NL/EN/DE/FR SEO metadata.
- Sitemaps and robots.
- Internal links and breadcrumbs.
- Appropriate structured data.
- Local SEO for all offices.
- Existing historical yacht URLs.
- Search Console/GA4 baseline.
- Mobile performance.

Protect existing Google traffic and useful content.

Do not invent company facts or create generic AI-generated SEO pages.

### 9. BACKEND FUNCTIONALITY

Verify actual Laravel persistence for:

- Inline CMS draft/publish/rollback.
- Media uploads and crop settings.
- Four-language content and translations.
- Correct editing permissions.
- Shared Google Locations API.
- Office and yacht relationships.
- CRM contact and enquiry creation.
- Correct Broker/Office assignment.
- Real email sending and same-thread replies.
- Independent Schepenkring installation/database.

Do not rebuild existing modules.

---

## REQUIRED NEXT VIDEO

**Blessing: Record ONE complete, readable video using the latest frontend.**

Show:

1. Every unique NEW information and service page listed above, slowly and completely.
2. All seven office pages and the interactive map.
3. Actual Super Inline CMS editing, AI, image crop, four languages, publication and rollback.
4. Complete Buyer, Seller and Office customer journeys.
5. Actual CRM records and received emails.
6. Main mobile functionality.

Frank should provide the complete URL/SEO audit and relevant technical evidence alongside the recording.

**No old-versus-new split-screen video required. We handle the legacy content comparison ourselves.**

Record at normal speed. Use real saved data. Do not skip intermediate steps.

## FINAL ACCEPTANCE

- [ ] All existing unique pages accounted for.
- [ ] Improved official red Schepenkring design retained.
- [ ] Important existing content preserved.
- [ ] All seven offices and map work.
- [ ] Super Inline CMS fully demonstrated.
- [ ] Image editing/cropping works.
- [ ] ChatGPT and NL/EN/DE/FR work.
- [ ] Draft, publish and rollback work.
- [ ] Buyer/Seller/Office enquiries reach the correct CRM.
- [ ] Real emails and replies verified.
- [ ] Mobile functionality verified.
- [ ] Existing URLs and SEO protected.
- [ ] Complete new video and URL inventory delivered.

**Blessing owns the frontend and video. Frank owns backend functionality and SEO verification.**

**KEEP IN TESTING until these original requirements are demonstrated.**

Keep the successful new design. Focus on the missing pages, complete CMS functionality and actual customer workflows.

### 2026-12-03T03:36 · pysavego · comment 6b10e3b57cb780768278746f

[https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b10e3997b768e1a5d52e963/download/schepenkring-design-walkthrough.mp4](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b10e3997b768e1a5d52e963/download/schepenkring-design-walkthrough.mp4 "‌")

‌

- **Official red branding restored:** the logo red (#E0332D) is now used for primary buttons ("Verkoop uw boot", "Bekijk het aanbod", the search button, form buttons), the selected menu item, map markers, the selected branch and key accents. White, neutral colours and dark blue are used for the rest.
- **Logo:** the official cut-out logo with red lettering, larger, and shown over the photos without a white plate or shadow.
- **Main menu:** Botenaanbod · Boot kopen · Boot verkopen · Diensten · Vestigingen · Contact, with the four-language selector kept.
- **Calmer layout:** fewer boxes and shadows; lists use red check marks instead of a card behind every line.
- **Boats:** "Nieuw in ons aanbod" and the Botenaanbod show real boats from [http://schepenkring.nl](http://schepenkring.nl "smartCard-inline")  (Sargo 36, Sigma 38, Princess V39, Formosa Spindrift 44, Valkkruiser 1200, Scanmar 345, Breedendam Commodore, Jeanneau Rush), with their own photos, prices, specifications and branch.
- **Branches:** all seven branches in a list next to a large map with red Schepenkring markers. The list and map are linked: the chosen branch is highlighted.
- **Pages shown:** homepage, Boot verkopen, Jachtexperts, Vestigingen, Contact, plus the mobile view (menu, homepage, branches).
- **Content:** the existing [http://schepenkring.nl](http://schepenkring.nl "smartCard-inline")  texts are kept.

### 2026-12-02T21:06 · Schepenkring · comment 6b10886339002ff65d166ff5

@pysavego1 # Schepenkring 2.0 – Website Improvements & Final Acceptance Videos

**Responsible: Blessing**

## 1. OBJECTIVE

The first walkthrough is a good starting point, but the website is not yet ready for customer approval. The previous 3:49-minute recording at double speed did not provide sufficient evidence.

The new website must not look like NauticSecure with a different logo. It must have its own recognisable Schepenkring identity while being significantly better than the existing website.

Before recording the new videos, review the entire existing website and implement the following improvements.

## 2. REQUIRED WEBSITE IMPROVEMENTS

### Branding and design

- Restore the official Schepenkring red branding.
- Determine the correct colours from the existing website and official branding assets.
- Make the logo more prominent.
- Use red consistently for primary buttons, selected items and important accents.
- Use white, neutral colours and dark blue where appropriate.
- Reduce unnecessary cards, borders, shadows and decorative elements.
- Improve typography, spacing and visual hierarchy.
- Use relevant, high-quality maritime photographs.
- Make all pages feel like one professional website.
- Ensure the website is immediately recognisable as Schepenkring.

Do not copy the outdated design. Preserve the identity and improve the presentation.

### Navigation

Use the following main navigation structure as a starting point:

**Botenaanbod | Boot kopen | Boot verkopen | Diensten | Vestigingen | Contact**

- Reduce unnecessary menu items.
- Simplify dropdowns and megamenus.
- Remove repeated navigation links.
- Keep existing information accessible through logical submenus.
- Make yacht search and contact actions easy to find.
- Improve mobile navigation.
- Keep the four-language selector easily accessible.

A first-time visitor should immediately understand where to go.

### Homepage and information pages

- Clearly explain what Schepenkring does above the fold.
- Provide direct routes to buying and selling.
- Make yacht search immediately accessible.
- Reduce competing calls to action.
- Present existing company advantages clearly.
- Improve service and location presentation.
- Avoid long sections containing generic marketing text.
- Use relevant images for each service.
- Improve headings, paragraph widths and readability.
- Make the footer complete but organised.
- Ensure every information page has a clear next action.

Review every existing unique information page, not just the homepage.

### Content migration

The existing Schepenkring website is our primary content source.

Existing information should be retained unless it is demonstrably outdated, contradictory, duplicated or intentionally replaced.

The existing 12,000+ sold boats claim may be retained if it appears on the original website.

Do not invent new statistics, certifications, services, opening hours, guarantees, prices, reviews or commercial promises.

AI may improve existing content but must not invent company facts.

Create a page comparison checklist containing:

- Existing page and URL.
- Corresponding new page.
- Content migration status.
- Missing information.
- Design improvements.
- Functional test status.

Every existing unique information page must be accounted for.

### Locations and map

The locations page needs significant improvement.

- Create a large, professional map.
- Display all seven locations, subject to verification against existing data.
- Use red Schepenkring markers.
- Synchronise the location list and map.
- Clearly highlight the selected location.
- Display a location photograph, address, telephone and email.
- Show opening hours where available.
- Add a direct directions button.
- Add a button to view yachts from that location.
- Add location-specific contact functionality.
- Ensure excellent mobile usability.

Prefer reusing our existing Google Maps/Places integration if suitable. The final implementation must use existing Locations data and must not hardcode a separate location database.

### Yacht inventory and customer journeys

- Make filtering and sorting easy.
- Display clear prices and availability.
- Show active filters and result counts.
- Make filters easy to remove.
- Preserve search state when returning from a yacht.
- Improve yacht photographs and galleries.
- Display specifications clearly.
- Show the responsible brokerage location.
- Provide brochure downloads where available.
- Make enquiries and viewing requests easy.
- Keep sales and contact forms short.
- Do not require unnecessary customer registration.

## 3. VIDEO A — EXISTING VS NEW WEBSITE

**Objective:** Prove that the new website is more professional, recognisable, complete and easier to use.

### Recording setup

Open two browser windows side by side:

LEFT: Existing schepenkring.nl website.

RIGHT: New Schepenkring staging website.

Record at normal speed with both URLs visible. Temporarily maximise either browser when content becomes too small to read.

### What to demonstrate for EVERY unique information page

1. Open the existing page and corresponding new page.
2. Start at the top of both pages.
3. Compare branding, headings and layout.
4. Scroll slowly through corresponding sections.
5. Compare texts, photographs, services and company information.
6. Demonstrate that important information has been retained.
7. Compare buttons, navigation and contact actions.
8. Explain what has improved.
9. Identify intentional changes or missing information.
10. Show the corresponding entry in the page comparison checklist.

Cover the homepage, buying, selling, Jachtexperts, valuations, transport, sales harbours, services, all locations, contact, FAQs, legal pages and every other unique existing information page.

Show representative yacht inventory and detail pages. Hundreds of individual yacht URLs can be validated through Frank's automated migration checks.

### Mobile demonstration

Show both websites on a mobile viewport and compare:

- Homepage and navigation.
- Yacht search and filters.
- Yacht details.
- Selling page.
- Locations and map.
- Contact forms.

Show that the new website has no overlapping elements, unreadable content or horizontal scrolling.

### Required conclusion per page

Briefly explain:

- What was retained?
- What was improved?
- What changed intentionally?
- What is still missing?

Do not just scroll through pages. We need to understand and verify the improvements.

## 4. VIDEO B — REAL CUSTOMER JOURNEYS

**Objective:** Prove that the website actually works from a customer's perspective.

Use a logged-out browser and identifiable test records. Perform complete workflows without skipping important steps.

### Test 1 — Find and enquire about a yacht

1. Start on the homepage.
2. Open Botenaanbod.
3. Select motor yachts.
4. Apply price and another relevant filter.
5. Show that the results match the filters.
6. Change sorting and remove a filter.
7. Open a yacht.
8. Browse its photographs and specifications.
9. Verify price, availability and brokerage location.
10. Download and open the brochure where available.
11. Return to the results and verify that filters are preserved.
12. Open the yacht again and submit a viewing request.
13. Show the confirmation.
14. Open the Schepenkring CRM.
15. Locate the exact newly created enquiry.
16. Verify customer details, yacht and location.
17. Verify the configured notification was actually received.

A successful frontend message is not sufficient evidence.

### Test 2 — Sell a yacht

Start again from the homepage.

1. Find Boot verkopen without using a direct URL.
2. Show the advantages and sales process.
3. Open the sales advice form.
4. Submit incomplete or invalid information.
5. Demonstrate clear validation.
6. Complete and submit valid test information.
7. Show the customer confirmation.
8. Locate the exact enquiry in the CRM.
9. Verify the correct information and responsible location.
10. Verify the notification and available follow-up action.

The process must be easy without unnecessary registration.

### Test 3 — Locations and map

1. Open Vestigingen.
2. Show all existing locations and markers.
3. Select Schepenkring Roermond from the list.
4. Show the corresponding selected map marker.
5. Select another location directly on the map.
6. Show the synchronised location information.
7. Open a location detail page.
8. Verify its photograph and contact information.
9. Open the directions functionality.
10. Verify the correct destination.
11. Open yachts from this location.
12. Verify that only relevant yachts are displayed.
13. Submit a location-specific enquiry.
14. Verify the CRM record and correct assignment.
15. Repeat the main map interactions on mobile.

### Test 4 — Reliability and error handling

Demonstrate:

- Required field validation.
- Invalid email validation.
- Empty yacht search results.
- Resetting filters.
- Loading indicators.
- Prevention of accidental duplicate submissions.
- Clear error messages when a request fails.
- Successful retry without unnecessary duplicate records.
- Missing optional images or information.

Use controlled test scenarios, not real customer data.

### Test 5 — Four languages

Switch between NL, EN, DE and FR.

Show the homepage, information pages, yacht details, locations and contact forms.

Check translated navigation, buttons, headings, validation messages and confirmations.

Repeat the main customer journey on mobile.

## 5. VIDEO C — INLINE CMS, AI AND CONTENT MANAGEMENT

**Objective:** Prove that the customer can independently maintain their website without developer assistance.

Improve and reuse the existing Inline CMS. Do not build another complicated CMS or pagebuilder.

### Test 1 — Edit text directly

Open the Jachtexperts page as an authorised administrator.

1. Show the original public content.
2. Activate editing mode.
3. Select an existing paragraph.
4. Change one sentence and an H2 heading.
5. Demonstrate bold, lists and links.
6. Save as a draft.
7. Exit and reopen the editor.
8. Verify that changes have been retained.
9. Open the page in a separate logged-out browser.
10. Verify that unpublished changes are not publicly visible.

The customer must not need HTML or technical knowledge.

### Test 2 — ChatGPT writing functionality

1. Select an existing paragraph.
2. Click Improve with ChatGPT.
3. Generate an improved version.
4. Show the original and suggested text.
5. Reject a suggestion.
6. Generate or manually adjust another suggestion.
7. Accept the approved version.
8. Save it as a draft.

AI suggestions must never be published automatically or introduce unsupported company facts.

### Test 3 — Image management

1. Select an existing image.
2. Upload a replacement.
3. Adjust its crop.
4. Edit alternative text.
5. Show desktop and mobile previews.
6. Save the changes.
7. Reopen the editor.
8. Verify that the image and settings are retained.

### Test 4 — Four-language content management

1. Edit the Dutch text.
2. Switch to English.
3. Generate an AI translation proposal.
4. Review and manually improve it.
5. Save the approved translation.
6. Repeat for German and French.
7. Verify that each language can be edited independently.
8. Verify that changing one language does not overwrite another.

### Test 5 — Preview and publish

1. Open the preview.
2. Show the changed text, heading and image.
3. Preview the translations.
4. Publish the approved changes.
5. Open the public page in a separate logged-out browser.
6. Refresh the browser.
7. Verify the actual published result.
8. Check all four languages.

### Test 6 — Version history and rollback

1. Open the version history.
2. Select the previous version.
3. Restore and publish it where required.
4. Refresh the public page.
5. Verify the original text and image are restored.
6. Confirm unrelated content has not changed.

### Test 7 — Other editable components

Demonstrate the actual editing and saving of:

- Homepage headings and paragraphs.
- Service cards.
- CTA labels and links.
- Location photographs.
- Location descriptions.
- FAQs.
- Permitted footer content.
- SEO titles and descriptions.
- Image alternative text.

Do not just show that an edit button exists. Make an actual change and verify the result.

### Test 8 — Permissions and deployment isolation

Demonstrate that:

- Authorised administrators can manage permitted content.
- Visitors cannot access editing functionality.
- Unauthorised API requests are rejected.
- Drafts are not publicly visible.
- Schepenkring changes do not modify NauticSecure.
- Version history and audit information are correctly recorded.

## 6. COORDINATION WITH FRANK

Frank will separately provide Video D covering SEO, GEO and URL migration.

Blessing must provide the page comparison checklist and coordinate any missing pages, URL changes, metadata, translations, crawlability or frontend performance issues with Frank.

Do not consider the website production-ready until both visual and technical migration checks have passed.

## 7. MANDATORY RECORDING INSTRUCTIONS

- Three separate MP4 videos: A, B and C.
- Record at normal speed, 1×.
- Full HD or higher.
- Keep URLs visible.
- Make text readable.
- Explain every test and its expected result.
- Do not skip important intermediate steps.
- Show actual frontend and backend results.
- Use identifiable test records.
- Protect credentials and customer information.
- Clearly identify failed tests.
- Fix failures and demonstrate the corrected behaviour.
- Use chapters or timestamps for easier review.
- No artificial maximum video duration.

At the end of each video, show the completed test checklist with Passed, Failed or Blocked status.

## 8. FINAL ACCEPTANCE CRITERIA

- [ ] Official red Schepenkring branding restored.
- [ ] Navigation significantly simplified.
- [ ] Homepage and information pages improved.
- [ ] All existing unique pages accounted for.
- [ ] Existing content retained and unsupported claims removed.
- [ ] Locations map significantly improved.
- [ ] Yacht search, filters and details verified.
- [ ] Enquiries and actual CRM registration verified.
- [ ] Notifications and location assignment verified.
- [ ] Desktop and mobile journeys verified.
- [ ] Four languages verified.
- [ ] Inline CMS editing and image management verified.
- [ ] ChatGPT and translations verified.
- [ ] Drafts, publishing and rollback verified.
- [ ] Permissions and deployment isolation verified.
- [ ] No regressions in shared NauticSecure functionality.
- [ ] Three complete acceptance videos delivered.
- [ ] Remaining issues and dependencies documented.

## FINAL EXPECTATION

Please improve the website first, test everything thoroughly and only then record the acceptance videos.

I do not want another accelerated walkthrough showing how many pages have been built.

I want to see a recognisable, professional Schepenkring website that is easier to use than the existing website, preserves valuable content and allows the customer to manage it independently.

The recordings must provide sufficient evidence to make a proper customer acceptance decision without repeatedly requesting additional demonstrations.

### 2026-12-02T19:08 · pysavego · comment 6b106cb1690581ce916a8c79

@roermond1
[https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b106c8e7a0413512f2fdeb0/download/schepenkring-website-walkthrough-9mb.mp4](https://trello.com/1/cards/6afcceb03add7370be5fa17e/attachments/6b106c8e7a0413512f2fdeb0/download/schepenkring-website-walkthrough-9mb.mp4 "‌")


Schepenkring website: walkthrough video attached (3:49, played at 2× speed).

The new Schepenkring site runs on the same platform as NauticSecure, with its own logo, colours, texts and photos:

- Modern design with mega menus, search on the home page, current boats for sale and category tiles
- All [http://schepenkring.nl](http://schepenkring.nl "smartCard-inline")  pages: buying, selling, valuation, the free-berth action and the services
- The 7 branches on a map, each with its own page (address, opening hours, brokers, photos)
- Contact form that lands directly in the inbox
- Login and account creation from the menu
- Fully in NL, EN, DE and FR, and all texts and photos editable per language
- Old [http://schepenkring.nl](http://schepenkring.nl "smartCard-inline")  links redirect to the new pages

### 2026-11-19T14:43 · Oluwasola Peter · comment 6aff0b2fab92f7760a1e645a

## NS2 code gaps

**The shared Laravel architecture is already in the NS2 roadmap.** The code supports separate deployment IDs, brand settings, and session boundaries. Schepenkring needs its own frontend and isolated API deployment using the shared Laravel code. [Original NS2 scope (line 7)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/docs/scope/introduction.md:7)

1. **P0 — Separate Hostinger deployment.** The runbook specifies separate databases, app keys, cookies, file storage, caches, workers, credentials, and backups. I found no verified Schepenkring staging deployment in the reviewed material. **Frank** should confirm the deployment design and demonstrate isolation on Hostinger before implementation proceeds. [Deployment runbook (line 35)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/docs/progress/task-01-runbook.md:35)
2. **P0 — Independent Schepenkring frontend.** The existing Next.js project has NauticSecure-specific metadata and API configuration. Laravel recognizes Schepenkring, but its navigation and feature settings are empty. **Hassan** needs a separate project, build, deployment, and visual identity using the approved branding. Prepare the homepage, search results, and yacht detail designs for desktop and mobile approval before building the full site. [Frontend layout (line 8)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-frontend/app/layout.tsx:8) · [API proxy (line 55)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-frontend/next.config.ts:55) · [Brand configuration (line 82)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/config/platform.php:82)
3. **P0 — Public brokerage offices and inquiry routing.** NS2 has internal locations, permissions, and branch mail. The public listing API exposes a location, and the location directory requires authentication. **Frank and Hassan** need a public office directory, approved office contact details on listings, office-specific listing pages and filters, and tests proving that inquiries and viewing requests reach the correct office. The live site lists seven offices. [Directory routes (line 79)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/routes/api.php:79) · [Public listing response (line 133)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/app/Services/Yachts/PublicListings.php:133) · [Live office directory](https://www.schepenkring.nl/vestigingen/ "‌")
4. **P0 — Legacy content and SEO migration.** The importer preserves legacy IDs and source URLs, but brings yachts in as private drafts and does not publish the sold archive. Canonicals, structured data, and a yacht sitemap already exist. **Frank and Hassan** need a reviewed migration for live and sold listings, offices, media, and CMS content, plus a tested permanent redirect map and sitemap coverage for content pages. A full legacy inventory is still required. [Legacy importer (line 25)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/app/Services/Legacy/LegacyImporter.php:25) · [Sitemap (line 6)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-frontend/app/sitemap.ts:6) · [Example live yacht URL](https://www.schepenkring.nl/aanbod-boten/71/g2-classic-ned-35/ "‌")
5. **P1 — Search and saved-search notifications.** The API supports text search, type, make, region, price, length, year, sorting, pagination, and saved searches. Missing are dedicated office, material, draft, model, and sold-only filters. I found saved-search CRUD but no matching and delivery job for the new-listing and price-drop emails the current Schepenkring site offers. **Frank and Hassan** should close those gaps and confirm how the existing subscription flow handles accounts and consent before migrating it. [Search filters (line 28)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/app/Services/Yachts/PublicListings.php:28) · [Saved-search routes (line 69)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/routes/api/yachts.php:69) · [Live search](https://www.schepenkring.nl/aanbod-boten/ "‌")
6. **P1 — Yacht detail and viewing requests.** The API already provides photos, specifications, pricing, status, brochure downloads, inquiries, and offers. **Hassan** needs to wire these into the new detail page. **Frank** needs to define the related-yachts response and confirm whether public viewing requests should use the inquiry workflow or a dedicated endpoint. The existing appointment-request API requires a session. [Public listing routes (line 8)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/routes/api/yachts-public.php:8) · [Inquiry routes (line 68)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/routes/api.php:68) · [Calendar routes (line 17)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/routes/api/calendar.php:17)
7. **P1 — CMS and brand-specific features.** CMS, media, forms, KYC, inbox, and workflow code can be reused. Schepenkring still needs its own asset library, navigation, page content, administrative permissions, and feature configuration. **Frank and Hassan** should verify that NauticSecure’s harbour module and Schepenkring’s brokerage-office features are exposed only where intended. [CMS and media routes (line 51)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/routes/api.php:51) · [Brand configuration (line 82)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/config/platform.php:82)
8. **P0 before launch — Acceptance and rollback.** Local backend checks and isolation rehearsals exist. Hosted acceptance still needs to prove separation of accounts, records, CMS content, files, notifications, and workers. **Frank and Hassan** should also verify redirects, mobile and desktop journeys, accessibility, performance, NauticSecure regressions, and an independent Schepenkring rollback. **Peter** then performs independent acceptance before the owner approves the live cutover. [NS2 tracker (line 9)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/docs/TRACKER.md:9) · [Release runbook (line 113)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/docs/progress/task-01-runbook.md:113)

**APIs available in the reviewed code** include bootstrap, public CMS and media, listing search and detail, filters, sitemap, brochure, inquiries, offers, seller intake, authentication, favorites, saved searches, and calendar. Availability on a Schepenkring host still needs verification. [API routes (line 50)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/routes/api.php:50) · [Listing routes (line 8)](/Users/mac/martijns/nauticsecurev2/nauticsecure2-backend/routes/api/yachts-public.php:8)

**Start with Frank’s deployment confirmation.** The legacy-site inventory, three approval designs, and office API work can then proceed within NS2. The current Schepenkring site stays live through staging acceptance and cutover approval.

I reviewed the local source and sampled the public sites. No code or deployment changes were made.
