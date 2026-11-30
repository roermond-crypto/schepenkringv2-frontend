import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "marketplace-refresh.spec.ts", workers: 1, timeout: 90000,
  outputDir: "test-results/marketplace-refresh",
  use: { baseURL: "http://127.0.0.1:4455", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure" },
  projects: [ { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } }, { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } } ],
  webServer: [
    {command:"node marketplace-refresh-fixture.mjs",url:"http://127.0.0.1:4456/ready"},
    {command:"npm run dev -- --webpack --hostname 127.0.0.1 --port 4455",url:"http://127.0.0.1:4455/manifest.webmanifest",timeout:120000,env:{NAUTICSECURE_API_ORIGIN:"http://127.0.0.1:4456",NAUTICSECURE_NEXT_DIST:".next-marketplace-refresh",NAUTICSECURE_TSCONFIG:"tsconfig.marketplace-refresh.json",NODE_OPTIONS:"--max-old-space-size=2048"}},
  ],
});
