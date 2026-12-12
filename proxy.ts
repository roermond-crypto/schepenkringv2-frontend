import { NextResponse, type NextRequest } from "next/server";

const apiOrigin = () => process.env.NAUTICSECURE_API_ORIGIN ?? (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : undefined);
/** Only this site's own public yacht pages are valid targets for a historical advert (never an open redirect). */
const yachtPage = /^\/(nl|en|de|fr)\/(jachten\/[a-z0-9]+(-[a-z0-9]+)*|yachts\/[a-z0-9-]+\/[a-z0-9-]+\/\d{4}\/[a-z0-9]+(-[a-z0-9]+)*)$/;

/** A proxy rewrite cannot carry a 410 status, so a withdrawn historical advert gets this small page of its own. */
const gonePage = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Advertentie verwijderd | Schepenkring</title>
<style>body{margin:0;font:17px/1.6 Inter,system-ui,sans-serif;color:#0d1b2a;background:#eef4fa}main{max-width:560px;margin:12vh auto;padding:32px;background:#fff;border-radius:24px}h1{font-size:28px;line-height:1.2;margin:0 0 12px;color:#0e2c4a}a{display:inline-block;margin-top:16px;padding:12px 22px;border-radius:999px;background:#0e2c4a;color:#fff;text-decoration:none}</style></head>
<body><main><h1>Deze advertentie is niet meer beschikbaar</h1><p>De boot is verkocht of uit de verkoop gehaald. Bekijk ons actuele aanbod.</p><a href="/nl/yachts">Bekijk alle boten</a></main></body></html>`;

/**
 * Historical schepenkring.nl advert URLs (/aanbod-boten/...) resolve one by one through the Laravel legacy redirect map
 * (GET /public/listings/legacy-redirect): a restored advert answers 301 to its own yacht page on this site, a withdrawn or
 * never-restored advert answers 410 Gone (noindex, with a link to the catalogue). A URL the map does not know
 * keeps the old site-wide 301 to the catalogue; an unreachable API gives a temporary 302, so no wrong permanent redirect
 * is cached while the resolver is down.
 */
async function legacyAdvert(request: NextRequest) {
  const catalogue = new URL("/nl/yachts", request.url);
  const origin = apiOrigin();
  if (!origin) return NextResponse.redirect(catalogue, 302);
  try {
    const lookup = new URL("/api/v1/public/listings/legacy-redirect", origin);
    lookup.searchParams.set("url", request.nextUrl.pathname);
    const response = await fetch(lookup, { headers: { Accept: "application/json" }, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(2500) });
    if (response.status === 301) {
      const body = await response.json().catch(() => undefined) as { data?: { canonical_url?: string } } | undefined;
      const target = body?.data?.canonical_url ?? response.headers.get("location") ?? "";
      const path = target ? new URL(target, catalogue).pathname : "";
      if (yachtPage.test(path)) return NextResponse.redirect(new URL(path, request.url), { status: 301, headers: { "Cache-Control": "public, max-age=300" } });
      return NextResponse.redirect(catalogue, 302);
    }
    if (response.status === 410) return new NextResponse(gonePage, { status: 410, headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "public, max-age=300" } });
    if (response.status === 404) return NextResponse.redirect(catalogue, 301);
  } catch { /* Resolver unreachable: temporary redirect below. */ }
  return NextResponse.redirect(catalogue, 302);
}

/**
 * Public yacht detail pages render through React, which cannot set an HTTP status other than 200/404.
 * A withdrawn advert must answer 410 Gone (as the listings API does), so search engines drop it while
 * visitors still see the "withdrawn" page with alternatives. This proxy asks the API for the listing
 * status (HEAD, no body) and passes the page through with that status. Unknown yachts already return a
 * real 404 from the page itself (notFound() before any streaming starts).
 */
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/aanbod-boten/")) return legacyAdvert(request);
  const slug = request.nextUrl.pathname.split("/").filter(Boolean).at(-1) ?? "";
  if (slug.length > 191 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return NextResponse.next();
  const origin = apiOrigin();
  if (!origin) return NextResponse.next();
  try {
    const response = await fetch(new URL("/api/v1/public/listings/" + encodeURIComponent(slug), origin), {
      method: "HEAD", headers: { Accept: "application/json" }, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(1500),
    });
    if (response.status === 410) return NextResponse.next({ status: 410, headers: { "X-Robots-Tag": "noindex" } });
  } catch { /* The page itself handles an unreachable API. */ }
  return NextResponse.next();
}

export const config = {
  // Detail pages only: /{locale}/jachten/{slug} and the Dutch canonical /nl/yachts/{make}/{model}/{year}/{slug};
  // plus the historical advert URLs of the old site.
  matcher: ["/:locale(nl|en|de|fr)/jachten/:slug", "/nl/yachts/:make/:model/:year/:slug", "/aanbod-boten/:path+"],
};
