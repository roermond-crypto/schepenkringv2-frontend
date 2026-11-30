import { createServer } from "node:http";
import { capture } from "../marketplace-gaps-data.mjs";
const server = createServer((request, response) => {
  response.setHeader("Content-Type", "application/json");
  if (request.url?.startsWith("/api/v1/public/listings/test-boat")) return response.end(JSON.stringify({ data: { ...capture("public-listing-detail").data, slug: "test-boat", status: "published" } }));
  response.end(JSON.stringify({ data: null }));
});
server.listen(4424, "127.0.0.1");
