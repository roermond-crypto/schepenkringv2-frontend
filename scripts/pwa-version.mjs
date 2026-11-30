import { writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

// No credentials or environment values are embedded in the worker.
writeFileSync(new URL("../public/pwa-version.js", import.meta.url), `// PWA deployment: ${randomUUID()}\n`);
