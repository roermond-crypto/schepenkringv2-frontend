import { defineConfig } from "@playwright/test";
export default defineConfig({testDir: ".", testMatch: "video-studio.spec.ts", workers: 1, timeout: 120000,
  outputDir: ".video-studio-test-results", use: {baseURL: process.env.VIDEO_STUDIO_TEST_URL ?? "http://127.0.0.1:4407", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure"},
  webServer: process.env.VIDEO_STUDIO_TEST_URL ? undefined : {command: "npm run dev -- --hostname 127.0.0.1 --port 4407", url: "http://127.0.0.1:4407/manifest.webmanifest", reuseExistingServer: false, timeout: 90000, env: {NAUTICSECURE_NEXT_DIST: ".next-video-studio"}},
  projects: [{name: "desktop", use: {viewport: {width: 1440, height: 1000}}}, {name: "mobile", use: {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}}],
});
