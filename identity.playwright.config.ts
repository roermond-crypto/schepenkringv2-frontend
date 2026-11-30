import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".", testMatch: "identity.spec.ts", workers: 1, timeout: 60000,
  outputDir: "test-results/identity", reporter: "list",
  use: { baseURL: "http://127.0.0.1:4438", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure" },
  webServer: {
    command: "npm run dev -- --webpack --hostname 127.0.0.1 --port 4438",
    url: "http://127.0.0.1:4438/en/dashboard/admin?section=roles-permissions", reuseExistingServer: false, timeout: 180000,
    env: { NODE_OPTIONS: "--max-old-space-size=1024", NAUTICSECURE_NEXT_DIST: ".next-identity", NAUTICSECURE_TSCONFIG: "tsconfig.identity.json", NAUTICSECURE_API_ORIGIN: "http://127.0.0.1:1" },
  },
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 1000 } } }, { name: "mobile", use: { viewport: { width: 390, height: 844 } } }],
});
