import { NextResponse, type NextRequest } from "next/server";

/**
 * Public yacht detail pages render through React, which cannot set an HTTP status other than 200/404.
 * A withdrawn advert must answer 410 Gone (as the listings API does), so search engines drop it while
 * visitors still see the "withdrawn" page with alternatives. This proxy asks the API for the listing
 * status (HEAD, no body) and passes the page through with that status. Unknown yachts already return a
 * real 404 from the page itself (notFound() before any streaming starts).
 */
export async function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/").filter(Boolean).at(-1) ?? "";
  if (slug.length > 191 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return NextResponse.next();
  const origin = process.env.NAUTICSECURE_API_ORIGIN ?? (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : undefined);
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
  // Detail pages only: /{locale}/jachten/{slug} and the Dutch canonical /nl/yachts/{make}/{model}/{year}/{slug}.
  matcher: ["/:locale(nl|en|de|fr)/jachten/:slug", "/nl/yachts/:make/:model/:year/:slug"],
};
