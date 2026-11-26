import { test, expect, type Page, type Route } from "@playwright/test";
const id = "01KAZ000000000000000000001";
const templateId = "01KAZ000000000000000000002";
const versionId = "01KAZ000000000000000000003";
const signedId = "01KAZ000000000000000000004";
const certId = "01KAZ000000000000000000005";
const respond = (route: Route, data: unknown, status = 200) => route.fulfill({status, json: {data}});
const agreement = {id, status: "partially_signed", label: "buyer_signed", type: "sale_agreement", locale: "nl-NL", case_id: "01KAZ000000000000000000006", template_version_id: versionId, version: 4, amount_minor: 4200000, currency: "EUR", rendered_sha256: "a".repeat(64), provenance: {"offer.accepted_price": {source: "offer_version.amount_minor", source_id: "accepted-v3"}}, envelope: {status: "sent"}, signers: [{id: "buyer", legal_name: "Verified Buyer", party_role: "buyer", signing_order: 1, status: "signed", signed_at: "2026-11-18T08:00:00Z"}, {id: "seller", legal_name: "Verified Seller", party_role: "seller", signing_order: 2, status: "pending", signed_at: null}], documents: [] as {id: string; kind: string; sha256: string; verified_at: string}[]};
const template = {id: templateId, title: "Approved NL purchase", type: "sale_agreement", locale: "nl-NL", status: "active", active_version_id: versionId, version: 1};
const version = {id: versionId, template_id: templateId, version_number: 4, status: "published", sha256: "b".repeat(64), source_reference: "Legal-owner approved v4", required_signer_roles: ["buyer", "seller"], signature_policy: {order: "sequential", authentication_level: "email", four_eyes: true, expires_days: 30}, variables: [], document: [{type: "paragraph", text: "Approved fixture text"}, {type: "signature", role: "buyer"}, {type: "signature", role: "seller"}], layout: {page_numbers: true, margin_mm: 20}, read_only: true};
async function setup(page: Page, role = "broker") {
  await page.context().addCookies([{name: "XSRF-TOKEN", value: "fixture", url: "http://127.0.0.1:4398"}]);
  await page.route("**/api/v1/**", route => {
    const path = new URL(route.request().url()).pathname.slice(7);
    const staff = ["broker", "location_manager", "super_admin"].includes(role);
    if (path === "/me") return respond(route, {id: "1", display_name: "Contract tester", email: "contract@example.test", email_verified: true, status: "active", roles: [{key: role, scope_type: role === "location_manager" ? "location" : "platform", scope_id: null}], capabilities: ["contracts.view", ...(staff ? ["contracts.draft", "contracts.approve", "contracts.send", "contracts.void"] : []), ...(role === "super_admin" ? ["contracts.template_manage", "contracts.template_approve", "contracts.template_publish", "integrations.manage"] : [])], readiness: {[role]: {mode: "full", state: "complete"}}, permission_version: 1, active_context: {scope_type: "platform", scope_id: null}, navigation: []});
    if (path === "/bootstrap") return respond(route, {brand: {}});
    if (path === "/contracts") return respond(route, [agreement]);
    if (path === "/contracts/" + id) return respond(route, {...agreement, provenance: staff ? agreement.provenance : null});
    if (path.endsWith("/timeline")) return respond(route, [{id: "audit", type: "contract.partially_signed", occurred_at: "2026-11-18T08:00:00Z", status: "partially_signed"}]);
    if (path === "/contract-templates") return respond(route, [template]);
    if (path === "/contract-templates/" + templateId + "/versions") return respond(route, [version]);
    if (path === "/contract-template-versions/" + versionId) return respond(route, version);
    if (path === "/contract-variable-catalog") return respond(route, []);
    if (["/contract-connections", "/conversations", "/notifications"].includes(path)) return respond(route, []);
    return route.fulfill({status: 404, json: {error: {code: "NOT_VISIBLE", message: "Not visible"}}});
  });
}
const draftContext = {case: {id: agreement.case_id, version: 9, status: "open"}, templates: [{template_version_id: versionId, template_id: templateId, version_number: 4, title: template.title, type: "sale_agreement", locale: "nl-NL", required_signer_roles: ["buyer", "seller"], signing_order: "sequential", authentication_level: "email", four_eyes: true}], accepted_offer: {offer_version_id: signedId, revision: 3, amount_minor: 4200000, currency: "EUR"}, workflow_step: null, parties: [{party_role: "buyer", user_id: 11, display_name: "Verified Buyer", email_verified: true, kyc_status: "approved", verified_address: true, verified_phone: true}, {party_role: "seller", user_id: 12, display_name: "Verified Seller", email_verified: true, kyc_status: "approved", verified_address: true, verified_phone: true}], amendable_contracts: [], defaults: {template_version_id: versionId}};
const sourcePreview = {ready: true, missing: [], values: {"offer.accepted_price": {value: 4200000, formatted: "€42,000.00", source: "offer_version.amount_minor", source_id: signedId}}};
const personal = "/en/dashboard/documents";
const studio = "/en/dashboard/admin/contracts";

