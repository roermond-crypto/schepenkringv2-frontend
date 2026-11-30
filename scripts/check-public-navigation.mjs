import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const origin = process.env.NAVIGATION_TEST_URL ?? "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(20_000);
  // Essential navigation must remain available even when the backend is offline.
  await page.route("**/api/v1/**", route => route.fulfill({ status: 503, contentType: "application/json", body: '{"message":"Offline navigation check"}' }));
  for (const locale of ["nl", "en", "de"]) {
    await page.goto(`${origin}/${locale}`);
    const header = page.locator(".desktop-nav");
    assert.deepEqual(await header.locator("a").evaluateAll(links => links.map(link => new URL(link.href).pathname)), [`/${locale}/verkopen`, `/${locale}/aankopen`]);
    for (const path of ["auth", "signup"]) await expect(page.locator(`.header-actions a[href="/${locale}/${path}"]`).first()).toBeVisible();
    const footer = page.locator(".site-footer");
    for (const path of ["aankopen", "verkopen", "yachts", "harbors", "faq", "contact"]) assert.ok(await footer.locator(`a[href="/${locale}/${path}"]`).count(), `${locale}/${path} missing from footer`);
    assert.equal(await page.locator(`a[href="/${locale}/pages"]`).count(), 0);
    const removed = await page.request.get(`${origin}/${locale}/pages`);
    assert.equal(removed.status(), 404, "Added directory must be removed");
  }
  await page.goto(`${origin}/en/contact`);
  await page.getByRole("button", { name: "Choose language.", exact: false }).first().click();
  await page.getByRole("link", { name: "Deutsch", exact: true }).first().click();
  await page.waitForURL("**/de/contact");
  await page.goto(`${origin}/de/signup`);
  await page.getByRole("heading", { level: 1, name: "Konto erstellen", exact: true }).waitFor();
  await page.getByLabel("Vollständiger Name", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Sprache wählen.", exact: false }).click();
  await page.getByRole("link", { name: "English", exact: true }).click();
  await page.waitForURL("**/en/signup");
  await page.getByRole("heading", { level: 1, name: "Create account", exact: true }).waitFor();
  for (const [locale, open] of [["nl", "Menu openen"], ["en", "Open menu"], ["de", "Menü öffnen"]]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${origin}/${locale}`);
    await page.getByRole("button", { name: open, exact: true }).click();
    for (const path of ["verkopen", "aankopen", "auth", "signup"]) await expect(page.locator(`#mobile-navigation > a[href="/${locale}/${path}"]`)).toBeVisible({timeout:20_000});
    assert.equal(await page.locator("#mobile-navigation > a").count(), 4, "Mobile menu must contain buying, selling, login and registration");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, `${locale}: mobile overflow`);
  }
  console.log("PASS: original header/footer navigation, removed directory, language switching, registration, and mobile navigation in all three languages.");
} finally {
  await browser.close();
}
