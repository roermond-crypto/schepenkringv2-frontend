import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = new URL("../../nauticsecure2-backend/docs/api/types.ts", import.meta.url);
const target = new URL("../app/api-types.generated.ts", import.meta.url);
const contract = JSON.parse(readFileSync(new URL("../../nauticsecure2-backend/docs/api/openapi.json", import.meta.url), "utf8"));
const names = new Set();
function include(name) {
  if (names.has(name)) return;
  names.add(name);
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (node.$ref) include(node.$ref.split("/").at(-1));
    for (const value of Object.values(node)) visit(value);
  }
  visit(contract.components.schemas[name]);
}
include("Me"); include("Bootstrap");
const declarations = readFileSync(source, "utf8").split(/\r?\n/).filter(line => names.has(/^export type (\w+) =/.exec(line)?.[1]));
if (declarations.length !== names.size) throw new Error("Missing generated foundation schema declaration.");
const content = `// Generated foundation DTOs from OpenAPI ${contract.info.version}. Run npm run api:sync.\n\n${declarations.join("\n\n")}\n`;
if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8") !== content) {
    throw new Error("Frontend API types are stale. Run php artisan api:types in the backend, then npm run api:sync.");
  }
} else {
  writeFileSync(target, content);
}
console.log(`API handoff matches ${fileURLToPath(source)}`);
