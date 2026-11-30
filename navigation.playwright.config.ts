import {defineConfig} from "@playwright/test";
const report=process.env.NAVIGATION_TEST_REPORT??process.env.NAVIGATION_TEST_BRAND;
const suffix=report?"-"+report:"";
export default defineConfig({testDir:".",respectGitIgnore:false,testMatch:"navigation.spec.ts",outputDir:`test-results/navigation${suffix}`,timeout:60000,expect:{timeout:30000},workers:1,reporter:[["list"],["json",{outputFile:`test-results/navigation${suffix}-results.json`}]],use:{baseURL:process.env.NAVIGATION_TEST_URL??"http://127.0.0.1:4320",channel:"chrome",serviceWorkers:"block",screenshot:"only-on-failure"},projects:[{name:"desktop",use:{viewport:{width:1440,height:1000}}},{name:"mobile",use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}]});
