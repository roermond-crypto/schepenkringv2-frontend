# Public pages and languages

Updated 2026-11-26.

The public header, footer and mobile menu have checked-in Dutch, English and German navigation. Essential links remain visible if bootstrap navigation is empty or the API is offline. Published CMS links extend the default navigation; login and registration aliases are deduplicated.

Open `/nl/pages`, `/en/pages` or `/de/pages` for the page directory. It includes public pages, account entry and recovery, seller intake, legal pages and the existing workspace entry points. Workspace authentication and permission checks still apply.

The language picker keeps the corresponding public/account page instead of returning to the homepage. Resource details and other private flows without a translated route retain their existing valid URL. Query strings containing account tokens are not copied between languages.

German login, registration, email verification, password recovery/reset and invitation forms are translated. Missing English account-help and seller entry routes use the existing components. German seller intake uses its existing German translations. German page chrome now requests the German bootstrap instead of reusing the Dutch layout.

Translation limits: existing marketing pages, catalogue and published legal content can still use Dutch fallback content. Public pages label incomplete translations. Workspace screens are currently Dutch and English; the German directory links explicitly to the English workspace. No protected admin data or resource-specific routes are exposed in the public directory.

## Verification

With the frontend running at `http://127.0.0.1:3000`:

```powershell
npx tsc --noEmit --incremental false --project tsconfig.navigation.json
node scripts/check-public-navigation.mjs
```

Both passed. The browser check covers the directory in all three languages, account/help link visibility, page-preserving language switching, German registration fields and all three mobile menus with the client API unavailable. The tested 390px layouts have no horizontal overflow. HTTP checks also returned 200 for the homepages, directories, German sign-in/registration/catalogue/legal entry, English password recovery/contact and German FAQ. Authentication submission and provider delivery were not part of these navigation checks.
