// Extract schema declarations without the backend generator's conflicting operation.path fields.
import { readFileSync, writeFileSync } from "node:fs";
const source = readFileSync(new URL("../../nauticsecure2-backend/docs/api/types.ts", import.meta.url), "utf8");
const declarations = new Map([...source.matchAll(/^export type (\w+) = (.+);\r?$/gm)].map(match => [match[1], match[0].trim()]));
const selected = new Set();
function include(name) {
  if (selected.has(name)) return;
  const line = declarations.get(name);
  if (!line) throw new Error(`Missing backend schema type: ${name}`);
  selected.add(name);
  for (const token of line.match(/\b[A-Z]\w*\b/g) ?? []) if (token !== name && declarations.has(token)) include(token);
}
["WorkflowValidationResponse", "WorkflowDetailResponse", "EmailTemplateDetailResponse", "WorkflowRuntimeInstance", "WorkflowReviewQueueResponse"].forEach(include);
writeFileSync(new URL("../app/workflow-contract.d.ts", import.meta.url), "// Generated from the backend docs/api/types.ts. Run node scripts/sync-workflow-contract.mjs.\n" + [...selected].map(name => declarations.get(name)).join("\n\n") + "\n");
console.log(`Synchronized ${selected.size} workflow schema declarations.`);
