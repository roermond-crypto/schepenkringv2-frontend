import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { card as sourceCard, detail as sourceDetail } from "./marketplace-gaps-data.mjs";
const card = { ...sourceCard, hero_image: { ...sourceCard.hero_image, url: "/images/sell-a-boat.webp" } };
const detail = { ...sourceDetail, images: sourceDetail.images.map(image => ({ ...image, url: "/images/sell-a-boat.webp" })) };
const canonicalSlug = "blue-wave-p9q4";
const canonicalPath = "/nl/yachts/bavaria/cruiser-37/2018/" + canonicalSlug;
createServer((req, res) => {
  const { pathname, searchParams } = new URL(req.url, "http://127.0.0.1");
  const send = (status, json) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(json));
  if (pathname === "/ready") return send(200, {});
  if (pathname === "/api/v1/bootstrap") return send(200, { data: { brand: {}, features: [], navigation: [] } });
  if (pathname === "/api/v1/public/listings/filters") return send(200, { data: { make: [{value:"Smelne",count:1}], location: [{value:"Rotterdam",count:1}], vessel_type: [{value:"motor_yacht",count:1}], price: [{currency:"EUR"}] } });
  if (pathname === "/api/v1/public/listings") {
    if (searchParams.get("q") === "error") return send(503, {});
    return send(200, { data: searchParams.get("q") === "empty" ? [] : [card], meta: searchParams.has("cursor") ? {prev_cursor:"first"} : {next_cursor:"next"} });
  }
  if (pathname === "/api/v1/public/listings/" + card.slug) return send(200, { data: detail });
  if (pathname === "/api/v1/public/listings/" + canonicalSlug) return send(200, { data: { ...detail, slug: canonicalSlug, seo: { ...detail.seo, canonical_url: "https://example.test" + canonicalPath } } });
  if (pathname.startsWith("/api/v1/public/media/")) return res.writeHead(200, {"Content-Type":"image/webp"}).end(readFileSync(new URL("./public/images/sell-a-boat.webp", import.meta.url)));
  return send(404, { error: { code: "NOT_FOUND", message: "Not found" } });
}).listen(4456, "127.0.0.1");
