import { test, expect, type Page } from "@playwright/test";
const id = "01M75T152GVCB5ABQ9MAWJNMWP";
const yacht = "01M75W14D4SDKDCMCHAMZ59Z69";
async function setup(page: Page, matched = false) {
  const sends: string[] = [], queries: URLSearchParams[] = [];
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4398" }]);
  await page.route("**/api/v1/**", async route => {
    const url = new URL(route.request().url()), path = url.pathname.slice(7);
    const send = (data: unknown) => route.fulfill({ json: { data } });
    if (path === "/me") return send({ id: 2, display_name: "Deal reviewer", email: "broker@example.test", email_verified: true, status: "active", roles: [{ key: "super_admin", scope_type: "platform", scope_id: null }], capabilities: ["conversations.read", "cases.view", "offers.view"], readiness: {}, navigation: [], permission_version: 1, active_context: { scope_type: "platform", scope_id: null } });
    if (path === "/bootstrap") return send({ brand: {} });
    if (path === "/conversations/filters") return send({ mailboxes: [{ id, address: "sales@example.test" }], brokers: [{ id: 2, name: "Broker Two" }] });
    if (path === "/mailboxes") return send([{ id, address: "sales@example.test", status: "active" }]);
    if (path === "/listings") return send([{ id, yacht_id: yacht, title: "Canaran Schouw", status: "published", asking_price_minor: 4200000, currency: "EUR" }]);
    if (path === "/conversations") { queries.push(url.searchParams); return send([{ id, subject: "Yachtino inquiry", channel: "email", status: "open", unread: 1 }]); }
    if (path === "/conversations/" + id) return send({ id, subject: "Yachtino inquiry", channel: "email", status: "open", unread: 0, review_status: matched ? "matched" : "needs_review", case_id: matched ? id : null, messages: [{ id: "message", channel: "email", direction: "inbound", author_id: null, text: null, html: '<p>Mein Angebot: €42.000</p><img src="https://tracker.invalid/pixel"><script>window.compromised=true</script><a href="https://tracker.invalid">Offer</a>', from: { name: "Yachtino", address: "relay@example.test" }, to: ["sales@example.test"], subject: "Offer", created_at: "2026-11-25T08:00:00Z", attachments: [{ id: "photo", filename: "offer.png", mime: "image/png", scan_status: "clean", bytes: 100 }, { id: "pdf", filename: "listing.pdf", mime: "application/pdf", scan_status: "clean", bytes: 100 }, { id: "blocked", filename: "unsafe.png", mime: "image/png", scan_status: "infected", bytes: 100 }] }] });
    if (path === "/mail-intake/review") return send([{ conversation_id: id, message: { id: "source", direction: "inbound", author_id: null, text: "Original screenshot offer", channel: "email", created_at: null }, extraction: { fields: { amount_minor: 4200000, currency: "EUR", buyer_name: null }, confidence: .83, evidence: [{ type: "image_ocr", asset_id: "photo", text: "42.000 EUR" }], status: "needs_review", model: "extractor" }, candidates: [] }]);
    if (path === "/messages/message/attachments/photo") return send({ download_url: "http://127.0.0.1:4398/api/v1/messages/message/attachments/photo/download?signature=test", preview_url: "http://127.0.0.1:4398/api/v1/messages/message/attachments/photo/download?preview=1&signature=test" });
    if (path === "/messages/message/attachments/photo/download") return route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRZsAAAAASUVORK5CYII=", "base64") });
    if (path === "/messages/message/attachments/pdf") return send({ download_url: "http://127.0.0.1:4398/api/v1/messages/message/attachments/pdf/download?signature=test", preview_url: "http://127.0.0.1:4398/api/v1/messages/message/attachments/pdf/download?preview=1&signature=test" });
    if (path === "/messages/message/attachments/pdf/download") return route.fulfill({ contentType: "application/pdf", body: "%PDF-1.4\n%%EOF" });
    if (path === "/conversations/" + id + "/reply-drafts") return send([{ id: "draft", to: "buyer@example.test", subject: "Viewing request", body: "Thank you for your inquiry.", language: "de", template_key: "inquiry", status: "approved", version: 2 }]);
    if (path === "/reply-drafts/draft/send") { sends.push(path); return route.abort("timedout"); }
    const deal = { id, listing_id: id, stage: "offer_pending", status: "open", priority: "high", version: 1, broker_id: null, buyer_id: 3, seller_id: 4, last_activity_at: "2026-11-25T08:00:00Z" };
    if (path === "/cases") return send([deal]);
    if (path === "/calendar/events") return send({ events: [] });
    if (path === "/cases/" + id) return send(deal);
    if (path === "/dashboard/cases") return send({ open_cases: 1, open_offers: 1, proposed_offers_needing_review: 1 });
    return send([]);
  });
  return { sends, queries };
}

