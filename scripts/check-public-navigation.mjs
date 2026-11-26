import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = process.env.NAVIGATION_TEST_URL ?? "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(20_000);
  // Essential navigation must remain available even when the backend is offline.
  await page.route("**/api/v1/**", route => route.fulfill({ status: 503, contentType: "application/json", body: '{"message":"Offline navigation check"}' }));
  for (const [locale, title] of [["nl", "Alle pagina’s"], ["en", "All pages"], ["de", "Alle Seiten"]]) {
    await page.goto(`${origin}/${locale}/pages`);
    await page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();
    for (const path of ["auth", "signup", "yachts", "contact", "faq", "forgot-password", "verify-email", "invitations/accept"]) {
      assert.ok(await page.locator(`main a[href="/${locale}/${path}"]`).count(), `${locale}/${path} missing`);
    }
  }
  await page.goto(`${origin}/en/pages`);
  await page.getByRole("button", { name: "Choose language.", exact: false }).first().click();
  await page.getByRole("link", { name: "Deutsch", exact: true }).first().click();
  await page.waitForURL("**/de/pages");
  await page.goto(`${origin}/de/signup`);
  await page.getByRole("heading", { level: 1, name: "Konto erstellen", exact: true }).waitFor();
  await page.getByLabel("Vollständiger Name", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Sprache wählen.", exact: false }).click();
  await page.getByRole("link", { name: "English", exact: true }).click();
  await page.waitForURL("**/en/signup");
  await page.getByRole("heading", { level: 1, name: "Create account", exact: true }).waitFor();
  for (const [locale, open, labels] of [["nl", "Menu openen", ["Inloggen", "Registreren", "Alle pagina’s"]], ["en", "Open menu", ["Sign in", "Register", "All pages"]], ["de", "Menü öffnen", ["Anmelden", "Registrieren", "Alle Seiten"]]]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${origin}/${locale}`);
    await page.getByRole("button", { name: open, exact: true }).click();
    for (const label of labels) assert.ok(await page.locator("#mobile-navigation").getByRole("link", { name: label, exact: true }).isVisible(), `${locale}: ${label} hidden`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, `${locale}: mobile overflow`);
  }
  console.log("PASS: multilingual page directory, language switching, German registration, and mobile navigation with the API offline.");
} finally {
  await browser.close();
}
