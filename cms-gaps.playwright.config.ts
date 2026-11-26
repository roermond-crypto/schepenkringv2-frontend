import {defineConfig} from "@playwright/test";
export default defineConfig({
  testDir: ".", testMatch: "cms-gaps.spec.ts", workers: 1, timeout: 90000, expect: {timeout: 20000},
  outputDir: "test-results/cms-gaps", reporter: [["list"], ["json", {outputFile: "test-results/cms-gaps/results.json"}]],
  use: {baseURL: "http://127.0.0.1:4403", channel: "chrome", serviceWorkers: "block", screenshot: "only-on-failure"},
  projects: [{name: "desktop", use: {viewport: {width:1440,height:900}}}, {name:"mobile",use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}],
  webServer: [
    {command:"node scripts/cms-qa-fixture.mjs",url:"http://127.0.0.1:4402/ready",reuseExistingServer:false},
    {command:"npm run dev -- --webpack --hostname 127.0.0.1 --port 4403",url:"http://127.0.0.1:4403/manifest.webmanifest",reuseExistingServer:false,timeout:120000,env:{NAUTICSECURE_API_ORIGIN:"http://127.0.0.1:4402",NAUTICSECURE_NEXT_DIST:".next-cms-gaps",NAUTICSECURE_TSCONFIG:"tsconfig.cms-check.json"}},
  ],
});
