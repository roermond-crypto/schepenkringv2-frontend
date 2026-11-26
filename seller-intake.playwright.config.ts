import { defineConfig } from "@playwright/test";

export default defineConfig({
  testMatch: "seller-intake.spec.ts", workers: 1, timeout: 60000,
  outputDir: "test-results/seller-intake",
  use: { baseURL: "http://127.0.0.1:4417", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure" },
  webServer: { command: "npm run dev -- --webpack --hostname 127.0.0.1 --port 4417", url: "http://127.0.0.1:4417/manifest.webmanifest", reuseExistingServer: true, timeout: 90000, env: { NODE_OPTIONS: "--max-old-space-size=1536", NAUTICSECURE_API_ORIGIN: "http://127.0.0.1:1", NAUTICSECURE_NEXT_DIST: ".next-seller-intake", NAUTICSECURE_TSCONFIG: "tsconfig.seller-intake.json" } },
  projects: [
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "mobile-390", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
