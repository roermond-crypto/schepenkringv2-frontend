import { test, expect, type Page } from "@playwright/test";

const formId = "01KABCDEF0123456789ABCDEFGH";
const submissionId = "01KABCDEF0123456789ABCDEFGJ";
const schema = { default_locale: "nl", sections: [{ key: "identity", label_i18n: { nl: "Identiteit", en: "Identity" } }], fields: [
  { key: "entity_type", section_key: "identity", type: "single_select", classification: "personal", label_i18n: { nl: "Type", en: "Entity type" }, options: [{ key: "individual", label_i18n: { nl: "Persoon", en: "Individual" } }, { key: "company", label_i18n: { nl: "Bedrijf", en: "Company" } }] },
  { key: "company_registration", section_key: "identity", type: "short_text", classification: "personal", label_i18n: { nl: "Registratie", en: "Registration" }, visible_rule: true, required_rule: false },
] };

async function setup(page: Page, options: { identity?: string; availability?: string; conflict?: boolean; role?: string } = {}) {
  const writes: { path: string; body: any; version?: string; csrf?: string; key?: string }[] = [];
  const form = { id: formId, name: "Buyer KYC", key: "buyer_kyc", purpose: "kyc", target_type: "user", status: "active", version: 4, latest_version: { id: "v2", version_no: 2, status: "draft", schema } };
  let decided = false;
  const candidate = () => ({ id: "candidate", field_key: "occupation", version: decided ? 2 : 1, identity_status: options.identity ?? "corroborated", status: decided ? "accepted" : "pending", existing_value: "Verified existing answer", suggestions_json: [{ source_id: "source", value: "Captain", quote: "This person's occupation is Captain." }], decisions: [] });
  const run = () => ({ id: "run", submission_id: submissionId, status: "completed", version: 2, cost_usd_minor: 23, reserved_usd_minor: 0, source_stale: false, person_budget: { limit_usd_minor: 100, accounted_cost_usd_minor: 23, reserved_usd_minor: 0 }, candidates: [candidate()], sources: [{ id: "source", source_json: { url: "https://example.org/person", title: "Professional profile", excerpt: "This person's occupation is Captain.", observed_at: "2026-11-25T10:00:00Z" } }, { id: "unsafe", source_json: { url: "javascript:alert(1)", title: "Unsafe source", excerpt: "<img src=x onerror=alert(1)>" } }], calls: [], incident_history: [] });
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "forms-test", url: test.info().project.use.baseURL! }]);
  await page.route("**/api/v1/**", async route => {
    const request = route.request(); const path = new URL(request.url()).pathname.slice(7);
    const send = (data: unknown, meta?: unknown) => route.fulfill({ json: { data, meta } });
    if (request.method() !== "GET") writes.push({ path, body: request.postDataJSON(), version: request.headers()["if-match"], csrf: request.headers()["x-xsrf-token"], key: request.headers()["idempotency-key"] });
    if (path === "/me") return send({ id: "2", display_name: "Hassan QA", email: "qa@example.test", email_verified: true, status: "active", roles: [{ key: options.role ?? "super_admin", scope_type: "platform", scope_id: null }], capabilities: ["forms.manage", "kyc.review", "kyc.sensitive.read", "integrations.manage"], readiness: {}, navigation: [], permission_version: 1, active_context: { scope_type: "platform", scope_id: null } });
    if (path === "/bootstrap") return send({ brand: {} });
    if (path === "/forms") return send([form], { last_page: 1 });
    if (path === "/forms/" + formId) return options.conflict && request.method() === "PATCH" ? route.fulfill({ status: 409, json: { error: { code: "FORM_VERSION_CONFLICT", message: "Form changed by another editor." } } }) : send(form);
    if (path.endsWith("/preview")) return send({ visible_fields: ["entity_type"], missing_required: [], errors: {}, schema });
    if (path.endsWith("/schema")) return send({ schema });
    if (path === "/users") return send([{ id: "7", name: "Synthetic Client" }], { last_page: 1 });
    if (path.endsWith("/eligibility")) return send({ records: [{ user_id: 7, role: "buyer", display_name: "Synthetic Client", eligible: options.availability !== "unavailable", reason_code: options.availability === "unavailable" ? "POLICY_APPROVAL_REQUIRED" : null, submission_id: submissionId }] });
    if (path.endsWith("/bulk")) return send({ runs: [{ id: "run", status: "queued" }] });
    if (path === "/kyc/reviews") return send([{ submission_id: submissionId, role_key: "buyer", status: "under_review", submitted_at: "2026-11-25T10:00:00Z" }], { last_page: 1 });
    if (path === "/kyc/reviews/" + submissionId) return send({ submission_id: submissionId, role_key: "buyer", status: "under_review", version: 2, reviewer_id: "2", answers: [], evidence: [], reviews: [] });
    if (path.endsWith("/research-availability")) return send({ status: options.availability ?? "available", reason_code: options.availability === "unavailable" ? "POLICY_APPROVAL_REQUIRED" : null });
    if (path.endsWith("/research-runs") && request.method() === "POST") return send(run());
    if (path === "/kyc/research-runs") return send([]);
    if (path === "/kyc/research-runs/run") return send(run());
    if (path.endsWith("/decisions")) { if (options.conflict) return route.fulfill({ status: 409, json: { error: { code: "VERSION_CONFLICT", message: "Candidate changed." } } }); decided = true; return send(candidate()); }
    return send([]);
  });
  return writes;
}

