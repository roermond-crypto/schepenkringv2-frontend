import navigation from "./navigation.playwright.config";
import {defineConfig} from "@playwright/test";
const suffix=process.env.REDESIGN_TEST_REPORT?"-"+process.env.REDESIGN_TEST_REPORT:"";
export default defineConfig({...navigation, testMatch:"redesign.spec.ts", timeout:120000, expect:{timeout:45000},
  projects:[...(navigation.projects??[]),{name:"tablet",use:{viewport:{width:820,height:1180},isMobile:true,hasTouch:true}}],
  outputDir:`test-results/redesign-catalogs${suffix}`,
  reporter:[["list"],["json",{outputFile:`test-results/redesign-catalogs${suffix}-results.json`}]],
});