test("review shows safe HTML, source evidence and scanned image/PDF previews", async ({ page }, info) => {
  await setup(page);
  let tracking = 0; page.on("request", request => { if (request.url().includes("tracker.invalid")) tracking++; });
  await page.goto("/en/dashboard/messages?conversation=" + id);
  await expect(page.frameLocator('iframe[title="Original email"]').getByText("Mein Angebot: €42.000")).toBeVisible();
  await expect(page.getByText("83%", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Original source for this suggestion" })).toBeVisible();
  await expect(page.getByText("42.000 EUR", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "unsafe.png" }).getByRole("button", { name: "Preview attachment" })).toBeDisabled();
  const photo = page.getByRole("region", { name: "offer.png" });
  await photo.getByRole("button", { name: "Preview attachment" }).click();
  await expect(photo.getByRole("img")).toHaveAttribute("src", /^blob:/);
  await photo.getByRole("button", { name: "Close preview" }).click();
  await expect(photo.getByRole("img")).toHaveCount(0);
  const pdf = page.getByRole("region", { name: "listing.pdf" });
  await pdf.getByRole("button", { name: "Preview attachment" }).click();
  await expect(pdf.locator("iframe")).toHaveAttribute("src", /^blob:/);
  expect(tracking).toBe(0); expect(await page.evaluate(() => "compromised" in window)).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("inbox-evidence.png"), fullPage: true });
});

test("mailbox yacht and broker filters use server filtering", async ({ page }) => {
  const { queries } = await setup(page);
  await page.goto("/en/dashboard/messages");
  await page.getByRole("button", { name: /^More filters/ }).click();
  // D18: mailbox and broker are server-scoped choices (GET /conversations/filters), not typed references or numeric IDs.
  for (const [field, option] of [["Mailbox", "sales@example.test"], ["Yacht", "Canaran Schouw"], ["Broker", "Broker Two"]]) {
    await page.getByRole("combobox", { name: new RegExp("^" + field) }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  }
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect.poll(() => queries.some(query => query.get("mailbox_id") === id && query.get("yacht_id") === yacht && query.get("broker_id") === "2")).toBe(true);
});

test("uncertain send stays blocked after status refresh and page reload", async ({ page }) => {
  const { sends } = await setup(page, true);
  await page.goto("/en/dashboard/messages?conversation=" + id);
  await page.getByRole("button", { name: "Send approved reply", exact: true }).click();
  await page.getByRole("button", { name: "Confirm send", exact: true }).click();
  await expect.poll(() => sends.length).toBe(1);
  await expect(page.getByText("A send attempt is awaiting confirmation.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Refresh delivery status" }).click();
  await expect(page.getByRole("button", { name: "Send approved reply", exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("A send attempt is awaiting confirmation.", { exact: false })).toBeVisible();
  expect(sends).toHaveLength(1);
});

test("kanban and triage reuse case records without changing stages", async ({ page }, info) => {
  await setup(page);
  await page.goto("/en/dashboard/sales/dossiers");
  await page.getByRole("button", { name: "Kanban", exact: true }).click();
  await expect(page.locator(".deal-kanban").getByRole("button")).toHaveCount(1);
  await page.getByRole("button", { name: "Triage", exact: true }).click();
  await expect(page.locator(".deal-triage").getByRole("heading", { name: "Unassigned 1" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("deal-triage.png"), fullPage: true });
});
