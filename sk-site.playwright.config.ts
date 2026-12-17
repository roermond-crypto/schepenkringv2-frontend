import { defineConfig } from "@playwright/test";

// Schepenkring public site (dev server, Schepenkring brand) against scripts/sk-site-api.mjs as the public API origin.
const port = 4431, api = 4432;
export default defineConfig({
  testDir: ".", testMatch: "sk-site.spec.ts", workers: 1, timeout: 120000, expect: { timeout: 30000 },
  outputDir: "test-results/sk-site",
  reporter: [["list"], ["junit", { outputFile: "test-results/schepenkring-sk-site.xml" }]],
  use: { baseURL: `http://127.0.0.1:${port}`, channel: "chrome", serviceWorkers: "block", trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: [
    { command: `node scripts/sk-site-api.mjs ${api}`, url: `http://127.0.0.1:${api}/health`, reuseExistingServer: false, timeout: 20000 },
    { command: `npm run dev -- --webpack --hostname 127.0.0.1 --port ${port}`, url: `http://127.0.0.1:${port}/manifest.webmanifest`, reuseExistingServer: false, timeout: 180000,
      env: { PLATFORM_BRAND: "schepenkring", NAUTICSECURE_API_ORIGIN: `http://127.0.0.1:${api}`, NAUTICSECURE_NEXT_DIST: ".next-sk-site", NAUTICSECURE_TSCONFIG: "tsconfig.sk-site.json", NODE_OPTIONS: "--max-old-space-size=1536" } },
  ],
  projects: [
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "mobile-390", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
