# NS2 Task 01 frontend audit

## English admin design follow-up

The supplied admin account reached the live English Admin Overview. Read-only navigation confirmed ten sidebar views and nine additional pages linked from Quick access, counting the overview among the sidebar views. The local previews are available from `/en/auth` and `/en/dashboard/admin`. They use the observed shell and route names with fictional records. Sample edits are held in page state and reset on reload. Live account credentials, sessions, and dashboard records are excluded from the local templates. Other roles remain outside this audit.

## Original public-site audit

The implementation notes and local screenshots below describe the parity pass. The subsequent design revision restored the modern layout and full-width carousel while retaining the NauticSecure logo, palette, and public content sections. The first slide uses the aerial yacht photo from the modern design.

This checkout is a local Next.js frontend. The public NauticSecure website served as the design and route reference. The foundation changes apply to the local frontend. Production remains the source for sign-in, authenticated sessions, and the assistant.

Local stack verified with Node.js 24.21.0, npm 11.19.0, Next.js 16.4.6, React 19.3.1, and TypeScript 5.9.3.

## Existing, reuse, fix, missing, later

| Existing | Reuse | Fix in this checkout | Missing or unknown | Later work and owner |
| --- | --- | --- | --- | --- |
| Dutch public header, wordmark, navy and teal styling, split hero | Original header PNG and locale icon, Geist, Inter and Playfair Display assets, and original marketing photography | Restore live-style navigation, replace the prototype slider with the split hero, and share the hero across homepage, buyer and seller pages | Full page visual sign-off, footer and consent parity, additional locales, and the install flow | Hassan compares the remaining templates to the live baseline with the design approver |
| Public sign-in at `/nl/auth` and account entry points under `/nl/signup` | Existing production flows via normal links | Make sign-in available from desktop and mobile navigation | Approved test identities, session and CSRF details, logout, password reset results, and role-specific dashboards and notifications | Hassan audits with authorized accounts. Frank confirms the session and CSRF contract |
| Public NauticSecure AI Assistant opens on desktop and mobile | Existing production assistant | Link visitors to the live site for the assistant | Authenticated inbox, conversations, attachments, and chat error states | Hassan captures authorized UI. Inbox and AI implementation belongs to a later card |
| Published public yacht, harbour, contact, and FAQ URLs | Live listings, directory, and contact-form destinations | Keep local navigation to the prototype views and the existing live destinations for those workflows | The local discovery, contact, and FAQ templates still require full parity review | Hassan audits and reproduces approved templates |
| Next.js App Router, React, TypeScript, npm | Shared navigation, layout, CSS tokens and frontend components | Add the reusable public hero and retain the responsive shell | No Laravel checkout, OpenAPI document, staging API URL, or role fixtures were available | Frank supplies contracts and fixtures. Hassan implements the contract-checked frontend client and role-aware shell after verification |

## Route inventory

| Route | Local frontend behavior | Evidence |
| --- | --- | --- |
| `/`, `/nl` | Dutch homepage, shared header and footer | Live `/nl` rendered at 1440 and 390 px |
| `/nl/aankopen`, `/nl/verkopen` | Public service pages with original hero media and existing signup links | Both live routes rendered at 1440 and 390 px |
| `/nl/yachts`, `/nl/harbors` | Discovery templates with links to the live inventory and directory | Destinations appear in the live footer. Live directory content was unavailable to the audit fetch |
| `/nl/contact`, `/nl/faq` | Local contact and FAQ templates. Contact form opens on the live site | Both appear in the live footer |
| `/nl/auth` | Desktop and mobile sign-in links open the live site | Public sign-in page returned HTTP 200 at 1440 and 390 px. No form was submitted |
| `/nl/signup?role=buyer`, `/nl/signup?role=seller` | Existing live signup links | Links observed on the buying and selling pages. No accounts were created |

The live homepage uses Dutch copy and a Dutch locale indicator. Its browser title is reflected locally. Other locales and canonical or alternate metadata parity still need review.

## Frontend handoff

The observed header asset is `/_next/static/media/schepenkring-logo.ea9554b9.png` on the live site. The local copy is `public/brand/nauticsecure-logo.png`. The public palette includes `#003566`, `#001d3d`, `#08263d`, `#173f63`, `#0f6c86`, `#f2f6f8` and `#c6a46c`. The observed header is 80 px tall. The local hero uses Playfair Display italic, Inter for body text and Geist for navigation and labels.

The frontend currently makes zero calls to the proposed Laravel API. Before integrating it, confirm the published OpenAPI schema and base URL, supported credential and CSRF flow, and exact response fields for `/api/v1/bootstrap` and `/api/v1/me`. Supply scoped role and capability fixtures, authorized test accounts, and 401, 403, 422, 429 and 5xx fixtures with request IDs. The second platform's approved identity and asset set are also pending. Role and feature visibility should use the server response once available.

Production screenshots are named `live-{home,buyer,seller,login,assistant}-{1440,390}.png` in the audit evidence folder. The login screenshots are public only. The assistant was opened without submitting a prompt. Authenticated evidence and formal visual approval remain pending.

Local comparisons are named `local-{home,buyer,seller}-{1440,390}.png`. The production build passed. Chrome checked the seven local public routes at 1440, 768, 390, and 320 px. The check covered asset loading, horizontal overflow, keyboard menu operation and focus restoration, the sign-in and assistant destinations, and zero requests to the proposed API.