for (const role of ["buyer", "seller", "broker", "location_manager", "super_admin"]) test(`${role} sees verified status without treating one signature as completion`, async ({page}, info) => {
  await setup(page, role); await page.goto(role === "buyer" || role === "seller" ? personal : studio);
  await page.getByRole("button", {name: /Buyer signed.*sale agreement/}).click();
  await expect(page.getByRole("region", {name: "Agreement details"}).getByText("Buyer signed", {exact: true})).toBeVisible();
  await expect(page.getByText(/Returning from DocuSign does not confirm completion/)).toBeVisible();
  await expect(page.getByRole("button", {name: "signed_pdf", exact: true})).toHaveCount(0);
  if (["buyer", "seller"].includes(role)) {
    await expect(page.getByRole("button", {name: "Void agreement"})).toHaveCount(0);
    await expect(page.getByText("Source provenance")).toHaveCount(0);
  }
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.evaluate(() => document.body.clientWidth));
  await page.screenshot({path: info.outputPath(role + ".png"), fullPage: true});
});

test("send waits for authoritative completion and supplies ETag and idempotency", async ({page}) => {
  await setup(page);
  let record = {...agreement, status: "approved", label: "approved"};
  await page.route("**/api/v1/contracts/" + id, route => respond(route, record));
  let sends = 0;
  await page.route("**/api/v1/contracts/" + id + "/send", route => {
    sends++;
    expect(route.request().headers()["if-match"]).toBe('"4"');
    expect(route.request().headers()["idempotency-key"]).toBeTruthy();
    record = {...record, status: "issuing", label: "issuing"};
    return respond(route, {id, status: "issuing"}, 202);
  });
  await page.goto(studio); await page.getByRole("button", {name: /Buyer signed.*sale agreement/}).click();
  await page.getByRole("button", {name: "Send with DocuSign"}).click();
  await expect(page.getByRole("region", {name: "Agreement details"}).getByText("Preparing envelope", {exact: true})).toBeVisible();
  await expect(page.getByRole("button", {name: "Send with DocuSign"})).toHaveCount(0); expect(sends).toBe(1);
});

test("published versions are read only and revisions create drafts", async ({page}) => {
  await setup(page, "super_admin"); await page.goto(studio);
  await page.getByRole("button", {name: "Templates", exact: true}).click();
  await page.getByRole("button", {name: /Approved NL purchase/}).click();
  await page.getByRole("button", {name: "V4 · Published"}).click();
  await expect(page.getByRole("textbox", {name: "Legal source reference"})).toBeDisabled();
  await expect(page.getByRole("button", {name: "Publish version"})).toHaveCount(0);
  await page.getByRole("button", {name: "Revise as new draft"}).click();
  await expect(page.getByRole("textbox", {name: "Legal source reference"})).toBeEnabled();
  await expect(page.getByRole("button", {name: "Save new draft"})).toBeEnabled();
});

for (const code of [403, 409, 503]) test(`API ${code} shows a recoverable error`, async ({page}) => {
  await setup(page); await page.route("**/api/v1/contracts?**", route => route.fulfill({status: code, json: {error: {code: code === 409 ? "VERSION_CONFLICT" : "ROLE_DENIED", message: "Contract access failed"}}}));
  await page.goto(personal);
  await expect(page.locator(".contract-studio [role=alert]")).toBeVisible(); await expect(page.getByRole("button", {name: "Try again"})).toBeVisible();
});

