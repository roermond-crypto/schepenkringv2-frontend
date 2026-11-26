import { expect, test, type Page } from "@playwright/test";

const location = "01M75T152GVCB5ABQ9MAWJNMWP";
const other = "01M75T152GVCB5ABQ9MAWJNMWQ";
const suggestion = "01M75T152GVCB5ABQ9MAWJNMWR";

async function fixture(page: Page, role = "super_admin") {
  const writes: { path: string; body: Record<string, any> }[] = [];
  let reviewed = false;
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4417" }]);
  await page.route("**/api/v1/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.slice(7);
    const body = request.method() === "POST" || request.method() === "PATCH" ? request.postDataJSON() ?? {} : {};
    if (request.method() !== "GET") writes.push({ path, body });
    let data: any = [];
    if (path === "/bootstrap") data = { brand: {} };
    if (path === "/me") data = { id: "1", display_name: "Places tester", email: "test@example.test", email_verified: true, status: "active", roles: [{ key: role, scope_type: "platform", scope_id: null }], capabilities: ["locations.view", "locations.manage", "appointments.schedule", "appointments.view", "resources.manage", "yachts.view"], readiness: { seller: { mode: "full", state: "ready" } }, permission_version: 1, active_context: { scope_type: "platform", scope_id: null }, navigation: [] };
    if (path === "/locations") data = [{ id: location, name: "Approved marina" }];
    if (path === "/marinas/search") data = { locations: [{ location_id: location, name: "Approved marina", city: "Herten", country_iso2: "NL", attachable: true }, { location_id: other, name: "Forbidden operational marina", city: "Herten", country_iso2: "NL", attachable: true }], directory: [{ location_id: other, name: "Directory marina", city: "Herten", country_iso2: "NL", attachable: false }], google: [{ place_id: "google_marina_123", name: "Google marina", city: "Herten", country_iso2: "NL", linked_location_id: null, geo: { latitude: 51.19, longitude: 5.99 } }], google_status: "ok" };
    if (path === "/marinas/suggestions" && request.method() === "GET") data = reviewed ? [] : [{ id: suggestion, name: "Requested marina", source: "manual", city: "Herten", country_iso2: "NL", note: "Check entrance", place_id: null }];
    if (path.endsWith("/review")) { reviewed = true; data = { id: suggestion, status: body.decision === "link" ? "linked" : "rejected" }; }
    if (path === "/appointment-types") data = [{ code: "call", label_i18n: { nl: "Gesprek", en: "Call" }, requires_yacht: false }];
    if (path === "/kyc/status") data = { role_key: "seller", status: "in_progress", submission_id: "kyc", expires_at: null };
    if (path === "/form-submissions/kyc") data = { id: "kyc", role_key: "seller", status: "draft", version: 1, schema: { default_locale: "nl", sections: [{ key: "personal", repeatable: false, label_i18n: { nl: "Persoonlijk", de: "Persönlich" } }], fields: [{ key: "address", section_key: "personal", type: "address", label_i18n: { nl: "Adres", de: "Adresse" } }] }, answers: [], visible_fields: ["address"], redacted_fields: [], missing_required: [], reviews: [] };
    if (path === "/places/autocomplete") data = [{ place_id: "google_address_123", label: "Havenstraat 12, Herten" }];
    if (path === "/places/resolve") data = { place_id: body.place_id, address: { street: "Havenstraat", house_number: "12", city: "Herten", country: "NL" } };
    if (path === "/public/contact") data = { conversation_id: "contact", status: "received" };
    await route.fulfill({ json: { data } });
  });
  return writes;
}