async function openBuilder(page: Page) {
  await page.goto("/en/dashboard/admin?section=forms", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Buyer KYC", exact: true }).click();
}
async function openResearch(page: Page) {
  await page.goto("/en/dashboard/admin?section=forms/reviews", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: submissionId, exact: true }).click();
  await page.getByRole("button", { name: "Open research", exact: true }).click();
}

test("visual field conditions save a new draft with stable keys, version and CSRF", async ({ page }) => {
  const writes = await setup(page); await openBuilder(page);
  const field = page.getByRole("group", { name: "Registration", exact: true });
  await field.getByRole("combobox", { name: "Show field", exact: true }).selectOption("entity_type");
  await field.getByLabel("Condition value", { exact: true }).fill("company");
  await field.getByLabel("Required when visible").check();
  await page.getByLabel("Change reason", { exact: true }).fill("Conditional company registration field");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect.poll(() => writes.filter(w => w.path === "/forms/" + formId).length).toBe(1);
  const saved = writes.find(w => w.path === "/forms/" + formId)!;
  expect(saved).toMatchObject({ version: '"4"', csrf: "forms-test" }); expect(saved.key).toMatch(/^[a-f0-9-]{36}$/);
  expect(saved.body.schema.fields[1]).toMatchObject({ key: "company_registration", visible_rule: { field: "entity_type", op: "eq", value: "company" }, required_rule: { field: "entity_type", op: "eq", value: "company" } });
  expect(schema.fields[1].visible_rule).toBe(true);
});