test("private download uses the signed route and ignores an external origin", async ({page}) => {
  await setup(page); let requested = false;
  await page.route("**/api/v1/contracts/" + id + "/documents/rendered", route => respond(route, {download_url: "https://backend.example.test/api/v1/contracts/" + id + "/documents/rendered/download?signature=fixture"}));
  await page.route("**/api/v1/contracts/" + id + "/documents/rendered/download?**", route => {requested = true; return route.fulfill({body: "%PDF-1.7\nfixture", headers: {"content-type": "application/pdf", "content-disposition": "attachment; filename=contract.pdf"}});});
  await page.goto(personal); await page.getByRole("button", {name: /Buyer signed.*sale agreement/}).click();
  const download = page.waitForEvent("download"); await page.getByRole("button", {name: "Download frozen PDF"}).click(); await download;
  expect(requested).toBe(true);
});

test("interface language changes preserve the approved legal locale", async ({page}) => {
  await setup(page); await page.goto(personal); await page.getByLabel("Interface language").selectOption("de");
  await expect(page.getByRole("heading", {name: "Meine Dokumente"})).toBeVisible();
  await expect(page.getByRole("button", {name: /Käufer hat unterschrieben/})).toContainText("nl-NL");
});

test("provider completion awaiting archive does not expose completed downloads", async ({page}) => {
  await setup(page);
  await page.route("**/api/v1/contracts/" + id, route => respond(route, {...agreement, status: "verification_pending", label: "verification_pending", signers: agreement.signers.map(signer => ({...signer, status: "signed"}))}));
  await page.goto(personal); await page.getByRole("button", {name: /Buyer signed.*sale agreement/}).click();
  await expect(page.getByRole("region", {name: "Agreement details"}).getByText("Awaiting verification", {exact: true})).toBeVisible();
  await expect(page.getByRole("button", {name: "Signed PDF", exact: true})).toHaveCount(0);
  await expect(page.getByRole("button", {name: "Completion certificate"})).toHaveCount(0);
});

test("completed evidence offers separate PDF and certificate downloads", async ({page}) => {
  await setup(page, "buyer");
  const documents = [{id: signedId, kind: "signed_pdf", sha256: "c".repeat(64), verified_at: "2026-11-18T09:00:00Z"}, {id: certId, kind: "certificate", sha256: "d".repeat(64), verified_at: "2026-11-18T09:00:00Z"}];
  await page.route("**/api/v1/contracts/" + id, route => respond(route, {...agreement, status: "completed", label: "completed", documents}));
  await page.goto(personal); await page.getByRole("button", {name: /Buyer signed.*sale agreement/}).click();
  await expect(page.getByRole("button", {name: "Signed PDF", exact: true})).toBeVisible();
  await expect(page.getByRole("button", {name: "Completion certificate"})).toBeVisible();
  await expect(page.getByRole("button", {name: "Send with DocuSign"})).toHaveCount(0);
});

test("unknown contracts fail closed without showing a signer", async ({page}) => {
  await setup(page, "buyer"); await page.route("**/api/v1/contracts/" + id, route => route.fulfill({status: 404, json: {error: {code: "NOT_VISIBLE", message: "Contract not visible"}}}));
  await page.goto(personal + "?contract=" + id);
  await expect(page.getByText("Contract not visible")).toBeVisible({timeout: 30000}); await expect(page.getByText("Verified Seller")).toHaveCount(0);
});

test("a stale approval shows conflict and retains the server status", async ({page}) => {
  await setup(page); await page.route("**/api/v1/contracts/" + id, route => respond(route, {...agreement, status: "awaiting_internal_approval", label: "awaiting_internal_approval"}));
  await page.route("**/api/v1/contracts/" + id + "/approve", route => route.fulfill({status: 409, json: {error: {code: "VERSION_CONFLICT", message: "The contract changed."}}}));
  await page.goto(studio); await page.getByRole("button", {name: /Buyer signed.*sale agreement/}).click(); await page.getByRole("button", {name: "Approve", exact: true}).click();
  await expect(page.getByText(/Reload the latest record before retrying/)).toBeVisible();
  await expect(page.getByRole("region", {name: "Agreement details"}).getByText("Awaiting approval", {exact: true})).toBeVisible();
});

