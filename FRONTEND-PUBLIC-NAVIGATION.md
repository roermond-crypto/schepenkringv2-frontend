# Public pages and languages

Updated 2026-11-26.

The public navigation follows the live site's existing structure. The main menu contains selling and buying; account actions retain login and registration. Footer quick links contain buying, selling, yachts, marinas, FAQ and contact, alongside the existing legal and contact sections. Dutch, English and German language choices remain available. Published CMS navigation keeps its labels and order, with essential existing routes available when the API is offline. Login and registration aliases are deduplicated.

The added `/nl/pages`, `/en/pages` and `/de/pages` directories and their shared component/styles have been removed at the user's request. Account screens link back to the homepage. No new content pages are introduced. Existing public pages, account flows, seller intake, legal pages and protected workspace routes remain in place.

Seller signup (`/:locale/signup/seller`) displays the existing website header and footer in Dutch, English and German. Login and buyer registration retain their standalone account layout. Header account links continue to follow the current session state.

Seller signup uses the scoped `.seller-modern` presentation with updated cards, form fields and a contact section in the photo-intake flow. The internal language dropdown is removed on seller signup in all three locales; the website language picker controls the page language. Cached draft data no longer overrides the selected page language on these routes. The Dutch quick-start flow keeps its stored contact language in its submission data while hiding its preference selector on seller signup. Other intake routes keep their existing controls.

The language picker keeps the corresponding public/account page instead of returning to the homepage. Resource details and other private flows without a translated route retain their existing valid URL. Query strings containing account tokens are not copied between languages.

German login, registration, email verification, password recovery/reset and invitation forms are translated. Missing English account-help and seller entry routes use the existing components. German seller intake uses its existing German translations. German page chrome now requests the German bootstrap instead of reusing the Dutch layout.

Translation limits: existing marketing pages, catalogue and published legal content can still use Dutch fallback content. Public pages label incomplete translations. Workspace screens are currently Dutch and English; German authentication uses the existing English workspace after login.

## Verification

With the frontend running at `http://127.0.0.1:3000`:

```powershell
npx tsc --noEmit --incremental false --project tsconfig.navigation.json
node scripts/check-public-navigation.mjs
```

Both commands passed after the restoration. The browser check covers the original header/footer structure in all three languages, absence of directory links and 404 responses for the removed directories, page-preserving language switching, German registration fields, and all three mobile menus with the client API unavailable. It also checks for horizontal overflow at 390px. HTTP checks returned 200 for buying, selling, yachts, marinas, FAQ, contact, login and registration in Dutch, English and German (24 routes). Authentication submission and provider delivery are outside these navigation checks.

## Session-aware controls

Public pages share one `/me` session check for the header, account forms and inline CMS. Login and registration links remain hidden while the initial session check runs; signed-in users see a Dashboard link instead on desktop and mobile. Visiting login or registration while signed in shows an existing-session message and Dashboard link instead of authentication forms. Verification, password recovery and invitation flows remain available when explicitly needed. Session changes refresh on navigation, window focus, reconnection, the existing session broadcast channel and the periodic check.

The Inline CMS toolbar requires the platform `super_admin` role, an active platform context, and `pages.view` plus `pages.update`. Its Edit and View buttons are translated into Dutch, English and German. Edit enables field editing; View exits the editor/private preview and shows the published page. Returning to View retains the existing unsaved-change confirmation and is disabled while an editor request is busy. Existing backend authorization still validates reads and writes.

Run `node scripts/check-public-session.mjs` with the local frontend running. It uses intercepted session responses to test guests, buyers, platform Super Admins, missing capabilities, scoped contexts, Edit/View interactions, sign-out broadcasts, signed-in login/registration pages and mobile account navigation. This verifies frontend behavior without modifying real accounts or CMS content.

## Login and registration design

The login and registration templates use a responsive navy/teal layout with an inset yacht image, a white form card, two account-mode tabs with an active state, larger form fields, a password recovery link and a registration password-length hint. Styling is scoped to `.ns-auth-modern`, which is applied to login and registration. Existing recovery, verification and invitation templates retain their previous layout. The update adds no routes and preserves session handling and authentication endpoints.

Visual QA inspected desktop login/registration and mobile registration screenshots. Browser checks passed for all three languages, mobile overflow, the password-visibility toggle, mocked login-to-MFA and registration-to-email-verification transitions. The public-session regression check also passed. No real login or account creation was performed by these design checks. Screenshots are in the ignored `test-results/modern-*-desktop.png` and `test-results/modern-*-mobile.png` files.
