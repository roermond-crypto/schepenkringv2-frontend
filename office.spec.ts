import { expect, test, type Page } from "@playwright/test";

const proposalId = "01M75T152GVCB5ABQ9MAWJNMWP";
const runId = "01M75W14D4SDKDCMCHAMZ59Z69";
const sourceUrl = "/api/v1/conversations/thread/messages";
const baseItem = { entity: { type: "message", id: "message" }, priority: "high", due_at: null, evidence_count: 1, ai_run_id: null, approval_required: true, state_version: 3, status: "open", assignee_id: null, snoozed_until: null };
const items = [{ ...baseItem, id: "ai_proposal_review:" + proposalId, kind: "ai_proposal_review", title: "Review screenshot offer" },
  { ...baseItem, id: "overdue_callback:case", kind: "overdue_callback", title: "Buyer callback" }];

async function setup(page: Page, options: { stale?: boolean; readonly?: boolean; image?: boolean; forbiddenEvidence?: boolean } = {}) {
  const requests: { path: string; body: Record<string, unknown>; key?: string }[] = [];
  let runStatus = "uncertain";
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4396" }]);
  await page.route("**/api/v1/**", async route => {
    const path = new URL(route.request().url()).pathname.slice(7);
    const method = route.request().method();
    const send = (data: unknown, status = 200) => route.fulfill({ status, json: { data } });
    if (method !== "GET") requests.push({ path, body: route.request().postDataJSON(), key: route.request().headers()["idempotency-key"] });
    if (path === "/me") return send({ id: "2", display_name: "Office tester", email: "office@example.test", email_verified: true, status: "active",
      roles: [{ key: options.readonly ? "broker" : "super_admin", scope_type: "platform", scope_id: null }],
      capabilities: options.readonly ? ["office.view"] : ["office.view", "office.act", "integrations.manage"], readiness: {}, navigation: [], permission_version: 1, active_context: { scope_type: "platform", scope_id: null } });
    if (path === "/bootstrap") return send({ brand: {} });
    if (path === "/office/brief") return send({ date: "2026-11-25", narrative: null, summary: { total: 2, due_today: 0, overdue: 1, tomorrow_visits: 0, unassigned: 2 } });
    if (path === "/office/actions" || path === "/office/search") return send(items);
    if (path === "/office/actions/bulk") return options.stale
      ? route.fulfill({ status: 409, json: { error: { code: "VERSION_CONFLICT", message: "A selected item changed." } } }) : send(items);
    if (path === "/ai/proposals/" + proposalId) return send({ id: proposalId, source_version: "source-v3", suggestion: { amount_minor: 4200000, currency: "EUR" }, evidence: [{ type: options.image ? "message_attachment" : "message", id: "message", at: "2026-11-25T08:00:00Z" }],
      evidence_sources: [{ type: options.image ? "message_attachment" : "message", id: "message", url: options.image ? "/api/v1/messages/message/attachments/image" : sourceUrl }], review_status: "pending", version: 3, expires_at: null });
    if (path === "/conversations/thread/messages") return options.forbiddenEvidence
      ? route.fulfill({ status: 403, json: { error: { code: "FORBIDDEN", message: "Forbidden" } } })
      : send([{ id: "message", text: "Mein Angebot: EUR 42.000 <script>window.compromised=true</script>", html: "<img src=https://tracker.invalid/pixel>" }]);
    if (path.endsWith("/attachments/image")) return route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRZsAAAAASUVORK5CYII=", "base64") });
    if (path === "/admin/ai/task-registry") return send([]);
    if (path === "/admin/ops/integrations") return send([
      { provider: "mollie", connection_ref: "failed-connection", capability: "payments", status: "down", stale: true, checked_at: "2026-11-24T08:00:00Z", last_error_at: "2026-11-24T08:00:00Z", error_code: "HTTP_503" },
      { provider: "mollie", connection_ref: "healthy-connection", capability: "payments", status: "ok", stale: false, checked_at: "2026-11-25T08:00:00Z", last_success_at: "2026-11-25T08:00:00Z" },
      { provider: "moneybird", connection_ref: "no-observations", capability: "invoices", status: "unknown", stale: true, checked_at: null, error_code: "NO_OBSERVATIONS" },
    ]);
    if (path === "/admin/ai/models") return send([]);
    if (path === "/admin/ai/budgets") return send({ version: 1, limit_usd_minor: 100, spent_usd_minor: 0, reserved_usd_minor: 5, alert_pct: 80, action: "pause" });
    if (path === "/admin/ai/usage") return send([{ id: runId, task_code: "mail.extract", model_id: "approved-model", status: runStatus, attempts: 1, input_tokens: 0, output_tokens: 0, cost_usd_minor: 0 }]);
    if (path === "/admin/ai/runs/" + runId + "/reconcile") { runStatus = "charged_no_output"; return send({ status: runStatus }); }
    if (path === "/ai/runs/" + runId + "/retry") return send({ queued: true }, 202);
    return send([]);
  });
  return requests;
}