test("translations, field registry and saved role preview work at mobile width", async ({ page }) => {
  await setup(page); await openBuilder(page);
  await page.getByRole("button", { name: "Translations", exact: true }).click();
  await expect(page.getByText("Missing DE translation; default language will be used.").first()).toBeVisible();
  await page.getByLabel("Field label (EN)").first().fill("Entity category");
  await page.getByRole("button", { name: "Role preview", exact: true }).click();
  await page.getByRole("combobox", { name: "Preview role", exact: true }).selectOption("seller");
  await page.getByRole("button", { name: "Render preview", exact: true }).click();
  await expect(page.getByRole("region", { name: "Role preview" }).getByRole("combobox", { name: "Type", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("stale form save reports conflict without claiming success", async ({ page }) => {
  await setup(page, { conflict: true }); await openBuilder(page);
  await page.getByLabel("Change reason", { exact: true }).fill("Update schema");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Form changed by another editor." })).toBeVisible();
  await page.getByRole("button", { name: "Load latest form (discard edits)" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Form changed by another editor." })).toHaveCount(0);
});

test("cited human decision requires identity confirmation and candidate If-Match", async ({ page }) => {
  const writes = await setup(page); await openResearch(page);
  await page.getByRole("button", { name: "Start person research", exact: true }).click();
  await expect(page.getByText("Verified existing answer", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Professional profile" }).first()).toHaveAttribute("href", "https://example.org/person");
  await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
  await expect(page.locator(".kyc-research img")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Suggestion decision", exact: true }).selectOption("accept");
  await page.getByLabel("Suggestion decision reason").fill("Confirmed independently using approved records.");
  await expect(page.getByRole("button", { name: "Record suggestion decision" })).toBeDisabled();
  await page.getByRole("checkbox", { name: /I independently confirmed/ }).check();
  await page.getByRole("button", { name: "Record suggestion decision" }).click();
  await expect.poll(() => writes.filter(w => w.path.endsWith("/decisions")).length).toBe(1);
  expect(writes.find(w => w.path.endsWith("/decisions"))).toMatchObject({ version: '"1"', body: { action: "accept", source_id: "source", identity_confirmed: true } });
  await expect(page.getByText("Decision: accepted", { exact: true })).toBeVisible();
});

test("ambiguous namesake cannot autofill; reject remains usable", async ({ page }) => {
  await setup(page, { identity: "ambiguous", role: "broker" }); await openResearch(page);
  await page.getByRole("button", { name: "Start person research", exact: true }).click();
  await expect(page.getByRole("option", { name: "Accept", exact: true })).toHaveAttribute("disabled", "");
  await expect(page.getByRole("option", { name: "Edit", exact: true })).toHaveAttribute("disabled", "");
  await expect(page.getByText("Manual identity review required. No autofill is available.")).toBeVisible();
});

test("legal gate blocks single and CRM bulk research", async ({ page }) => {
  const writes = await setup(page, { availability: "unavailable" }); await openResearch(page);
  await expect(page.getByText("Research blocked: POLICY APPROVAL REQUIRED")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start person research", exact: true })).toHaveCount(0);
  await page.goto("/en/dashboard/admin?section=forms", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Open CRM research" }).click();
  await page.getByLabel("Find existing CRM client").fill("Synthetic"); await page.getByRole("button", { name: "Search clients" }).click();
  await page.getByRole("checkbox", { name: "buyer", exact: true }).check();
  await page.getByRole("button", { name: "Check eligibility" }).click();
  await expect(page.getByRole("button", { name: "Start selected research" })).toBeDisabled();
  expect(writes.filter(w => w.path.endsWith("/bulk"))).toHaveLength(0);
});

test("bulk uses existing CRM IDs and requires a fresh eligibility check after selection changes", async ({ page }) => {
  const writes = await setup(page); await page.goto("/en/dashboard/admin?section=forms", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Open CRM research" }).click();
  await page.getByRole("button", { name: "Search clients" }).click();
  await page.getByRole("checkbox", { name: "buyer", exact: true }).check();
  await page.getByRole("button", { name: "Check eligibility" }).click();
  await page.getByRole("button", { name: "Start selected research" }).click();
  await expect(page.getByRole("status").filter({ hasText: "1 research runs queued." })).toBeVisible();
  expect(writes.find(w => w.path.endsWith("/bulk"))?.body).toEqual({ records: [{ user_id: 7, role: "buyer" }], purpose: "kyc_due_diligence" });
  expect(writes.some(w => w.path === "/users")).toBe(false);
});

test("research rate limit and provider failures stop pending state and allow a deliberate retry", async ({ page }) => {
  await setup(page); await openResearch(page);
  let status = 429;
  await page.route("**/api/v1/kyc/reviews/" + submissionId + "/research-runs", route => route.fulfill({ status, json: { error: { code: "RESEARCH_UNAVAILABLE", message: "Research temporarily unavailable." }, meta: { request_id: "synthetic-trace" } } }));
  const start = page.getByRole("button", { name: "Start person research", exact: true });
  await start.click();
  await expect(page.getByRole("alert").filter({ hasText: "Too many requests." })).toBeVisible();
  await expect(start).toBeEnabled();
  status = 503; await start.click();
  await expect(page.getByRole("alert").filter({ hasText: "The API is unavailable." })).toContainText("synthetic-trace");
  await expect(start).toBeEnabled();
  await expect(page.getByRole("region", { name: "Research run", exact: true })).toHaveCount(0);
});

for (const role of ["buyer", "seller"]) test(`${role} draft autosaves after idle and reloads authoritative answers after conflict`, async ({ page }) => {
  await setup(page, { role });
  let version = 1; let answer = ""; let stale = false; const saves: unknown[] = [];
  const submission = () => ({ id: submissionId, role_key: role, status: "draft", version, schema: { default_locale: "nl", sections: [{ key: "identity", label_i18n: { en: "Identity" }, repeatable: false }], fields: [{ key: "name", section_key: "identity", type: "short_text", label_i18n: { en: "Full name" } }] }, answers: answer ? [{ field_key: "name", value: answer }] : [], visible_fields: ["name"], redacted_fields: [], missing_required: answer ? [] : ["name"], reviews: [] });
  await page.route("**/api/v1/kyc/status?**", route => route.fulfill({ json: { data: { role_key: role, status: "in_progress", submission_id: submissionId, expires_at: null } } }));
  await page.route("**/api/v1/form-submissions/" + submissionId, route => {
    if (route.request().method() === "PATCH") {
      saves.push(route.request().postDataJSON());
      if (stale) { version = 8; answer = "Latest server answer"; return route.fulfill({ status: 409, json: { error: { code: "FORM_VERSION_CONFLICT", message: "Submission changed." } } }); }
      version++; answer = route.request().postDataJSON().answers[0].value;
    }
    return route.fulfill({ json: { data: submission() } });
  });
  await page.goto("/en/dashboard/kyc", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Open submission", exact: true }).click();
  await page.getByLabel("Full name *", { exact: true }).fill("Synthetic Person");
  await expect.poll(() => saves.length).toBe(1);
  await expect(page.getByRole("status").filter({ hasText: "Draft saved." })).toBeVisible();
  expect(saves[0]).toMatchObject({ answers: [{ field_key: "name", value: "Synthetic Person" }] });
  stale = true;
  await page.getByLabel("Full name", { exact: true }).fill("Stale change");
  await expect(page.getByRole("alert").filter({ hasText: "Submission changed." })).toBeVisible();
  await page.getByRole("button", { name: "Load latest version" }).click();
  await expect(page.getByLabel("Full name", { exact: true })).toHaveValue("Latest server answer");
});
