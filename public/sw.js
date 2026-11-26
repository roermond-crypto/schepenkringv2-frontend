// Imported build marker makes every deployment discoverable as a worker update.
importScripts("/pwa-version.js");

const offlinePage = `<!doctype html>
<html lang="nl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Geen internetverbinding</title>
<main>
  <h1>Je bent offline</h1>
  <p>Controleer je verbinding en laad deze pagina opnieuw.</p>
  <p lang="en">You are offline. Check your connection and reload this page.</p>
  <p><a href="/nl">Naar de startpagina / Go to homepage</a></p>
</main>
</html>`;

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.mode !== "navigate" || url.origin !== self.location.origin) return;

  // Only known public landing pages receive the generic fallback. API, media, portal and
  // admin requests are never intercepted. No responses are written to Cache Storage.
  if (url.search || !["/", "/nl"].includes(url.pathname)) return;

  event.respondWith(fetch(request, { cache: "no-store" }).catch(() => new Response(offlinePage, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; base-uri 'none'; form-action 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  })));
});
