import { expect, test, type Page } from "@playwright/test";

/**
 * Schepenkring public site against a stand-in public API (scripts/sk-site-api.mjs): office contact routing (SK-1),
 * office inventory from verified office assignments only (SK-2) and historical /aanbod-boten/* adverts resolved through
 * the Laravel legacy redirect map (SK-3). Browser API calls (the contact POST) are intercepted per test.
 */

const api = "http://127.0.0.1:4432";
const lelystadId = "01JSK7E1Y5TAD0000000000000";
type Sent = { path: string; body: Record<string, unknown> };

async function contactApi(page: Page, reply: (body: Record<string, unknown>) => { status: number; json: unknown } = body => ({ status: 201, json: { data: { conversation_id: "c1", status: "received", delivery: body.location_id ? "office" : "general", routed_office: body.location_id ? { location_id: body.location_id } : null } } })) {
  const sent: Sent[] = [];
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "sk-site", url: test.info().project.use.baseURL! }]);
  await page.route("**/api/v1/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(7);
    if (path === "/public/contact" && request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      sent.push({ path, body });
      const answer = reply(body);
      return route.fulfill({ status: answer.status, json: answer.json });
    }
    if (path === "/bootstrap") return route.fulfill({ json: { data: { brand: {} } } });
    if (path === "/me") return route.fulfill({ status: 401, json: { error: { code: "UNAUTHENTICATED", message: "Unauthenticated." } } });
    return route.fulfill({ json: { data: [] } });
  });
  return sent;
}

async function fillContact(page: Page, message = "Ik wil graag een bezichtiging plannen.") {
  const form = page.locator("form.sk-form");
  await form.getByLabel("Naam", { exact: true }).fill("Eva Visser");
  await form.getByLabel("E-mailadres", { exact: true }).fill("eva@example.test");
  await form.getByLabel("Uw bericht", { exact: true }).fill(message);
  await form.getByRole("checkbox").check();
  return form;
}

const apiLog = async (page: Page) => (await (await page.request.get(api + "/__log")).json()).data as string[];