test("bulk internal actions preserve source versions and clear selection after success", async ({ page }, info) => {
  const requests = await setup(page);
  await page.goto("/en/dashboard/admin?section=office");
  await page.getByRole("checkbox", { name: "Select: Review screenshot offer" }).check();
  await page.getByRole("checkbox", { name: "Select: Buyer callback" }).check();
  await page.getByRole("button", { name: "Assign selected to me", exact: true }).click();
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).toMatchObject({ path: "/office/actions/bulk", body: { items: items.map(item => ({ id: item.id, expected_version: 3 })), changes: { assignee_id: 2 } } });
  expect(requests[0].key).toBeTruthy();
  await expect(page.getByRole("button", { name: "Assign selected to me", exact: true })).toBeDisabled();
  await page.getByRole("checkbox", { name: "Select: Buyer callback" }).check();
  await page.getByRole("button", { name: "Snooze selected 24 hours", exact: true }).click();
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1].body.changes).toHaveProperty("snoozed_until");
  expect(requests.every(request => request.path === "/office/actions/bulk")).toBe(true);
  await expect(page.getByRole("button", { name: "Snooze selected 24 hours", exact: true })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("office-bulk.png"), fullPage: true });
});

test("stale bulk changes show conflict and allow reloading the current list", async ({ page }) => {
  await setup(page, { stale: true });
  await page.goto("/en/dashboard/admin?section=office");
  await page.getByRole("checkbox", { name: "Select: Buyer callback" }).check();
  await page.getByRole("button", { name: "Assign selected to me", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "A selected item changed." })).toBeVisible();
  await page.getByRole("button", { name: "Reload latest version" }).click();
  await expect(page.getByRole("checkbox", { name: "Select: Buyer callback" })).not.toBeChecked();
});

test("original mail appears beside the offer and untrusted markup stays plain text", async ({ page }, info) => {
  await setup(page);
  await page.goto("/en/dashboard/admin?section=office");
  await page.getByRole("button", { name: "View details", exact: true }).first().click();
  await page.getByRole("button", { name: "View original: message · message" }).click();
  await expect(page.locator(".office-plain-text")).toContainText("Mein Angebot: EUR 42.000 <script>");
  await expect(page.getByText("4200000", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => "compromised" in window)).toBe(false);
  await expect(page.locator('img[src*="tracker.invalid"]')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("office-evidence.png"), fullPage: true });
});

test("image evidence loads privately and closes cleanly", async ({ page }) => {
  await setup(page, { image: true });
  await page.goto("/en/dashboard/admin?section=office");
  await page.getByRole("button", { name: "View details", exact: true }).first().click();
  await page.getByRole("button", { name: "View original: message_attachment · message" }).click();
  await expect(page.getByRole("img", { name: "Original evidence" })).toHaveAttribute("src", /^blob:/);
  await page.getByRole("button", { name: "View original: message_attachment · message" }).click();
  await expect(page.getByRole("img", { name: "Original evidence" })).toHaveCount(0);
});

test("denied evidence is reported without showing the original", async ({ page }) => {
  await setup(page, { forbiddenEvidence: true });
  await page.goto("/en/dashboard/admin?section=office");
  await page.getByRole("button", { name: "View details", exact: true }).first().click();
  await page.getByRole("button", { name: "View original: message · message" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Evidence could not be loaded." })).toBeVisible();
  await expect(page.locator(".office-plain-text")).toHaveCount(0);
});

test("provider health retains observed failures alongside staleness and isolates connections", async ({ page }, info) => {
  await setup(page);
  await page.goto("/en/dashboard/admin?section=ops/integrations");
  const failed = page.getByRole("row").filter({ hasText: "failed-connection" });
  await expect(failed.locator('[data-status="down"]')).toBeVisible();
  await expect(failed).toContainText("HTTP_503");
  await expect(failed).toContainText("true");
  await expect(page.getByRole("row").filter({ hasText: "healthy-connection" }).locator('[data-status="ok"]')).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "no-observations" }).locator('[data-status="unknown"]')).toBeVisible();
  await page.screenshot({ path: info.outputPath("office-provider-health.png"), fullPage: true });
});

test("German office and permission-filtered controls work", async ({ page }, info) => {
  await setup(page, { readonly: true });
  await page.goto("/en/dashboard/admin?section=office");
  await page.getByLabel("Office language").selectOption("de");
  await expect(page.getByRole("heading", { name: "KI-Büro", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Arbeitsliste", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Auswahl mir zuweisen" })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: /^Auswählen:/ })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("office-german.png"), fullPage: true });
});

test("reconciliation settles known usage before a separate explicit retry", async ({ page }, info) => {
  const requests = await setup(page);
  await page.goto("/en/dashboard/admin?section=ai");
  await page.getByRole("button", { name: "Review recovery", exact: true }).click();
  await page.getByText("Reconcile provider outcome", { exact: true }).click();
  await page.getByLabel("Confirmed outcome").selectOption("charged");
  await page.getByLabel("Confirmed input tokens").fill("1000");
  await page.getByLabel("Confirmed output tokens").fill("200");
  await page.getByLabel("Provider evidence and reason").fill("Confirmed usage in provider console for this request");
  const fieldWidth = await page.getByLabel("Confirmed input tokens").evaluate(element => element.getBoundingClientRect().width);
  expect(fieldWidth).toBeGreaterThan(240);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("office-recovery.png"), fullPage: true });
  await page.getByRole("button", { name: "Settle reservation", exact: true }).click();
  await expect(page.getByRole("button", { name: "Queue a retry", exact: true })).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({ path: "/admin/ai/runs/" + runId + "/reconcile", body: { outcome: "charged", input_tokens: 1000, output_tokens: 200 } });
  await page.getByRole("button", { name: "Queue a retry", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Retry queued." })).toBeVisible();
  expect(requests[1].path).toBe("/ai/runs/" + runId + "/retry");
});
