import { defineConfig } from "@playwright/test";
const production = process.env.CONTRACT_TEST_PRODUCTION === "1";
export default defineConfig({testMatch: "contracts.spec.ts", workers: 2, timeout: 60000,
  outputDir: ".task10-test-results", use: {baseURL: "http://127.0.0.1:4398", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure"},
  webServer: {command: `npm run ${production ? "start" : "dev"} -- --hostname 127.0.0.1 --port 4398`, url: "http://127.0.0.1:4398/manifest.webmanifest", reuseExistingServer: false, timeout: 90000, env: {NAUTICSECURE_NEXT_DIST: production ? ".next-task10-build" : ".next-task10", NAUTICSECURE_TSCONFIG: "tsconfig.contracts.json"}},
  projects: [{name: "desktop-1440", use: {viewport: {width: 1440, height: 900}}}, {name: "mobile-390", use: {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}}],
});
