import { test, expect, type Page } from "@playwright/test";

const id = "01K00000000000000000000003", branch = "01K00000000000000000000007";
const period = { from: "2026-11-01", to: "2026-11-25", timezone: "Europe/Amsterdam", currency: "EUR" };
async function workspace(page: Page, capabilities = ["analytics.view"]) {
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4416" }]);
  await page.route("**/api/v1/me*", route => route.fulfill({ json: { data: { id: "2", display_name: "Analytics tester", email: "tester@example.test", email_verified: true, status: "active", roles: [{ key: "super_admin", scope_type: "platform", scope_id: null }], capabilities, readiness: {}, permission_version: 1, active_context: { scope_type: "platform", scope_id: null }, navigation: [] } } }));
  await page.route("**/api/v1/bootstrap", route => route.fulfill({ json: { data: { brand: {} } } }));
  await page.route("**/api/v1/admin/analytics/**", route => {
    const url = new URL(route.request().url()), name = url.pathname.split("/").pop();
    let data: Record<string, unknown> = { period, freshness: { crm: { status: "live", stale: false, last_success_at: "2026-11-25T12:00:00Z" } } };
    if (name === "summary") data = { ...data, counts: { unique_new_leads: 12, closed_sales: 2, commission_minor: null }, traffic: { active_users: null, source: "NOT_CONNECTED" }, kpis: { visitor_to_lead_pct: { value: null, display: "NOT_CONNECTED", numerator: 12, denominator: null, sources: ["ga4", "crm"] } } };
    if (name === "sales") data = { ...data, closed_sales: 3, commission_minor: 120000, cohort: "sale_completed_at" };
    if (name === "funnel") data = { ...data, buyer: [{ stage: "unique_new_leads", count: 12, source: "crm" }], seller: [{ stage: "mandate_signed", count: 4, source: "crm" }] };
    if (name === "geography") data = { ...data, countries: "NOT_CONNECTED", devices: "INSUFFICIENT_DATA" };
    if (name === "search") data = { ...data, internal_search: [{ key: "smelne", eventCount: 7 }], zero_result_searches: "INSUFFICIENT_DATA", organic_search: [{ key: "yachts", clicks: 10, impressions: 100, ctr: 0.1, position: 2.5 }], demand_without_inventory: [] };
    if (name === "channels") data = { ...data, first_touch: [{ source: "google", medium: "organic", campaign: "none", leads: 6, closed_sales: 1 }], last_touch: [], ad_spend: "NOT_CONNECTED" };
    if (name === "listings" || name === id) data = { ...data, total: 26, limit: 25, offset: Number(url.searchParams.get("offset")), rows: [{ listing_id: id, title: "Smelne 950 AK", status: "published", detail_views: null, unique_leads: 2 }], ...(name === id ? { funnel: [{ stage: "viewing_booked", count: 1, source: "crm" }], dossier_link: "/admin/yachts/" + id } : {}) };
    if (name === "branches") data = { ...data, total: 1, branches: [{ branch_id: branch, name: "Rotterdam", unique_new_leads: 12, commission_minor: null }] };
    if (name === "data-quality") data = { ...data, issues: [{ severity: "warning", code: "STALE_SYNC", source: "ga4", detail: "Last sync is stale" }] };
    if (name === "sync-status") data = { ...data, connections: [], recent_runs: [] };
    if (name === "definitions") data = { lead_definition: "First buyer contact per listing episode", metrics: {} };
    if (name === "export") return route.fulfill({ contentType: "text/csv", body: "listing_id,title\n" + id + ",Smelne\n" });
    if (name === "ask") {
      expect(route.request().postDataJSON().question).not.toContain("person@example.test");
      data = { ai_status: "ANSWERED", answer: { answer: "There are 12 leads.", insufficient_data: false, findings: [{ statement: "12 leads in this cohort.", evidence_refs: ["analytics_summary"] }], suggestions: ["Review viewing attendance."] }, evidence: { analytics_summary: { period } } };
    }
    return route.fulfill({ json: { data } });
  });
}