test("seller manual marina and draft survive language changes and reload", async ({ page }, info) => {
  const writes = await fixture(page);
  await page.goto("/nl/verkopen/start");
  await page.getByLabel("Bootnaam", { exact: true }).fill("Blue Moon");
  await page.getByText("Anders / haven handmatig invoeren", { exact: true }).click();
  await page.getByLabel("Havennaam", { exact: true }).fill("Private winter storage");
  await page.getByLabel("Plaats", { exact: true }).fill("Herten");
  await page.getByRole("button", { name: "Plaatsomschrijving bevestigen" }).click();
  await page.getByRole("combobox", { name: "Taal", exact: true }).selectOption("de");
  await expect(page.getByLabel("Bootsname", { exact: true })).toHaveValue("Blue Moon");
  await expect(page.getByLabel("Bestätigter Liegeplatz", { exact: true })).toHaveValue("Private winter storage · Herten");
  expect(writes.filter(item => item.path.includes("/places/") || item.path === "/marinas/search")).toHaveLength(0);
  await page.reload();
  await expect(page.getByLabel("Bootsname", { exact: true })).toHaveValue("Blue Moon");
  await expect(page.getByLabel("Bestätigter Liegeplatz", { exact: true })).toHaveValue("Private winter storage · Herten");
  await page.screenshot({ path: info.outputPath("seller-locations.png"), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("booking search separates directory results and submits manual requests", async ({ page }) => {
  const writes = await fixture(page);
  await page.goto("/nl/dashboard/planning/appointments/new");
  await page.getByLabel("Jachthaven zoeken", { exact: true }).fill("Herten");
  await expect(page.getByText("Directory marina · Herten · NL", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Forbidden operational/ })).toHaveCount(0);
  await expect(page.getByRole("option", { name: "Directory marina" })).toHaveCount(0);
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.route("https://maps.google.com/**", route => route.fulfill({ contentType: "text/html", body: "<html><body>Map preview fixture</body></html>" }));
  await page.getByText("Kaart bekijken", { exact: true }).click();
  await expect(page.locator("iframe")).toHaveAttribute("src", "https://maps.google.com/maps?q=51.19%2C5.99&output=embed");
  await expect(page.getByRole("link", { name: "Google Maps · Google marina, Herten, NL", exact: true })).toHaveAttribute("href", /query_place_id=google_marina_123/);
  await page.getByText("Kaart bekijken", { exact: true }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Afspraak boeken", exact: true })).toBeDisabled();
  await page.getByText("Anders / haven handmatig invoeren", { exact: true }).click();
  await page.getByLabel("Havennaam", { exact: true }).fill("New manual marina");
  await page.getByLabel("Landcode", { exact: true }).fill("NL");
  await page.locator("details").filter({ has: page.getByLabel("Havennaam", { exact: true }) }).getByRole("button", { name: "Ter beoordeling voorstellen" }).click();
  await expect(page.getByText("Voorstel ingediend ter beoordeling.", { exact: true })).toBeVisible();
  expect(writes.find(item => item.path === "/marinas/suggestions")?.body).toEqual({ name: "New manual marina", country_iso2: "NL" });
  expect(writes.some(item => item.path === "/appointments")).toBe(false);
});

test("admin reviews manual marina matches with a reason", async ({ page }, info) => {
  const writes = await fixture(page);
  await page.goto("/nl/dashboard/yachts/harbors");
  const review = page.getByRole("group", { name: "Requested marina · Herten · NL", exact: true });
  await expect(review).toBeVisible();
  await expect(review.getByRole("button", { name: "Goedkeuren en koppelen" })).toBeDisabled();
  await review.getByLabel("Koppel een bestaande goedgekeurde haven").selectOption(location);
  await review.getByLabel("Reden voor beoordeling").fill("Matched existing marina after review");
  await page.screenshot({ path: info.outputPath("marina-review.png"), fullPage: true });
  await review.getByRole("button", { name: "Goedkeuren en koppelen" }).click();
  await expect(page.getByText("Geen openstaande verzoeken.")).toBeVisible();
  expect(writes.find(item => item.path.endsWith("/review"))?.body).toEqual({ decision: "link", location_id: location, reason: "Matched existing marina after review" });
});

test("KYC German preserves pending address and uses one search token", async ({ page }) => {
  const writes = await fixture(page, "seller");
  await page.goto("/nl/dashboard/kyc");
  await page.getByRole("button", { name: "Aanvraag openen" }).click();
  await page.getByLabel("Adres zoeken", { exact: true }).fill("Havenstraat");
  await page.getByRole("button", { name: "Havenstraat 12, Herten", exact: true }).click();
  await expect(page.getByLabel("Straat", { exact: true })).toHaveValue("Havenstraat");
  const searches = writes.filter(item => item.path === "/places/autocomplete");
  expect(searches).toHaveLength(1);
  expect(writes.find(item => item.path === "/places/resolve")?.body.session_token).toBe(searches[0].body.session_token);
  await page.getByRole("combobox", { name: "Taal", exact: true }).selectOption("de");
  await expect(page.getByLabel("Straße", { exact: true })).toHaveValue("Havenstraat");
  await expect(page.getByRole("button", { name: "Zur Prüfung einreichen" })).toBeDisabled();
  expect(writes.filter(item => item.path === "/places/autocomplete")).toHaveLength(1);
});

test("broker contact manual address is confirmed and sent through existing endpoint", async ({ page }) => {
  const writes = await fixture(page);
  await page.goto("/nl/contact");
  await page.getByLabel("Naam", { exact: true }).fill("Test Seller");
  await page.getByLabel("E-mailadres", { exact: true }).fill("seller@example.test");
  await page.getByLabel("Je vraag", { exact: true }).fill("Please contact me about my boat.");
  await page.getByText("Locatie toevoegen (optioneel)", { exact: true }).click();
  await page.getByLabel("Straat", { exact: true }).fill("Havenstraat");
  await page.getByLabel("Plaats", { exact: true }).last().fill("Herten");
  await expect(page.getByRole("button", { name: "Aanvraag versturen" })).toBeDisabled();
  await page.getByRole("button", { name: "Adres bevestigen", exact: true }).click();
  await page.getByRole("button", { name: "Aanvraag versturen" }).click();
  await expect(page.getByText("Je aanvraag is ontvangen voor beoordeling door ons team.")).toBeVisible();
  expect(writes.find(item => item.path === "/public/contact")?.body.message).toContain("Bevestigd contactadres: Havenstraat, Herten");
});

test("provider failure keeps manual marina requests available", async ({ page }) => {
  const writes = await fixture(page);
  await page.route("**/api/v1/marinas/search", route => route.fulfill({ status: 503, json: { error: { code: "GOOGLE_UNAVAILABLE", message: "Unavailable" } } }));
  await page.goto("/nl/dashboard/planning/appointments/new");
  await page.getByLabel("Jachthaven zoeken", { exact: true }).fill("Herten");
  await expect(page.getByText("Zoeken is niet beschikbaar. Kies een bestaande haven of voer er handmatig een in.")).toBeVisible();
  await page.getByText("Anders / haven handmatig invoeren", { exact: true }).click();
  await page.getByLabel("Havennaam", { exact: true }).fill("Offline marina request");
  await page.getByRole("button", { name: "Ter beoordeling voorstellen" }).click();
  await expect(page.getByText("Voorstel ingediend ter beoordeling.", { exact: true })).toBeVisible();
  expect(writes.some(item => item.path === "/appointments")).toBe(false);
});

test("review rejection uses the existing endpoint and hides queue from staff", async ({ page }) => {
  const writes = await fixture(page);
  await page.goto("/nl/dashboard/yachts/harbors");
  await page.getByLabel("Reden voor beoordeling").fill("Duplicate request");
  await page.getByRole("button", { name: "Verzoek afwijzen" }).click();
  await expect(page.getByText("Geen openstaande verzoeken.")).toBeVisible();
  expect(writes.find(item => item.path.endsWith("/review"))?.body).toEqual({ decision: "reject", reason: "Duplicate request" });
  await page.unroute("**/api/v1/**");
  const staffWrites = await fixture(page, "staff");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Havenplanning", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Havenverzoeken beoordelen", exact: true })).toHaveCount(0);
  expect(staffWrites.some(item => item.path.endsWith("/review"))).toBe(false);
});
