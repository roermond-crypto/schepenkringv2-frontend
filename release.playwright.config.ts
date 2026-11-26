import { defineConfig } from "@playwright/test";
import pwa from "./playwright.config";

const brand = process.env.PLATFORM_BRAND ?? "nauticsecure";
const port = brand === "schepenkring" ? 4316 : 4314;
export default defineConfig({
  ...pwa,
  testDir: ".",
  testMatch: ["pwa.spec.ts", "release.spec.ts"],
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"], ["junit", { outputFile: `test-results/${brand}-release.xml` }],
    ["json", { outputFile: `test-results/${brand}-release.json` }], ["html", { open: "never", outputFolder: `playwright-report/${brand}` }]],
  use: { ...pwa.use, video: process.env.CI ? "retain-on-failure" : "off" },
  webServer: {
    command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/manifest.webmanifest`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