test("eight reports share filters, drill down, paginate, export and explain evidence", async ({ page }, info) => {
  await workspace(page);
  await page.goto("/en/dashboard/admin?section=analytics&from=2026-11-01&to=2026-11-25", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Analytics & AI insights" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sales completed in period" })).toBeVisible();
  await expect(page.locator(".analytics-workspace").getByText("NOT_CONNECTED", { exact: true }).first()).toBeVisible();
  const filters = page.locator(".analytics-filters");
  await filters.getByLabel("Branch ID").fill(branch); await filters.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(new RegExp("branch_id=" + branch));
  for (const [name, heading] of [["Buyer & seller funnel", "Seller acquisition"], ["Visitors & geography", "Countries"], ["Search intelligence", "Google organic queries · Search Console"], ["Channels & ROI", "First-touch attribution"], ["Data quality", "Reporting issues"]]) {
    await page.getByRole("link", { name, exact: true }).click(); await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible(); expect(new URL(page.url()).searchParams.get("branch_id")).toBe(branch);
  }
  await page.getByRole("link", { name: "Yacht performance", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click(); await expect(page).toHaveURL(/offset=25/);
  await page.getByRole("link", { name: "Inspect yacht" }).click(); await expect(page.getByRole("heading", { name: "Yacht buyer funnel" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open yacht dossier" })).toHaveAttribute("href", "/en/dashboard/yachts/" + id);
  await page.getByRole("link", { name: "Branch performance", exact: true }).click(); await page.getByRole("link", { name: "Inspect branch" }).click(); await expect(page).toHaveURL(/view=summary/);
  const download = page.waitForEvent("download"); await page.getByRole("button", { name: "Yacht CSV", exact: true }).click(); expect((await download).suggestedFilename()).toContain("2026-11-01");
  await page.getByRole("link", { name: "AI analyst", exact: true }).click(); await page.getByLabel("Your question").fill("Explain leads for person@example.test"); await page.getByRole("button", { name: "Analyze reports" }).click();
  await expect(page.getByText("There are 12 leads.", { exact: true })).toBeVisible(); await expect(page.getByRole("link", { name: /Analytics Summary/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("analytics-analyst.png"), fullPage: true });
});

test("role denial and API denial do not display report data", async ({ page }) => {
  await workspace(page, []); await page.goto("/en/dashboard/admin?section=analytics", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("alert").filter({ hasText: "unavailable in your current role" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Conversion & marketing KPIs" })).toHaveCount(0);
  await workspace(page);
  await page.route("**/api/v1/admin/analytics/summary?*", route => route.fulfill({ status: 403, json: { error: { code: "ROLE_DENIED", message: "Analytics access denied" } } }));
  await page.reload({ waitUntil: "domcontentloaded" }); await expect(page.getByRole("alert").filter({ hasText: "Analytics access denied" })).toBeVisible();
});

test("consent gates Google, removes URL identifiers and retries a versioned withdrawal", async ({ page }) => {
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4416" }]);
  let googleLoads = 0, withdrawalFails = true;
  const requests: { body: Record<string, unknown>; version?: string }[] = [];
  await page.route("https://www.googletagmanager.com/**", route => { googleLoads++; return route.fulfill({ contentType: "application/javascript", body: "/* intercepted Google tag; no real collection */" }); });
  await page.route("**/api/v1/analytics/consent", route => {
    const body = route.request().postDataJSON(); requests.push({ body, version: route.request().headers()["if-match"] });
    if (body.consent_token && withdrawalFails) return route.fulfill({ status: 503, json: { error: { code: "UNAVAILABLE", message: "Offline" } } });
    return route.fulfill({ json: { data: { consent_token: body.consent_token ? null : "a".repeat(64), version: body.consent_token ? 2 : 1 } } });
  });
  await page.goto("/nl/jachten/smelne-950-ak?utm_source=google&utm_medium=cpc&email=private@example.test#secret", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Jouw privacykeuzes" })).toBeVisible(); expect(googleLoads).toBe(0);
  await page.getByRole("checkbox", { name: "Analytics", exact: true }).check(); await page.getByRole("button", { name: "Keuzes opslaan" }).click();
  await expect.poll(() => googleLoads).toBe(1);
  expect(requests[0].body).toMatchObject({ analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  const layer = await page.evaluate(() => JSON.stringify(window.dataLayer)); expect(layer).not.toContain("private@example.test"); expect(layer).not.toContain("#secret"); expect(layer).toContain("view_item");
  await page.getByRole("button", { name: "Cookievoorkeuren", exact: true }).click(); await page.getByRole("button", { name: "Optioneel weigeren" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Tracking is gepauzeerd" })).toBeVisible();
  expect(requests[1].version).toBe('"1"'); expect(requests[1].body.consent_token).toBe("a".repeat(64));
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("nauticsecure.analytics-consent.v1")!).pending)).toBe(true);
  withdrawalFails = false; await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("nauticsecure.analytics-consent.v1")!).pending)).toBe(false);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("nauticsecure.analytics-consent.v1")!)); expect(saved.states.analytics_storage).toBe("denied"); expect(saved.touch).toBeUndefined(); expect(saved.client_id).toBeUndefined(); expect(saved.version).toBe(2);
  expect(googleLoads).toBe(1);
});

test("seller intake sends consented attribution and drops it after withdrawal on retry", async ({ page }) => {
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4416" }]);
  await page.addInitScript(() => localStorage.setItem("nauticsecure.analytics-consent.v1", JSON.stringify({ states: { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" }, token: "a".repeat(64), version: 1, client_id: "123456.789012", session_id: "123456", touch: { source: "google", medium: "organic", landing_path: "/nl/yachts" } })));
  await page.route("https://www.googletagmanager.com/**", route => route.fulfill({ contentType: "application/javascript", body: "/* test */" }));
  const writes: { body: Record<string, unknown>; key?: string }[] = [];
  await page.route("**/api/v1/seller-intakes", route => {
    writes.push({ body: route.request().postDataJSON(), key: route.request().headers()["idempotency-key"] });
    return route.fulfill({ status: 503, json: { error: { code: "UNAVAILABLE", message: "Test retry" } } });
  });
  await page.route("**/api/v1/analytics/consent", route => route.fulfill({ json: { data: { consent_token: null, version: 2 } } }));
  await page.goto("/nl/verkopen/start", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Bootnaam", { exact: true }).fill("Blue Moon"); await page.getByLabel("Merk", { exact: true }).fill("Princess"); await page.getByLabel("Model", { exact: true }).fill("V40"); await page.getByLabel("Je naam", { exact: true }).fill("Seller"); await page.getByLabel("E-mailadres", { exact: true }).fill("seller@example.test");
  await page.getByRole("button", { name: "Gegevens opslaan en foto's toevoegen" }).click();
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0].body.attribution).toMatchObject({ consent_state: "granted", consent_token: "a".repeat(64), source: "google", landing_path: "/nl/yachts" });
  await page.getByRole("button", { name: "Cookievoorkeuren", exact: true }).click(); await page.getByRole("button", { name: "Optioneel weigeren" }).click();
  await expect(page.getByRole("button", { name: "Cookievoorkeuren", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Gegevens opslaan en foto's toevoegen" }).click(); await expect.poll(() => writes.length).toBe(2);
  expect(writes[1].body.attribution).toBeUndefined(); expect(writes[1].key).not.toBe(writes[0].key);
});
