import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

// Keep API interception deterministic. The separate PWA file tests real workers;
// worker-owned requests can bypass browser route fixtures, particularly in WebKit.
test.use({ serviceWorkers: "block" });

const sha = "a".repeat(40);
const brand = process.env.PLATFORM_BRAND ?? "nauticsecure";
const url = "/en/dashboard/admin?section=ops/quality";

async function setup(page: Page, options: { role?: string; ready?: boolean; conflict?: boolean; denied?: boolean } = {}) {
  const writes: { body: unknown; key?: string; csrf?: string }[] = [];
  const gateReads: string[] = [];
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "release-test", url: test.info().project.use.baseURL! }]);
  await page.route("**/api/v1/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(7);
    const send = (data: unknown) => route.fulfill({ json: { data } });
    if (path === "/me") return send({ id: "2", display_name: "Release reviewer", email: "qa@example.test", email_verified: true, status: "active",
      roles: [{ key: options.role ?? "super_admin", scope_type: "platform", scope_id: null }], capabilities: ["integrations.manage"],
      readiness: {}, navigation: [], permission_version: 1, active_context: { scope_type: "platform", scope_id: null } });
    if (path === "/bootstrap") return send({ brand: {} });
    if (path === "/admin/release/gate") {
      gateReads.push(new URL(request.url()).searchParams.get("build_sha")!);
      if (options.denied) return route.fulfill({ status: 403, json: { error: { code: "FORBIDDEN", message: "Release access denied." } } });
      return send({ build_sha: new URL(request.url()).searchParams.get("build_sha"), deployment_key: brand, ready: !!options.ready,
        blockers: options.ready ? [] : [{ code: "RELEASE_MATRIX_INCOMPLETE", detail: "Missing role coverage <img src=x onerror=alert(1)>" }],
        summary: { brand_suites: { nauticsecure: { playwright: { status: "PASS", tests: 8, failures: 0, errors: 0, skipped: 0, tool: "Playwright", environment: "ci", report_ref: "artifact:report.xml", report_sha256: "b".repeat(64) } }, schepenkring: { playwright: null } },
          release_matrix: { complete: !!options.ready, missing_cells: options.ready ? [] : [{ brand: "schepenkring", task: "T14", role: "buyer", browser: "webkit" }] },
          api: { not_tested: 330 }, findings_open: { P1: 1 }, scenarios: { NOT_RUN: 3 }, signoffs: [] } });
    }
    if (path === "/admin/release/signoffs" && request.method() === "POST") {
      writes.push({ body: request.postDataJSON(), key: request.headers()["idempotency-key"], csrf: request.headers()["x-xsrf-token"] });
      return options.conflict ? route.fulfill({ status: 409, json: { error: { code: "RELEASE_BLOCKED", message: "New blocker found." } } }) : send({ id: "decision" });
    }
    return send([]);
  });
  return { writes, gateReads };
}

/** Decision/brand/environment are Radix ui-select comboboxes (a button + listbox, not a native <select>): open, pick, verify. */
async function choose(page: Page, name: string, option: string) {
  const trigger = page.getByRole("combobox", { name, exact: true });
  await trigger.click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(trigger).toContainText(option);
}

async function openReview(page: Page) {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Release review", exact: true }).click();
  await page.getByLabel("Build SHA", { exact: true }).fill(sha);
  await page.getByRole("button", { name: "Review build", exact: true }).click();
}

