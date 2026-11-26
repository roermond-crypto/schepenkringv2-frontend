import { expect, test, type Page } from "@playwright/test";

const id = "01M75T152GVCB5ABQ9MAWJNMWP";
const workflow = "01M75W14D4SDKDCMCHAMZ59Z69";
const nextWorkflow = "01M75W14D4SDKDCMCHAMZ59Z70";
const photo = "01M75W14D4SDKDCMCHAMZ59Z71";
const field = "01M75W14D4SDKDCMCHAMZ59Z72";
const suggestion = "01M75W14D4SDKDCMCHAMZ59Z73";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRZsAAAAASUVORK5CYII=", "base64");
const reviewPath = `/dashboard/intakes/${id}/review/${workflow}`;

async function fixture(page: Page, options: { auth?: number; conflict?: boolean; staleLink?: boolean; failedSubmit?: boolean; uploadFailure?: boolean } = {}) {
  await page.addInitScript(() => localStorage.setItem("nauticsecure.analytics-consent.v1", JSON.stringify({ states: { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" } })));
  const writes: { path: string; body: Record<string, unknown>; headers: Record<string, string> }[] = [];
  let version = 1;
  let status = "uploading";
  let uploaded = false;
  let failUpload = !!options.uploadFailure;
  let review = { id, version: 7, status: "broker_ready", snapshot_hash: "a".repeat(64), workflow_instance_id: options.staleLink ? nextWorkflow : workflow, approval_submission_id: null as string | null,
    snapshot: { core: { name: "Blue Moon", make: "Princess", model: "V40" }, copy: { nl: "Een zorgvuldig onderhouden boot. <script>Dit is tekst</script>" }, values: { [field]: 2 }, gallery: [{ id: photo, kind: "image", group: "exterior", tags: [], confidence: .91 }], field_manifest: { fields: [{ id: field, key: "cabins", type: "number", label_i18n: { nl: "Hutten" } }, { id: "unknown", key: "hours", type: "number", label_i18n: { nl: "Motoruren" } }] } } };
  let submission = { id: "consent", version: 1, status: "draft" };
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4417" }]);
  await page.route("**/api/v1/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(7);
    const method = request.method();
    const send = (data: unknown, code = 200) => route.fulfill({ status: code, json: { data } });
    const fail = (code: number, message: string) => route.fulfill({ status: code, json: { error: { code: "TEST_ERROR", message } } });
    const body = method !== "GET" && request.headers()["content-type"]?.includes("application/json") ? request.postDataJSON() : {};
    if (method !== "GET") writes.push({ path, body, headers: request.headers() });
    if (path === "/auth/csrf") return send(null);
    if (path === "/bootstrap") return send({ brand: {} });
    const quickDraft = { seller: { full_name: "Seller", email: "seller@example.test", phone: "+31612345678", preferred_language: "nl" }, boat: { make_or_description: "Princess", model: "V40", name: "Blue Moon" }, version };
    if (path === "/seller-intakes/quick-start" && method === "POST") return send({ intake_id: id, resume_token: "private-resume-token", upload_status: "saved", photos: [], thank_you: { body: "Je gegevens zijn opgeslagen." } }, 201);
    if (path === "/seller-intakes" && method === "POST") return send({ id, version, status, phase: "upload", resume_token: "private-resume-token", resume_expires_at: "2026-12-25T00:00:00Z" }, 201);
    if (path.startsWith(`/seller-intakes/${id}`)) {
      expect(request.headers()["x-intake-token"]).toBe("private-resume-token");
      if (path.endsWith("/completion")) return send({ intake_id: id, draft: quickDraft, progress: { done: 1, total: 3, percent: 33 }, items: [], uploads: { status: "saved", photos: [] } });
      if (path.endsWith("/status")) return send({ id, status, version, phase: "upload", resume_expires_at: "2026-12-25T00:00:00Z" });
      if (path.endsWith("/assets") && method === "GET") return send(uploaded ? [{ id: photo, kind: "image", status: "ready", session_version: version }] : []);
      if (path.endsWith("/assets") && method === "POST") {
        if (failUpload) { failUpload = false; return fail(503, "Upload unavailable"); }
        expect(request.headers()["content-type"]).toContain("multipart/form-data");
        uploaded = true; version++;
        return send({ id: photo, kind: "image", status: "ready", session_version: version }, 202);
      }
      if (path.endsWith("/submit")) {
        if (options.failedSubmit) return fail(503, "Submission unavailable");
        expect(request.headers()["if-match"]).toBe('"2"');
        status = "queued"; version++;
        return send({ id, status, version }, 202);
      }
    }
    if (path.startsWith("/ai-intake-sessions/")) {
      if (options.auth) return fail(options.auth, options.auth === 401 ? "Log in required" : "This review is unavailable");
      if (path.endsWith("/download")) return route.fulfill({ contentType: "image/png", headers: { "Content-Disposition": 'attachment; filename="evidence.image"', "Cache-Control": "private, no-store" }, body: png });
      if (path.endsWith("/suggestions")) return send([{ id: suggestion, field_id: field, value: 2, confidence: .94, blockers: [], review_status: "accepted" }]);
      if (method === "GET") return send(review);
      if (options.conflict) return fail(409, "The presentation changed");
      expect(request.headers()["if-match"]).toBe(`"${review.version}"`);
      if (path.endsWith("/photos/seller-corrections")) {
        expect(body.snapshot_hash).toBe("a".repeat(64));
        review = { ...review, version: 8, snapshot_hash: "b".repeat(64), workflow_instance_id: nextWorkflow, snapshot: { ...review.snapshot, gallery: [{ ...review.snapshot.gallery[0], group: body.photos[0].group }] } };
      }
      if (path.endsWith("/approval-form")) review = { ...review, version: review.version + 1, approval_submission_id: "consent" };
      if (path.endsWith("/seller-approval")) {
        expect(body.snapshot_hash).toBe(review.snapshot_hash);
        expect(submission.status).toBe("submitted");
        review = { ...review, version: review.version + 1, status: "seller_approved" };
      }
      if (path.endsWith("/request-changes")) review = { ...review, version: review.version + 1, status: "review_ready" };
      return send(review);
    }
    if (path.startsWith("/form-submissions/")) {
      if (method === "PATCH") { expect(body.answers).toContainEqual({ field_key: "approve_presentation", value: true }); expect(body.answers).toContainEqual({ field_key: "snapshot_hash", value: review.snapshot_hash }); submission.version++; }
      if (path.endsWith("/submit")) submission = { ...submission, version: submission.version + 1, status: "submitted" };
      return send(submission);
    }
    return fail(404, "Unmocked endpoint");
  });
  return writes;
}

async function start(page: Page) {
  await page.goto("/nl/verkopen/start");
  await page.getByText("Meer bootgegevens, adres en ligplaats (optioneel)", { exact: true }).click();
  await page.getByLabel("Bootnaam (optioneel)", { exact: true }).fill("Blue Moon");
  await page.getByLabel("Merk of omschrijving van je boot", { exact: true }).fill("Princess");
  await page.getByLabel("Model (optioneel)", { exact: true }).fill("V40");
  await page.getByLabel("Volledige naam", { exact: true }).fill("Seller");
  await page.getByLabel("E-mailadres", { exact: true }).fill("seller@example.test");
  await page.getByLabel("Telefoonnummer", { exact: true }).fill("+31612345678");
  await page.getByRole("checkbox", { name: "Ik geef toestemming om mijn" }).check();
  await page.getByRole("button", { name: "Meld mijn boot aan", exact: true }).click();
  await page.getByRole("button", { name: "Bekijk mijn aanmelding", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wat ontbreekt nog?" })).toBeVisible();
}

test("Quick Start saves privately, resumes and prepares only after scanned uploads", async ({ page }, testInfo) => {
  const writes = await fixture(page);
  await start(page);
  await page.locator('input[type="file"]').setInputFiles({ name: "boat.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Geselecteerde foto's opslaan", exact: true }).click();
  await expect(page.getByRole("button", { name: "Laat mijn bootpresentatie voorbereiden" })).toBeEnabled();
  expect(writes.filter(write => write.path.endsWith("/assets") && write.headers["content-type"]?.includes("multipart/form-data"))).toHaveLength(1);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Wat ontbreekt nog?" })).toBeVisible();
  expect(writes.filter(write => write.path === "/seller-intakes/quick-start")).toHaveLength(1);
  await page.getByRole("button", { name: "Laat mijn bootpresentatie voorbereiden" }).click();
  await expect(page.getByRole("status")).toContainText("Je bootpresentatie wordt voorbereid.");
  await page.screenshot({ path: testInfo.outputPath("thank-you.png"), fullPage: true });
  for (const write of writes) expect(write.headers["idempotency-key"]).toBeTruthy();
  expect(writes.find(write => write.path === "/seller-intakes/quick-start")?.headers["content-type"]).toContain("multipart/form-data");
});

test("failed upload retries with the same key and failed preparation stays recoverable", async ({ page }) => {
  const writes = await fixture(page, { uploadFailure: true, failedSubmit: true });
  await start(page);
  await page.locator('input[type="file"]').setInputFiles({ name: "boat.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Geselecteerde foto's opslaan", exact: true }).click();
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Geselecteerde foto's opslaan", exact: true }).click();
  await expect(page.getByRole("button", { name: "Laat mijn bootpresentatie voorbereiden" })).toBeEnabled();
  const uploads = writes.filter(write => write.path.endsWith("/assets"));
  expect(uploads).toHaveLength(2);
  expect(uploads[0].headers["idempotency-key"]).toBe(uploads[1].headers["idempotency-key"]);
  await page.getByRole("button", { name: "Laat mijn bootpresentatie voorbereiden" }).click();
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await expect(page.getByText("Je bootpresentatie wordt voorbereid.")).toHaveCount(0);
});

test("seller sees the draft, corrects groups, and approves the updated exact snapshot", async ({ page }, testInfo) => {
  const writes = await fixture(page);
  await page.goto(reviewPath);
  await expect(page.getByRole("heading", { name: "Princess V40" })).toBeVisible();
  await page.locator("figure img").scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator("figure img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText("Motoruren: nog onbekend")).toBeVisible();
  const approve = page.getByRole("button", { name: "Ik keur deze presentatie goed" });
  await expect(approve).toBeDisabled();
  await page.getByLabel("Fotogroep").selectOption("engine");
  await expect(page.getByRole("checkbox")).toBeDisabled();
  await page.getByRole("button", { name: "Fotogroepen opslaan" }).click();
  await expect(page.getByRole("heading", { name: "Motor", exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await page.screenshot({ path: testInfo.outputPath("seller-review.png"), fullPage: true });
  await page.getByRole("checkbox").check();
  await approve.click();
  await expect(page.getByRole("heading", { name: "Je goedkeuring is opgeslagen" })).toBeVisible();
  const approval = writes.find(write => write.path.endsWith("/seller-approval"));
  expect(approval?.body.snapshot_hash).toBe("b".repeat(64));
  expect(writes.filter(write => write.path.endsWith("/seller-approval"))).toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});

test("seller requests a field change without granting approval", async ({ page }) => {
  const writes = await fixture(page);
  await page.goto(reviewPath);
  await page.getByRole("combobox", { name: "Gegeven", exact: true }).selectOption(suggestion);
  await page.getByLabel("Wat moet er veranderen?").fill("Er zijn drie hutten, geen twee.");
  await page.getByRole("button", { name: "Wijziging aanvragen" }).click();
  await expect(page.getByText("Je wijzigingsverzoek is opgeslagen.", { exact: false })).toBeVisible();
  expect(writes.find(write => write.path.endsWith("/request-changes"))?.body.decisions).toEqual([{ suggestion_id: suggestion, decision: "reject", reason: "Er zijn drie hutten, geen twee." }]);
  expect(writes.some(write => write.path.endsWith("/seller-approval"))).toBeFalsy();
});

for (const auth of [401, 403, 410]) test(`review access failure ${auth} cannot approve`, async ({ page }) => {
  const writes = await fixture(page, { auth });
  await page.goto(reviewPath);
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ik keur deze presentatie goed" })).toHaveCount(0);
  if (auth === 401) await expect(page.getByRole("link", { name: "Inloggen", exact: true })).toHaveAttribute("href", /return=intake&next=/);
  expect(writes).toHaveLength(0);
});

test("superseded workflow link does not display or approve another draft", async ({ page }) => {
  await fixture(page, { staleLink: true });
  await page.goto(reviewPath);
  await expect(page.locator("main").getByRole("alert")).toContainText("vervangen");
  await expect(page.getByRole("checkbox")).toHaveCount(0);
});

test("version conflict blocks approval until the latest draft is loaded", async ({ page }) => {
  const writes = await fixture(page, { conflict: true });
  await page.goto(reviewPath);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Ik keur deze presentatie goed" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("presentation changed");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  expect(writes.some(write => write.path.endsWith("/seller-approval"))).toBeFalsy();
});
