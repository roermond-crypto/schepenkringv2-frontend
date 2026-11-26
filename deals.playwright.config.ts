import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".", respectGitIgnore: false, testMatch: "deals.spec.ts", workers: 1, timeout: 90_000,
  outputDir: "test-results/task08", use: { baseURL: "http://127.0.0.1:4398", channel: "chrome", serviceWorkers: "block" },
  webServer: { command: "npm run dev -- --webpack --hostname 127.0.0.1 --port 4398", url: "http://127.0.0.1:4398/manifest.webmanifest", reuseExistingServer: true, timeout: 180_000, env: { NAUTICSECURE_NEXT_DIST: ".next-foundation-task08", NAUTICSECURE_TSCONFIG: "tsconfig.deals.json", NODE_OPTIONS: "--max-old-space-size=1536" } },
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 1000 } } }, { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }],
});
