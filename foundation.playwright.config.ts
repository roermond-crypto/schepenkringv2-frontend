import {defineConfig} from "@playwright/test";
import {readFileSync,existsSync} from "node:fs";
const brand = process.env.FOUNDATION_BRAND ?? "nauticsecure";
const port = brand === "schepenkring" ? 4425 : 4423;
const evidence = process.env.FOUNDATION_REPORT ?? brand;
const buildPath=`.next-foundation-build-${brand}/BUILD_ID`;
export default defineConfig({
  metadata:{brand,environment:process.env.FOUNDATION_PRODUCTION==="1"?"local production build":"local development server",build_id:existsSync(buildPath)?readFileSync(buildPath,"utf8").trim():null},
  testDir:".",testMatch:"foundation.spec.ts",respectGitIgnore:true,workers:1,fullyParallel:false,timeout:240000,
  expect:{timeout:30000},outputDir:`test-results/foundation-${evidence}/artifacts`,
  reporter:[["list"],["junit",{outputFile:`test-results/foundation-${evidence}/results.xml`}],["json",{outputFile:`test-results/foundation-${evidence}/results.json`}],["html",{outputFolder:`playwright-report/foundation-${evidence}`,open:"never"}]],
  use:{baseURL:`http://127.0.0.1:${port}`,channel:"chrome",serviceWorkers:"block",trace:"off",screenshot:"only-on-failure",actionTimeout:30000,navigationTimeout:60000},
  webServer:{command:`node scripts/foundation-local.mjs serve ${brand}`,url:`http://127.0.0.1:${port}/api/v1/bootstrap?locale=en`,timeout:180000,reuseExistingServer:false},
  projects:[{name:"desktop-1440",use:{viewport:{width:1440,height:1000}}},{name:"mobile-390",use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}],
});
