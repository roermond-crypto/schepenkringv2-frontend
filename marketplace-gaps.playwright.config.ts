import { defineConfig } from "@playwright/test";

export default defineConfig({
  testMatch: "marketplace-gaps.spec.ts",
  timeout: 90_000,
  workers: 1,
  outputDir: "test-results/task-06-gaps",
  use: {baseURL:"http://127.0.0.1:4398",channel:"chrome",serviceWorkers:"block",screenshot:"only-on-failure"},
  projects: [
    {name:"desktop-1440",use:{viewport:{width:1440,height:900}}},
    {name:"mobile-390",use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}},
  ],
  webServer: [
    {command:"node marketplace-gaps-fixture.mjs",url:"http://127.0.0.1:4399/ready"},
    {command:"npm run dev -- --webpack --hostname 127.0.0.1 --port 4398",url:"http://127.0.0.1:4398/manifest.webmanifest",timeout:120_000,env:{
      NAUTICSECURE_API_ORIGIN:"http://127.0.0.1:4399",NAUTICSECURE_NEXT_DIST:".next-task06-gaps",NODE_OPTIONS:"--max-old-space-size=2048",
    }},
  ],
});
