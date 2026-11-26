import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".", testMatch: "authentication.spec.ts", workers: 1, timeout: 60000, expect: { timeout: 15000 },
  outputDir: "test-results/authentication", reporter: "list",
  use: { baseURL: "http://127.0.0.1:4442", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure", video: "on" },
  webServer: {
    command: "npm run dev -- --webpack --hostname 127.0.0.1 --port 4442",
    url: "http://127.0.0.1:4442/login/mfa", reuseExistingServer: false, timeout: 180000,
    env: { NODE_OPTIONS: "--max-old-space-size=1536", NAUTICSECURE_NEXT_DIST: ".next-authentication", NAUTICSECURE_TSCONFIG: "tsconfig.authentication.json", NAUTICSECURE_API_ORIGIN: "http://127.0.0.1:1" },
  },
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 1000 } } }, { name: "mobile", use: { viewport: { width: 390, height: 844 } } }],
});
