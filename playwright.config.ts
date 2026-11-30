import { defineConfig, devices } from "@playwright/test";

const brand = process.env.PLATFORM_BRAND ?? "nauticsecure";
const port = brand === "schepenkring" ? 4316 : 4314;

export default defineConfig({
  testDir: ".",
  forbidOnly: !!process.env.CI,
  testMatch: "pwa.spec.ts",
  fullyParallel: true,
  workers: 2,
  outputDir: `test-results/${brand}-artifacts`,
  reporter: [["list"], ["junit", { outputFile: `test-results/${brand}-pwa.xml` }]],
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: {
    command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/manifest.webmanifest`,
    reuseExistingServer: false,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 768, height: 1024 } } },
    { name: "edge", use: { ...devices["Desktop Edge"], channel: "msedge" } },
    { name: "mobile-390", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
    { name: "mobile-360", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 800 } } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
