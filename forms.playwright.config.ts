import { defineConfig } from "@playwright/test";
const brand = process.env.PLATFORM_BRAND ?? "nauticsecure";
const port = brand === "schepenkring" ? 4425 : 4424;
const reportSuffix = (process.env.FORMS_REPORT_SUFFIX ?? "").replace(/[^a-zA-Z0-9_-]/g, "");
export default defineConfig({
  testDir: ".", testMatch: "forms.spec.ts", workers: 1, timeout: 60000,
  outputDir: `test-results/${brand}-forms${reportSuffix}`,
  reporter: [["list"], ["junit", { outputFile: `test-results/${brand}-forms${reportSuffix}.xml` }]],
  use: { baseURL: `http://127.0.0.1:${port}`, channel: "chrome", serviceWorkers: "block", trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: { command: `npm run dev -- --webpack --hostname 127.0.0.1 --port ${port}`, url: `http://127.0.0.1:${port}/manifest.webmanifest`, reuseExistingServer: false, timeout: 180000,
    env: { NODE_OPTIONS: "--max-old-space-size=512", NAUTICSECURE_API_ORIGIN: "http://127.0.0.1:1", NAUTICSECURE_NEXT_DIST: brand === "schepenkring" ? ".next-forms-sk" : ".next-forms", NAUTICSECURE_TSCONFIG: "tsconfig.forms.json" } },
  projects: [{ name: "desktop-1440", use: { viewport: { width: 1440, height: 1000 } } }, { name: "mobile-390", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }],
});
