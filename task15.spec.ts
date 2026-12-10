import { expect, test, type Page } from "@playwright/test";
const id = "01K00000000000000000000001";
const draft = { seller: { full_name: "Test Verkoper", email: "seller@example.test", phone: "+31612345678", preferred_language: "nl" }, boat: { make_or_description: "Testboot" }, version: 1 };
async function mock(page: Page) {
  await page.addInitScript(() => localStorage.setItem("nauticsecure.analytics-consent.v1", JSON.stringify({ states: { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" } })));
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4425" }]);
  await page.route("**/api/v1/**", route => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/v1/me", route => route.fulfill({ status: 401, json: { error: { code: "UNAUTHENTICATED", message: "Sign in" } } }));
  await page.route("**/api/v1/public/listings/*/videos?*", route => route.fulfill({ json: { data: null } }));
  await page.route(`**/api/v1/seller-intakes/${id}/completion`, route => route.fulfill({ json: { data: { intake_id: id, draft, progress: { done: 1, total: 3, percent: 33 }, items: [{ key: "fields.make", group: "fields", label: "merk", status: "KNOWN", count: null }, { key: "photos.engine", group: "photos", label: "motorruimte", status: "MISSING", count: null }], uploads: { status: "saved", photos: [] } } } }));
  await page.route(`**/api/v1/seller-intakes/${id}/status`, route => route.fulfill({ json: { data: { id, status: "uploading", version: 1 } } }));
}
async function fillSeller(page: Page) {
  await page.getByLabel("Volledige naam", { exact: true }).fill(draft.seller.full_name);
  await page.getByLabel("E-mailadres", { exact: true }).fill(draft.seller.email);
  await page.getByLabel("Telefoonnummer", { exact: true }).fill(draft.seller.phone);
  await page.getByLabel("Merk of omschrijving van je boot").fill("Testboot");
  await page.getByRole("checkbox", { name: "Ik geef toestemming om mijn" }).check();
}
test.beforeEach(async ({ page }) => mock(page));
test("Quick Start is one submission without mandatory photos; saved checklist resumes", async ({ page }) => {
  let creates = 0;
  await page.route("**/api/v1/seller-intakes/quick-start", route => { creates++; expect(route.request().postData()).toContain("make_or_description"); expect(route.request().headers()["idempotency-key"]).toBeTruthy(); return route.fulfill({ status: 201, json: { data: { intake_id: id, resume_token: "resume-secret", upload_status: "saved", photos: [], thank_you: { body: "Je gegevens zijn opgeslagen." } } } }); });
  await page.goto("/nl/verkopen/start"); await fillSeller(page);
  await page.getByRole("button", { name: "Meld mijn boot aan", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Bedankt! Je boot is aangemeld." })).toBeVisible();
  await page.getByRole("button", { name: "Bekijk mijn aanmelding" }).click();
  await expect(page.getByText("motorruimte · Ontbreekt")).toBeVisible();
  await page.reload(); await expect(page.getByRole("heading", { name: "Mijn aanmelding", exact: true })).toBeVisible();
  expect(creates).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("typed fields and selected photos survive refresh and uncertain submission reuses its key", async ({ page }) => {
  const keys: string[] = [];
  await page.route("**/api/v1/seller-intakes/quick-start", route => { keys.push(route.request().headers()["idempotency-key"]); return route.abort(); });
  await page.goto("/nl/verkopen/start"); await fillSeller(page);
  await page.getByLabel("Foto's toevoegen (optioneel)", { exact: true }).setInputFiles({ name: "boat.png", mimeType: "image/png", buffer: Buffer.from("test-photo") });
  await expect(page.getByText("Geselecteerde foto's zijn op dit apparaat bewaard", { exact: false })).toBeVisible();
  await page.reload(); await expect(page.getByLabel("Volledige naam", { exact: true })).toHaveValue(draft.seller.full_name); await expect(page.getByRole("img", { name: "boat.png", exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: "Ik geef toestemming om mijn" }).check();
  await page.getByRole("button", { name: "Meld mijn boot aan", exact: true }).click(); await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Meld mijn boot aan", exact: true }).click(); await expect.poll(() => keys.length).toBe(2); expect(keys[0]).toBe(keys[1]);
});
test("magic link waits for a click, cleans URL, handles expiry and resend", async ({ page }) => {
  let redeemed = 0;
  await page.route("**/api/v1/auth/magic-link/redeem", route => { redeemed++; return route.fulfill({ status: 410, json: { error: { code: "LINK_EXPIRED", message: "Deze link is verlopen of al gebruikt." } } }); });
  await page.route("**/api/v1/auth/magic-link/resend", route => route.fulfill({ status: 202, json: { data: { accepted: true } } }));
  await page.goto("/m#" + "a".repeat(64)); await expect(page).toHaveURL(/\/m$/); expect(redeemed).toBe(0);
  await page.getByRole("button", { name: "Doorgaan", exact: true }).click(); await expect(page.locator("main").getByRole("alert")).toContainText("verlopen");
  await page.getByLabel("E-mailadres", { exact: true }).fill("seller@example.test"); await page.getByLabel("Aanmeld- of dossiernummer").fill(id);
  await page.getByRole("button", { name: "Stuur een nieuwe link" }).click(); await expect(page.getByRole("status")).toContainText("blijven bewaard");
});
test("redeemed seller link carries scoped access to the saved checklist", async ({ page }) => {
  await page.route("**/api/v1/auth/magic-link/redeem", route => route.fulfill({ json: { data: { redirect_path: `/verkopen/aanmelding/${id}`, resource_access: { type: "seller_intake", id, resume_token: "new-resume" } } } }));
  await page.route("**/api/v1/auth/mfa", route => route.fulfill({ json: { data: { state: "authentication_complete" } } }));
  await page.goto("/m#" + "b".repeat(64)); await page.getByRole("button", { name: "Doorgaan", exact: true }).click();
  await page.waitForURL(new RegExp(`/verkopen/aanmelding/${id}$`), { timeout: 30000 }); await expect(page.getByText("motorruimte · Ontbreekt")).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("nauticsecure.seller-intake")!).token)).toBe("new-resume");
});
test("real listing offers handle server floor rejection and preserve a new valid bid", async ({ page }) => {
  let amount = 0;
  await page.route("**/api/v1/public/listings/test-boat/offers", route => { amount = route.request().postDataJSON().amount_minor; return route.fulfill(amount < 4500000 ? { status: 422, json: { error: { code: "OFFER_BELOW_MINIMUM", message: "Below minimum" } } } : { status: 201, json: { data: { case_id: id, email_confirmation: "queued", message: "Bedankt voor je bod." } } }); });
  await page.goto("/nl/jachten/test-boat");
  await expect(page.getByRole("link", { name: "Brochure downloaden", exact: true })).toHaveAttribute("href", "/api/v1/public/listings/test-boat/brochure?locale=nl&source=yacht_page");
  await page.getByRole("link", { name: "Bod doen", exact: true }).click(); await page.getByLabel("E-mailadres", { exact: true }).fill("buyer@example.test"); await page.getByLabel("Bod in EUR").fill("39000");
  await page.getByRole("button", { name: "Versturen", exact: true }).click(); await expect(page.locator("main").getByRole("alert")).toContainText("niet doorgestuurd"); expect(amount).toBe(3900000);
  await page.getByLabel("Bod in EUR").fill("47500"); await page.getByRole("button", { name: "Versturen", exact: true }).click(); await expect(page.getByRole("heading", { name: "Je bod is opgeslagen" })).toBeVisible(); await expect(page.getByRole("dialog").getByText("buyer@example.test", { exact: true })).toBeVisible();
  expect(amount).toBe(4750000); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("guest Google search requires confirmation and manual fallback works", async ({ page }) => {
  await page.route("**/api/v1/seller-intakes/places/autocomplete", route => route.fulfill({ json: { data: [{ place_id: "test_place_id_123", label: "Testhaven" }] } }));
  await page.route("**/api/v1/seller-intakes/places/resolve", route => route.fulfill({ json: { data: { place_id: "test_place_id_123", display_label: "Testhaven NL", address: {}, geo: { latitude: 51, longitude: 5, precision: "approximate" } } } }));
  await page.goto("/embed/seller"); await page.getByText("Meer bootgegevens, adres en ligplaats (optioneel)", { exact: true }).click(); await page.getByLabel("Ligplaats zoeken", { exact: true }).fill("Testhaven"); await page.getByRole("button", { name: "Testhaven", exact: true }).click();
  await expect(page.getByLabel("Bevestigde ligplaats / handmatig")).toHaveValue(""); await page.getByRole("button", { name: "Suggestie bevestigen" }).click(); await expect(page.getByLabel("Bevestigde ligplaats / handmatig")).toHaveValue("Testhaven NL");
  await page.getByLabel("Bevestigde ligplaats / handmatig").fill("Eigen ligplaats"); await expect(page.getByLabel("Bevestigde ligplaats / handmatig")).toHaveValue("Eigen ligplaats");
});

test("partial upload keeps the pending photo and retries through the existing asset API", async ({ page }) => {
  await page.route("**/api/v1/seller-intakes/quick-start", route => route.fulfill({ status: 202, json: { data: { intake_id: id, resume_token: "resume-secret", upload_status: "partial", photos: [], thank_you: { body: "Nog niet alle uploads zijn bevestigd." } } } }));
  await page.route(`**/api/v1/seller-intakes/${id}/assets`, route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { data: [] } });
    expect(route.request().headers()["x-intake-token"]).toBe("resume-secret"); expect(route.request().headers()["if-match"]).toBe('"1"');
    return route.fulfill({ status: 202, json: { data: { id: "photo1", kind: "image", status: "pending_scan", session_version: 2 } } });
  });
  await page.goto("/nl/verkopen/start"); await fillSeller(page);
  await page.getByLabel("Foto's toevoegen (optioneel)", { exact: true }).setInputFiles({ name: "retry.png", mimeType: "image/png", buffer: Buffer.from("pending-photo") });
  await page.getByRole("button", { name: "Meld mijn boot aan", exact: true }).click(); await expect(page.getByText("Nog niet alle uploads zijn bevestigd.")).toBeVisible();
  await page.getByRole("button", { name: "Bekijk mijn aanmelding" }).click(); await expect(page.getByRole("img", { name: "retry.png" })).toBeVisible();
  await page.getByRole("button", { name: "Geselecteerde foto's opslaan" }).click(); await expect(page.getByRole("img", { name: "retry.png" })).toHaveCount(0);
});

test("seller signup keeps photos above the initial request limit for individual uploads", async ({ page }) => {
  await page.route("**/api/v1/seller-intakes/quick-start", route => {
    const submitted = route.request().postData() ?? "";
    expect(submitted.match(/name="photos\[\]"/g)).toHaveLength(20);
    expect(submitted).not.toContain('filename="photo-21.png"');
    return route.fulfill({ status: 201, json: { data: { intake_id: id, resume_token: "resume-secret", photos: [], thank_you: { body: "Je gegevens zijn opgeslagen." } } } });
  });
  await page.goto("/nl/verkopen/start");
  await fillSeller(page);
  await page.getByLabel("Foto's toevoegen (optioneel)", { exact: true }).setInputFiles(
    Array.from({ length: 21 }, (_, index) => ({ name: `photo-${index + 1}.png`, mimeType: "image/png", buffer: Buffer.from(`photo-${index + 1}`) })),
  );
  await page.getByRole("button", { name: "Meld mijn boot aan", exact: true }).click();
  await expect(page.getByText("Upload de overige foto's", { exact: false })).toBeVisible();
  await expect(page.getByRole("img", { name: "photo-21.png" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Geselecteerde foto's opslaan" })).toBeVisible();
});

test("saved draft autosaves with the resource token and optimistic version", async ({ page }, info) => {
  let version = 1;
  let notes = "";
  await page.addInitScript(({ id }) => sessionStorage.setItem("nauticsecure.seller-intake", JSON.stringify({ id, token: "resume-secret" })), { id });
  await page.route(`**/api/v1/seller-intakes/${id}/draft`, route => {
    expect(route.request().headers()["x-intake-token"]).toBe("resume-secret"); expect(route.request().headers()["if-match"]).toBe('"1"');
    notes = route.request().postDataJSON().boat.notes; version = 2;
    return route.fulfill({ json: { data: { ...draft, version, boat: { ...draft.boat, notes } } } });
  });
  await page.route(`**/api/v1/seller-intakes/${id}/status`, route => route.fulfill({ json: { data: { id, status: "uploading", version } } }));
  await page.goto(`/verkopen/aanmelding/${id}`); await page.getByLabel("Opmerkingen (optioneel)", { exact: true }).fill("Aanvullende informatie");
  await expect.poll(() => notes).toBe("Aanvullende informatie"); await expect(page.getByRole("status")).toContainText("wijzigingen zijn opgeslagen");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("saved-checklist.png"), fullPage: true });
});

test("questions and viewing requests submit the real public inquiry contract", async ({ page }) => {
  const types: string[] = [];
  await page.route("**/api/v1/public/listings/test-boat/inquiries", route => { const body = route.request().postDataJSON(); types.push(body.type); expect(body.message).toContain("Mijn aanvraag"); if (body.type === "viewing") expect(body.message).toContain("2026-12-15"); expect(body.name).toBe("Test Buyer"); expect(body.email).toBe("buyer@example.test"); return route.fulfill({ status: 201, json: { data: { case_id: id, email_confirmation: "queued", message: "Aanvraag ontvangen" } } }); });
  for (const [intent, label] of [["question", "Vraag stellen"], ["viewing", "Bezichtiging aanvragen"]]) {
    await page.goto("/nl/jachten/test-boat"); await page.getByRole("link", { name: label, exact: true }).click(); await page.getByLabel("E-mailadres", { exact: true }).fill("buyer@example.test");
    await page.getByLabel("Naam", { exact: true }).fill("Test Buyer");
    if (intent === "viewing") await page.getByLabel("Gewenste datum", { exact: true }).fill("2026-12-15");
    await page.getByLabel(intent === "viewing" ? "Gewenste datum en bericht" : "Bericht", { exact: true }).fill("Mijn aanvraag"); await page.getByRole("button", { name: "Versturen", exact: true }).click(); await expect(page.getByRole("heading", { name: intent === "viewing" ? "Je bezichtigingsverzoek is opgeslagen" : "Je vraag is opgeslagen" })).toBeVisible();
  }
  expect(types).toEqual(["question", "viewing"]);
});
