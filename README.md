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
