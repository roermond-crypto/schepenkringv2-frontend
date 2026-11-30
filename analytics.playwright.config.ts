import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "analytics.spec.ts", timeout: 90_000, workers: 1,
  expect: { timeout: 15_000 },
  outputDir: "test-results/analytics",
  use: { baseURL: "http://127.0.0.1:4416", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure" },
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 1000 } } }, { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }],
  webServer: [
    { command: "node scripts/analytics-fixture.mjs", url: "http://127.0.0.1:4417/ready", reuseExistingServer: false },
    { command: "npm run dev -- --webpack --hostname 127.0.0.1 --port 4416", url: "http://127.0.0.1:4416/manifest.webmanifest", timeout: 180_000, env: { NAUTICSECURE_API_ORIGIN: "http://127.0.0.1:4417", NAUTICSECURE_NEXT_DIST: ".next-analytics", NAUTICSECURE_TSCONFIG: "tsconfig.analytics.json", NEXT_PUBLIC_GA4_MEASUREMENT_ID: "G-TEST123", NODE_OPTIONS: "--max-old-space-size=2048" } },
  ],
});
