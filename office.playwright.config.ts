import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".", respectGitIgnore: false, testMatch: "office.spec.ts", workers: 1, timeout: 90_000,
  outputDir: "test-results/task-12",
  use: { baseURL: "http://127.0.0.1:4396", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure" },
  webServer: {
    command: "npm run dev -- --webpack --hostname 127.0.0.1 --port 4396",
    url: "http://127.0.0.1:4396/manifest.webmanifest", reuseExistingServer: true, timeout: 120_000,
    env: { NAUTICSECURE_NEXT_DIST: ".next-task12", NAUTICSECURE_TSCONFIG: "tsconfig.office.json", NODE_OPTIONS: "--max-old-space-size=2048" },
  },
  projects: [
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile-390", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