test("blocked build shows both brands and missing matrix; no approval or unsafe markup", async ({ page }) => {
  const { writes } = await setup(page);
  await openReview(page);
  await expect(page.getByRole("status").filter({ hasText: "Release blocked" })).toBeVisible();
  // Approval is offered but disabled while the gate is blocked; picking it leaves the decision on "Reject release".
  const decision = page.getByRole("combobox", { name: "Decision", exact: true });
  await expect(decision).toContainText("Reject release");
  await decision.click();
  await expect(page.getByRole("option", { name: "Approve release", exact: true })).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("option", { name: "Approve release", exact: true }).click({ force: true });
  await page.keyboard.press("Escape");
  await expect(decision).toContainText("Reject release");
  await expect(page.getByRole("region", { name: "schepenkring suites" })).toContainText("NOT TESTED");
  await page.getByText("Missing task / role / browser coverage", { exact: false }).click();
  await expect(page.getByText("schepenkring · T14 · buyer · webkit")).toBeVisible();
  await expect(page.locator(".release-review img")).toHaveCount(0);
  expect(writes).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("ready build requires review notes and explicit confirmation, posts exact SHA with CSRF/idempotency", async ({ page }) => {
  const { writes } = await setup(page, { ready: true });
  await openReview(page);
  await choose(page, "Decision", "Approve release");
  await expect(page.getByRole("button", { name: "Record decision" })).toBeDisabled();
  await page.getByLabel("Review notes").fill("Reviewed independent evidence for this build.");
  await page.getByRole("checkbox", { name: "I reviewed the evidence for this build and brand." }).check();
  await page.getByRole("button", { name: "Record decision" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Release decision recorded." })).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({ body: { build_sha: sha, decision: "approved", notes: "Reviewed independent evidence for this build." }, csrf: "release-test" });
  expect(writes[0].key).toMatch(/^[0-9a-f-]{36}$/);
});

test("server conflict refreshes evidence and never displays a successful sign-off", async ({ page }) => {
  const { gateReads } = await setup(page, { ready: true, conflict: true });
  await openReview(page);
  await page.getByLabel("Review notes").fill("Reject pending independent testing.");
  await page.getByRole("checkbox", { name: "I reviewed the evidence for this build and brand." }).check();
  await page.getByRole("button", { name: "Record decision" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "New blocker found." })).toBeVisible();
  await expect(page.getByText("Release decision recorded.")).toHaveCount(0);
  await expect.poll(() => gateReads.length).toBeGreaterThan(1);
});

test("denied API evidence cannot enable sign-off", async ({ page }) => {
  await setup(page, { denied: true });
  await openReview(page);
  // A 403 from the gate is shown as the platform's role-access message (errorMessage), not the raw API text.
  await expect(page.getByRole("alert").filter({ hasText: "Your current role does not have access to this action or section." })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /Release blocked|Ready for final review/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Record decision" })).toHaveCount(0);
});

test("editing or refreshing the build clears review confirmation", async ({ page }) => {
  await setup(page, { ready: true });
  await openReview(page);
  const confirm = page.getByRole("checkbox", { name: "I reviewed the evidence for this build and brand." });
  await page.getByLabel("Review notes").fill("Reviewed this exact build.");
  await confirm.check();
  await page.getByLabel("Build SHA", { exact: true }).fill("b".repeat(40));
  await expect(confirm).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Record decision" })).toBeDisabled();
  await page.getByRole("button", { name: "Review build", exact: true }).click();
  await expect(page.locator(".release-build")).toContainText("b".repeat(40));
  await expect(page.getByLabel("Review notes")).toHaveValue("");
});

test("original JUnit evidence is uploaded as multipart with the selected build and brand", async ({ page }) => {
  await setup(page);
  let upload = "";
  let headers: Record<string, string> = {};
  // WebKit's interception protocol omits file bytes from postDataBuffer(). Observe
  // the actual transmitted multipart body at a disposable HTTP receiver instead.
  const receiver = createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", test.info().project.use.baseURL!);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-XSRF-TOKEN, Idempotency-Key");
    if (req.method === "OPTIONS") { res.writeHead(204).end(); return; }
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
    upload = Buffer.concat(chunks).toString();
    headers = Object.fromEntries(Object.entries(req.headers).map(([key, value]) => [key, String(value)]));
    res.writeHead(201, { "Content-Type": "application/json" }).end(JSON.stringify({ data: { status: "PASS", tests: 1 } }));
  });
  await new Promise<void>(resolve => receiver.listen(0, "127.0.0.1", resolve));
  const destination = `http://127.0.0.1:${(receiver.address() as AddressInfo).port}/api/v1/admin/qa/test-runs`;
  await page.route("**/api/v1/admin/qa/test-runs", route => {
    // The Quality Center summary also lists test runs (GET); only the evidence import (POST) goes to the receiver.
    if (route.request().method() !== "POST") return route.fallback();
    return route.continue({ url: destination });
  });
  try {
  await openReview(page);
  await page.getByText("Import executed test evidence", { exact: true }).click();
  await page.getByLabel("Executed tool and version").fill("Playwright 1.64.1");
  await page.getByLabel("Artifact reference").fill("artifact:frontend/report.xml");
  await choose(page, "Evidence brand", "Schepenkring");
  await choose(page, "Execution environment", "CI");
  const xml = '<testsuite tests="1"><testcase name="executed test" /></testsuite>';
  await page.getByLabel("JUnit XML report").setInputFiles({ name: "original.xml", mimeType: "application/xml", buffer: Buffer.from(xml) });
  await page.getByRole("button", { name: "Import evidence", exact: true }).click();
  await expect(page.getByText("Evidence imported.", { exact: true })).toBeVisible();
  expect(upload).toContain(xml); expect(upload).toContain(sha); expect(upload).toContain("schepenkring");
  expect(headers["content-type"]).toContain("multipart/form-data; boundary=");
  expect(headers["x-xsrf-token"]).toBe("release-test"); expect(headers["idempotency-key"]).toBeTruthy();
  } finally {
    receiver.closeAllConnections();
    await new Promise<void>(resolve => receiver.close(() => resolve()));
  }
});

for (const role of ["buyer", "seller", "marina", "broker"]) {
  test(`${role} cannot open release controls or request release evidence`, async ({ page }) => {
    const { gateReads, writes } = await setup(page, { role });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await expect(page.getByText("This area requires Super Admin access.", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Release review", exact: true })).toHaveCount(0);
    expect(gateReads).toEqual([]); expect(writes).toEqual([]);
  });
}

test("release controls meet automated WCAG 2.2 AA checks @accessibility", async ({ page }, info) => {
  await setup(page);
  await openReview(page);
  await expect(page.getByText("Release blocked", { exact: true })).toBeVisible();
  await page.getByText("Import executed test evidence", { exact: true }).click();
  const results = await new AxeBuilder({ page }).include(".release-review").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  await info.attach("axe-results", { body: JSON.stringify(results, null, 2), contentType: "application/json" });
  expect(results.violations).toEqual([]);
});