test.describe("SK-1 office contact routing", () => {
  test("office with a public profile: confirms office delivery only after the API accepted location_id", async ({ page }) => {
    const sent = await contactApi(page);
    await page.goto("/nl/vestigingen/jachtmakelaardij-lelystad#contact");
    await expect(page.getByRole("heading", { name: "Stuur Schepenkring Lelystad een bericht" })).toBeVisible();
    await expect(page.getByTestId("sk-office-unbound")).toHaveCount(0);
    const form = await fillContact(page);
    await form.getByRole("button", { name: "Verstuur bericht" }).click();
    await expect(page.locator(".sk-receipt")).toContainText("Uw bericht staat in ons systeem klaar voor Schepenkring Lelystad.");
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toMatchObject({ location_id: lelystadId, office: lelystadId, send_confirmation: true });
    expect(String(sent[0].body.subject)).toContain("Schepenkring Lelystad");
  });

  test("a successful general receipt never confirms direct delivery", async ({ page }) => {
    await contactApi(page, () => ({ status: 201, json: { data: { delivery: "general", routed_office: null } } }));
    await page.goto("/nl/vestigingen/jachtmakelaardij-lelystad#contact");
    const form = await fillContact(page);
    await form.getByRole("button", { name: "Verstuur bericht" }).click();
    await expect(page.locator(".sk-receipt")).toContainText("niet rechtstreeks bij Schepenkring Lelystad");
  });

  test("office without a public profile: says up front and in the receipt that the central team forwards it", async ({ page }) => {
    const sent = await contactApi(page);
    await page.goto("/nl/vestigingen/jachtmakelaardij-heeg#contact");
    await expect(page.getByRole("heading", { name: "Stuur ons een bericht" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Stuur Schepenkring Heeg een bericht" })).toHaveCount(0);
    await expect(page.getByTestId("sk-office-unbound")).toContainText("Uw bericht gaat naar ons centrale team, dat het doorstuurt naar Schepenkring Heeg.");
    const form = await fillContact(page);
    await form.getByRole("button", { name: "Verstuur bericht" }).click();
    const receipt = page.locator(".sk-receipt");
    await expect(receipt).toContainText("niet rechtstreeks bij Schepenkring Heeg afgeleverd");
    await expect(receipt).not.toContainText("klaar voor Schepenkring Heeg");
    expect(sent).toHaveLength(1);
    expect(sent[0].body).not.toHaveProperty("location_id");
    // The office still travels for triage in the subject, first message line and page_url.
    expect(String(sent[0].body.subject)).toContain("Schepenkring Heeg");
    expect(String(sent[0].body.message)).toMatch(/^Vestiging: Schepenkring Heeg/);
  });

  test("an office the API no longer accepts (422 location_id) is not confirmed", async ({ page }) => {
    const sent = await contactApi(page, () => ({ status: 422, json: { error: { code: "VALIDATION_FAILED", message: "The given data was invalid.", details: { location_id: ["The selected location id is invalid."] } } } }));
    await page.goto("/nl/vestigingen/jachtmakelaardij-lelystad#contact");
    const form = await fillContact(page);
    await form.getByRole("button", { name: "Verstuur bericht" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Deze vestiging kan op dit moment geen berichten via de website ontvangen." })).toBeVisible();
    await expect(page.getByText("Uw bericht is ontvangen", { exact: true })).toHaveCount(0);
    expect(sent).toHaveLength(1);
  });

  test("general contact form: a chosen office without a profile gets the generic confirmation", async ({ page }) => {
    const sent = await contactApi(page);
    await page.goto("/nl/contact");
    const form = await fillContact(page);
    await form.getByLabel(/^Vestiging/).selectOption({ label: "Schepenkring Heeg" });
    await form.getByRole("button", { name: "Verstuur bericht" }).click();
    await expect(page.locator(".sk-receipt")).toContainText("niet rechtstreeks bij Schepenkring Heeg afgeleverd");
    expect(sent[0].body).not.toHaveProperty("location_id");
    await page.goto("/nl/contact");
    const again = await fillContact(page, "Tweede bericht voor Lelystad.");
    await again.getByLabel(/^Vestiging/).selectOption({ label: "Schepenkring Lelystad" });
    await again.getByRole("button", { name: "Verstuur bericht" }).click();
    await expect(page.locator(".sk-receipt")).toContainText("klaar voor Schepenkring Lelystad");
    expect(sent[1].body).toMatchObject({ location_id: lelystadId });
  });
});

test.describe("SK-2 office inventory from verified assignments", () => {
  test("office with a public profile lists its assigned boats and the API total", async ({ page }) => {
    await contactApi(page);
    await page.goto("/nl/vestigingen/jachtmakelaardij-lelystad");
    const boats = page.locator("#boten");
    await expect(boats.getByRole("status")).toHaveText("2 boten te koop in deze haven");
    await expect(boats.getByRole("link", { name: "Linssen Grand Sturdy 40" })).toBeVisible();
    await expect(boats.getByRole("link", { name: /Bekijk alle 2 boten in Lelystad/ })).toHaveAttribute("href", "/nl/yachts?office=jachtmakelaardij-lelystad");
    expect((await apiLog(page)).some(entry => entry.startsWith("/public/listings?") && entry.includes("office=jachtmakelaardij-lelystad"))).toBe(true);
  });

  test("office without a public profile shows no inventory or count and never matches town text", async ({ page }) => {
    await contactApi(page);
    await page.goto("/nl/vestigingen/jachtmakelaardij-heeg");
    const boats = page.locator("#boten");
    await expect(boats).toContainText("Het online aanbod van deze vestiging is nog niet aan de vestiging gekoppeld.");
    await expect(boats.getByRole("status")).toHaveCount(0);
    await expect(boats.locator(".sk-yacht")).toHaveCount(0);
    await expect(boats.getByRole("link", { name: "Volledig aanbod" })).toHaveAttribute("href", "/nl/yachts");
    // The API's town facet holds "Heeg" (5 boats), but no location-text listing read may happen for an office page.
    expect((await apiLog(page)).filter(entry => /^\/public\/listings\?.*location=/.test(entry))).toEqual([]);
  });
});

test.describe("SK-3 historical /aanbod-boten adverts", () => {
  test("a restored advert answers 301 to its own yacht page on this site", async ({ request }) => {
    const response = await request.get("/aanbod-boten/motorjachten/linssen-grand-sturdy-40", { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    const location = new URL(response.headers().location, test.info().project.use.baseURL);
    expect(location.origin).toBe(new URL(test.info().project.use.baseURL!).origin);
    expect(location.pathname).toBe("/nl/yachts/linssen/grand-sturdy-40/2008/linssen-grand-sturdy-40-ab12");
  });

  test("a withdrawn advert answers 410 Gone with noindex", async ({ request }) => {
    const response = await request.get("/aanbod-boten/zeiljachten/verkochte-hallberg-rassy", { maxRedirects: 0 });
    expect(response.status()).toBe(410);
    expect(response.headers()["x-robots-tag"]).toBe("noindex");
    expect(await response.text()).toContain('href="/nl/yachts"');
  });

  test("unknown adverts keep the catalogue redirect; foreign targets are never followed", async ({ request }) => {
    const unknown = await request.get("/aanbod-boten/onbekend/bestaat-niet", { maxRedirects: 0 });
    expect(unknown.status()).toBe(301);
    expect(new URL(unknown.headers().location, "http://x").pathname).toBe("/nl/yachts");
    const foreign = await request.get("/aanbod-boten/motorjachten/vreemde-host", { maxRedirects: 0 });
    expect(foreign.status()).toBe(302);
    expect(new URL(foreign.headers().location, "http://x").pathname).toBe("/nl/yachts");
    const overview = await request.get("/aanbod-boten", { maxRedirects: 0 });
    expect([301, 308]).toContain(overview.status());
    expect(new URL(overview.headers().location, "http://x").pathname).toBe("/nl/yachts");
  });
});