test("draft creation uses case parties and preserves its idempotency key after an outage", async ({page}) => {
  await setup(page);
  const caseId = agreement.case_id;
  await page.route("**/api/v1/cases/" + caseId + "/contracts/context", route => respond(route, draftContext));
  await page.route("**/api/v1/cases/" + caseId + "/contracts/preview", route => respond(route, sourcePreview));
  const keys: string[] = [];
  await page.route("**/api/v1/cases/" + caseId + "/contracts", route => {
    const body = route.request().postDataJSON();
    expect(body.expected_case_version).toBe(9);
    expect(body.signers).toEqual([{party_role: "buyer", user_id: 11, order: 1}, {party_role: "seller", user_id: 12, order: 2}]);
    expect(body).not.toHaveProperty("amount_minor");
    keys.push(route.request().headers()["idempotency-key"]);
    return keys.length === 1 ? route.fulfill({status: 503, json: {error: {code: "SIGNING_PROVIDER_UNAVAILABLE", message: "Unavailable"}}}) : respond(route, {id, status: "draft"}, 201);
  });
  await page.goto(studio); await page.getByText("Generate a contract draft", {exact: true}).click();
  await page.getByLabel("Case reference", {exact: true}).fill(caseId); await page.getByRole("button", {name: "Load verified case"}).click();
  await expect(page.getByLabel("Published template", {exact: true})).toHaveValue(versionId);
  await expect(page.getByRole("button", {name: "Generate frozen draft PDF"})).toHaveCount(0);
  await page.getByRole("button", {name: "Review source values"}).click();
  await expect(page.getByRole("region", {name: "Source preview"})).toContainText("offer_version.amount_minor");
  await page.getByRole("button", {name: "Generate frozen draft PDF"}).click();
  await expect(page.getByText("The API is unavailable. Try again shortly.")).toBeVisible();
  await page.getByRole("button", {name: "Generate frozen draft PDF"}).click();
  await expect(page.getByRole("region", {name: "Agreement details"})).toBeVisible();
  expect(keys).toHaveLength(2); expect(keys[0]).toBe(keys[1]);
});

test("studio filters are sent before pagination and completed status stays scoped", async ({page}) => {
  await setup(page);
  const queries: URLSearchParams[] = [];
  await page.route("**/api/v1/contracts?**", route => {queries.push(new URL(route.request().url()).searchParams); return respond(route, []);});
  await page.goto(studio);
  await expect.poll(() => queries.at(-1)?.get("tab")).toBe("sent");
  await page.getByLabel("Legal locale", {exact: true}).selectOption("de-DE");
  await expect.poll(() => queries.at(-1)?.get("locale")).toBe("de-DE");
  await page.getByRole("button", {name: "Completed", exact: true}).click();
  await expect.poll(() => queries.at(-1)?.get("tab")).toBe("completed");
  await expect(page.getByLabel("Status", {exact: true}).locator("option")).toHaveCount(2);
  await page.getByRole("button", {name: "Issues", exact: true}).click();
  await expect.poll(() => queries.at(-1)?.get("tab")).toBe("issues");
});

test("missing source data blocks freezing and draft has no address override", async ({page}) => {
  await setup(page);
  await page.route("**/api/v1/cases/" + agreement.case_id + "/contracts/context", route => respond(route, draftContext));
  await page.route("**/api/v1/cases/" + agreement.case_id + "/contracts/preview", route => respond(route, {...sourcePreview, ready: false, missing: ["seller.address"]}));
  await page.goto(studio + "?case=" + agreement.case_id);
  await page.getByText("Generate a contract draft", {exact: true}).click();
  await page.getByRole("button", {name: "Review source values"}).click();
  await expect(page.getByText("Missing required data: seller.address")).toBeVisible();
  await expect(page.getByRole("button", {name: "Generate frozen draft PDF"})).toBeDisabled();
  await expect(page.locator('input[name$="_address"]')).toHaveCount(0);
});

test("reissue uses version and reason then opens the linked draft", async ({page}) => {
  await setup(page);
  await page.route("**/api/v1/contracts/" + signedId, route => respond(route, {...agreement, id: signedId, status: "draft", label: "draft"}));
  await page.route("**/api/v1/contracts/" + id + "/reissue", route => {
    expect(route.request().headers()["if-match"]).toBe('"4"');
    expect(route.request().headers()["idempotency-key"]).toBeTruthy();
    expect(route.request().postDataJSON()).toEqual({reason: "Verified party changed"});
    return respond(route, {...agreement, id: signedId}, 201);
  });
  await page.goto(studio); await page.getByRole("button", {name: /Buyer signed.*sale agreement/}).click();
  await page.getByLabel("Reason for reissue", {exact: true}).fill("Verified party changed");
  await page.getByRole("button", {name: "Reissue as linked draft"}).click();
  await expect(page.getByRole("region", {name: "Agreement details"})).toContainText(signedId);
});

