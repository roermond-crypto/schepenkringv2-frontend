import { defineConfig } from "@playwright/test";

export default defineConfig({
  testMatch: "calendar.spec.ts",
  workers: 2,
  timeout: 45_000,
  outputDir: "test-results/task-09-frontend",
  use: { baseURL: "http://127.0.0.1:4396", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure" },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 4396",
    url: "http://127.0.0.1:4396/manifest.webmanifest",
    reuseExistingServer: true,
    timeout: 60_000,
    env: { NAUTICSECURE_NEXT_DIST: ".next-task09-frontend" },
  },
  projects: [
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile-390", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
