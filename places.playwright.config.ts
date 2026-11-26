import { defineConfig } from "@playwright/test";
import intake from "./seller-intake.playwright.config";

export default defineConfig({ ...intake, testMatch: "places.spec.ts", outputDir: "test-results/places" });
