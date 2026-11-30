import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "task15.spec.ts", workers: 1, timeout: 60000, outputDir: "test-results/task15-live",
  use: { baseURL: "http://127.0.0.1:4425", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure" },
  webServer: [
    { command: "node scripts/task15-fixture.mjs", url: "http://127.0.0.1:4424", reuseExistingServer: true },
    { command: "npm run dev -- --webpack --hostname 127.0.0.1 --port 4425", url: "http://127.0.0.1:4425/manifest.webmanifest", reuseExistingServer: true, timeout: 120000, env: { NODE_OPTIONS: "--max-old-space-size=1536", NAUTICSECURE_API_ORIGIN: "http://127.0.0.1:4424", NAUTICSECURE_NEXT_DIST: ".next-task15-live", NAUTICSECURE_TSCONFIG: "tsconfig.task15.json" } },
  ],
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 1000 } } }, { name: "mobile-360", use: { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true } }],
});
