// Stand-in for the Laravel public API used by sk-site.spec.ts (server-side reads of the Schepenkring site cannot be
// intercepted in the browser). Shapes follow docs/api/openapi.json 0.65.0: /public/offices, /public/listings?office=,
// /public/listings/filters and /public/listings/legacy-redirect (PublicListingController::legacyRedirect).
// GET /__log returns every request path it served, so a test can prove which reads the site made.
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? 4432);
const LELYSTAD_ID = "01JSK7E1Y5TAD0000000000000";
const log = [];

const office = {
  id: LELYSTAD_ID, slug: "jachtmakelaardij-lelystad", name: "Schepenkring Lelystad",
  address: { street: "Houtribhoek 3", postcode: "8243 RW", city: "Lelystad", region: "Flevoland", country: "NL" },
  phone: "+31 320 260 000", email: "lelystad@schepenkring.nl", coordinates: { lat: 52.5, lng: 5.42 },
  opening_hours: {}, opening_hours_note: {}, photo: null, listing_count: 2,
};
const card = (slug, title) => ({ id: slug, slug, title, status: "for_sale", make: "Linssen", model: "Grand Sturdy", vessel_type: "motor_yacht", build_year: 2008, loa_cm: 1200, asking_price_minor: 19500000, currency: "EUR", location: "Lelystad", hero_image: null });
const legacy = {
  "/aanbod-boten/motorjachten/linssen-grand-sturdy-40": { status: 301, canonical: "https://www.schepenkring.nl/nl/yachts/linssen/grand-sturdy-40/2008/linssen-grand-sturdy-40-ab12" },
  "/aanbod-boten/zeiljachten/verkochte-hallberg-rassy": { status: 410 },
  "/aanbod-boten/motorjachten/vreemde-host": { status: 301, canonical: "https://evil.example/phish" },
};

const json = (res, status, body, headers = {}) => { res.writeHead(status, { "Content-Type": "application/json", ...headers }); res.end(JSON.stringify(body)); };

createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const path = url.pathname.replace(/^\/api\/v1/, "");
  if (url.pathname === "/health") return json(res, 200, { ok: true });
  if (url.pathname === "/__log") return json(res, 200, { data: log });
  log.push(path + url.search);
  if (path === "/public/offices") return json(res, 200, { data: [office] });
  if (path === "/public/offices/jachtmakelaardij-lelystad") return json(res, 200, { data: { ...office, description: {}, contacts: [] } });
  if (path === "/public/listings/legacy-redirect") {
    const hit = legacy[url.searchParams.get("url") ?? ""];
    if (!hit) return json(res, 404, { error: { code: "NOT_FOUND", message: "Not found." } });
    if (hit.status === 410) return json(res, 410, { error: { code: "LISTING_WITHDRAWN", message: "This advertisement has been withdrawn.", details: {} } });
    return json(res, 301, { data: { redirect_to: hit.canonical.split("/").pop(), canonical_url: hit.canonical } }, { Location: hit.canonical });
  }
  if (path === "/public/listings/filters") {
    // The town facet the old frontend matched office pages against: an unbound office (Heeg) must never use it.
    return json(res, 200, { data: { vessel_type: [{ value: "motor_yacht", count: 7 }], make: [], location: [{ value: "Heeg", count: 5 }, { value: "Lelystad", count: 9 }], price: [], office: [{ value: office.slug, id: office.id, name: office.name, count: 2 }] } });
  }
  if (path === "/public/listings" && url.searchParams.get("office") === office.slug) {
    return json(res, 200, { data: [card("linssen-grand-sturdy-40-ab12", "Linssen Grand Sturdy 40"), card("linssen-grand-sturdy-35-cd34", "Linssen Grand Sturdy 35")], meta: { total: 2, per_page: 8, last_page: 1, next_cursor: null, prev_cursor: null } });
  }
  if (path === "/public/listings") return json(res, 200, { data: [], meta: { total: 0, per_page: 24, last_page: 1, next_cursor: null, prev_cursor: null } });
  // Everything else (CMS, bootstrap, …) is "API unavailable", which the site already handles with its reviewed content.
  return json(res, 503, { error: { code: "UNAVAILABLE", message: "Not part of this fixture." } });
}).listen(port, "127.0.0.1");
