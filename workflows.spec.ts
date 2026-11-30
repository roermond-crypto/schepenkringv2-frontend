import { expect, test, type Page } from "@playwright/test";
import { initialGraph, initialMail } from "./app/workflows";
import type { Definition } from "./app/workflows";

const workflow: Definition = { id: "01M75T152GVCB5ABQ9MAWJNMWP", key: "buyer_onboarding", name: "Buyer onboarding", category: "onboarding", target_role_group: "buyer", status: "draft", version: 5, active_version_id: null, latest_version: { id: "01M75T152ZGJ4JYGZAWDM4VCV2", version_no: 2, status: "draft", schema: initialGraph() } };
const template: Definition = { ...workflow, id: "01M75W14D4SDKDCMCHAMZ59Z69", key: "welcome", name: "Registration welcome", purpose: "onboarding", latest_version: { id: "01M75W14DMZJRT6ENFWYNJM2K8", version_no: 1, status: "draft", schema: initialMail } };
async function setup(page: Page, role = "super_admin", extraCapabilities: string[] = []) {
  const requests: { path: string; body: Record<string, unknown>; match?: string; key?: string }[] = [];
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4395" }]);
  await page.route("**/api/v1/**", async route => {
    const path = new URL(route.request().url()).pathname.slice(7);
    const method = route.request().method();
    const send = (data: unknown, status = 200, meta: unknown = {}) => route.fulfill({ status, json: { data, meta } });
    if (method !== "GET") requests.push({ path, body: route.request().postDataJSON(), match: route.request().headers()["if-match"], key: route.request().headers()["idempotency-key"] });
    if (path === "/me") return send({ id: "2", display_name: "Workflow tester", email: "workflow@example.test", email_verified: true, status: "active", roles: [{ key: role, scope_type: "platform", scope_id: null }], capabilities: role === "super_admin" ? [...extraCapabilities, "workflows.view", "workflows.manage", "workflows.publish", "email_templates.manage", "email_templates.publish", "workflow_instances.approve", "workflow_instances.migrate"] : ["workflow_instances.view", "workflow_instances.act"], readiness: { [role]: { mode: "onboarding_only", state: "pending" } }, navigation: [role + "_onboarding"], permission_version: 1, active_context: { scope_type: "platform", scope_id: null } });
    if (path === "/bootstrap") return send({ brand: {} });
    if (path === "/workflows" && method === "GET") return send([workflow], 200, { last_page: 1 });
    if (path === "/email-templates" && method === "GET") return send([template], 200, { last_page: 1 });
    if (path === "/forms") return send([]);
    if (path === "/workflows/" + workflow.id) return send(workflow);
    if (path === "/email-templates/" + template.id) return send(template);
    if (path.endsWith("/versions")) return send([workflow.latest_version]);
    if (path.endsWith("/validate")) return send({ valid: true, errors: [], blockers: [{ node: "verify_email", code: "DEPENDENCY_NOT_READY" }], impact: { token: "a".repeat(64), existing_instances: 12 } });
    if (path.endsWith("/simulate")) return send({ simulation_only: true, authority_granted: false, path: [{ step_key: "start" }] });
    if (path.endsWith("/preview")) return send({ rendered: { subject: "Welcome to NauticSecure", html: "<h2>Welcome Preview</h2><script>parent.document.body.dataset.compromised='yes'</script>", text: "Welcome Preview" }, impact: { token: "b".repeat(64), pinned_workflow_steps: 4, pinned_workflow_actions: 2 } });
    if (path.endsWith("/publish")) return send(template);
    return route.fulfill({ status: 404, json: { error: { code: "NOT_FOUND", message: "Not found" } } });
  });
  return requests;
}

test("graph validation displays node blockers, preserves pinned instances, and prevents publication", async ({page}, info) => {
  const requests = await setup(page);
  await page.goto("/admin/workflows");
  await page.getByRole("button", { name: /Buyer onboarding/ }).click();
  await expect(page.getByRole("heading", { name: "Step settings" })).toBeVisible();
  await page.getByRole("button", { name: "Validate & preview impact" }).click();
  await expect(page.locator(".flow-node-error")).toHaveText("DEPENDENCY_NOT_READY");
  await expect(page.getByText(/12 existing instances/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish revision", exact: true })).toBeDisabled();
  expect(requests[0].match).toBe('"5"'); expect(requests[0].key).toBeTruthy();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  await page.screenshot({ path: info.outputPath("workflow-studio.png"), fullPage: true });
});

test("keyboard reorder and branch edits save a draft with concurrency headers", async ({page}) => {
  const requests = await setup(page);
  let saved: unknown;
  await page.route("**/workflows/" + workflow.id, route => {
    if (route.request().method() === "PATCH") { saved = route.request().postDataJSON(); requests.push({ path: "/saved", body: saved as Record<string, unknown>, match: route.request().headers()["if-match"] }); }
    return route.fulfill({ json: { data: workflow } });
  });
  await page.goto("/admin/workflows"); await page.getByRole("button", {name: /Buyer onboarding/}).click();
  await page.getByRole("button", { name: "Move verify_email down" }).click();
  await expect(page.locator(".flow-node").last()).toContainText("Verify email");
  await page.getByLabel("Change reason").fill("Reorder reviewed journey");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect.poll(() => saved).toBeTruthy();
  expect((saved as {schema: {steps: {key: string}[]}}).schema.steps.map(s => s.key)).toEqual(["start", "ready", "verify_email"]);
  expect(requests.find(r => r.path === "/saved")?.match).toBe('"5"');
});

test("malformed conditions block saving instead of discarding editor input", async ({page}) => {
  const requests = await setup(page);
  await page.goto("/admin/workflows"); await page.getByRole("button", {name: /Buyer onboarding/}).click();
  await page.getByText("Advanced JSON configuration", {exact: true}).click();
  await page.getByLabel("Conditions and configuration JSON").fill("{broken");
  await page.getByLabel("Change reason").fill("Review conditions");
  await page.getByRole("button", {name: "Save draft", exact: true}).click();
  await expect(page.getByText("Correct the highlighted JSON before continuing.")).toBeVisible();
  expect(requests.length).toBe(0);
});

test("email preview is sandboxed and publish requires a reviewed impact and reason", async ({page}, info) => {
  const requests = await setup(page);
  await page.goto("/admin/email-templates"); await page.getByRole("button", {name: /Registration welcome/}).click();
  await expect(page.getByLabel("Subject (en)")).toHaveValue("Welcome to {{brand.name}}");
  await page.getByRole("button", {name: "Preview email & impact"}).click();
  await expect(page.getByTitle("Rendered email preview")).toHaveAttribute("sandbox", "");
  await expect(page.getByText(/4 workflow steps and 2 actions/)).toBeVisible();
  expect(await page.evaluate(() => document.body.dataset.compromised)).toBeUndefined();
  await page.getByLabel("Change reason").fill("Approve welcome template");
  await page.getByRole("button", {name: "Publish revision", exact: true}).click();
  await expect.poll(() => requests.find(r => r.path.endsWith("/publish"))).toBeTruthy();
  expect(requests.find(r => r.path.endsWith("/publish"))?.body).toMatchObject({ impact_token: "b".repeat(64), version_id: template.latest_version!.id });
  await page.screenshot({ path: info.outputPath("email-templates.png"), fullPage: true });
});

test("missing permission does not query the manager catalog", async ({page}) => {
  await setup(page, "buyer"); let count = 0;
  await page.route("**/api/v1/workflows?**", route => { count++; return route.fulfill({json: {data: []}}); });
  await page.goto("/admin/workflows");
  await expect(page.getByRole("alert").filter({hasText: /not available in your current role|niet beschikbaar in je huidige rol|You do not have access/})).toBeVisible();
  expect(count).toBe(0);
});

for (const role of ["buyer", "seller"]) test(`${role} onboarding starts its own role and respects server blockers`, async ({page}, info) => {
  await setup(page, role);
  let started = false;
  let startBody: Record<string, unknown> | undefined;
  let advanceBody: Record<string, unknown> | undefined;
  const instance = { id: "01M76CTVHV60BEXQ7NEAQKTQFY", workflow_id: workflow.id, role_key: role, version: 7, status: "waiting_input", active_step_key: "verify_email", active_step: {type: "verify", label_i18n: {en: "Verify your email"}}, blockers: [{code: "EMAIL_NOT_VERIFIED", action: "verify_email"}], allowed_actions: ["continue"], history: [{id: "run1", step_key: "start", status: "completed"}, {id: "run2", step_key: "verify_email", status: "waiting"}], wake_at: null };
  await page.route("**/api/v1/workflow-instances**", route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() === "POST" && url.pathname.endsWith("/advance")) { advanceBody = request.postDataJSON(); expect(request.headers()["if-match"]).toBe('"7"'); return route.fulfill({status: 409, json: {error: {code: "STEP_BLOCKED", message: "Verify your email before continuing."}}}); }
    if (request.method() === "POST") { startBody = request.postDataJSON(); started = true; return route.fulfill({json: {data: instance}}); }
    if (url.pathname.endsWith(instance.id)) return route.fulfill({json: {data: instance}});
    expect(url.searchParams.get("role_key")).toBe(role);
    return route.fulfill({json: {data: {available: [{workflow_id: workflow.id, name: role + " registration", category: "onboarding"}], instances: started ? [instance] : [], pagination: {available_last_page: 1, instances_last_page: 1}}}});
  });
  await page.goto("/en/dashboard");
  await page.getByRole("button", {name: "Start onboarding", exact: true}).click();
  await expect(page.getByRole("heading", {name: "Verify your email", exact: true})).toBeVisible();
  expect(startBody).toMatchObject({role_key: role, subject_type: "user", subject_id: "2"});
  await expect(page.getByRole("list", {name: "Step progress"})).toContainText("completed");
  await expect(page.getByRole("button", {name: "Skip", exact: true})).toHaveCount(0);
  await page.getByRole("button", {name: "Continue", exact: true}).click();
  await expect(page.getByRole("alert").filter({hasText: "Verify your email before continuing."})).toBeVisible();
  expect(advanceBody).toEqual({action_key: "continue", change_reason: "Advance own onboarding"});
  await page.screenshot({path: info.outputPath(role + "-onboarding.png"), fullPage: true});
});

test("review queue requires a reason and uses the current instance version", async ({page}) => {
  await setup(page);
  let decision: Record<string, unknown> | undefined;
  const review = {id: "01M76CTX8NQDJAHP EFJ4MTN911".replaceAll(" ", ""), role_key: "buyer", subject_id: "9", version: 13, status: "waiting_review", active_step_key: "review", active_step: {label_i18n: {en: "Independent approval"}}, allowed_actions: ["approve", "reject"], history: []};
  await page.route("**/api/v1/workflow-instances/reviews?**", route => route.fulfill({json: {data: [review], meta: {last_page: 1}}}));
  await page.route("**/workflow-instances/*/approve", route => {decision = route.request().postDataJSON(); expect(route.request().headers()["if-match"]).toBe('"13"'); return route.fulfill({status: 403, json: {error: {code: "FORBIDDEN", message: "Independent reviewer required."}}});});
  await page.goto("/admin/workflows/reviews");
  await expect(page.getByRole("button", {name: "Approve", exact: true})).toBeDisabled();
  await page.getByLabel("Decision reason").fill("Evidence checked independently");
  await page.getByRole("button", {name: "Approve", exact: true}).click();
  await expect(page.getByRole("alert").filter({hasText: "Independent reviewer required."})).toBeVisible();
  expect(decision).toEqual({decision: "approved", change_reason: "Evidence checked independently"});
});

test("validation presents every keyed backend error without crashing", async ({page}) => {
  await setup(page);
  await page.route("**/workflows/*/validate", route => route.fulfill({json: {data: {valid: false, errors: {"steps.1.config": ["Published form is required", "Completion condition is missing"]}, blockers: [], impact: null}}}));
  await page.goto("/admin/workflows"); await page.getByRole("button", {name: /Buyer onboarding/}).click();
  await page.getByRole("button", {name: "Validate & preview impact"}).click();
  await expect(page.locator(".flow-validation")).toContainText("Published form is required");
  await expect(page.locator(".flow-validation")).toContainText("Completion condition is missing");
  await expect(page.getByRole("button", {name: "Publish revision", exact: true})).toHaveCount(0);
});

test("stale record and unavailable API errors stay recoverable", async ({page}) => {
  await setup(page);
  await page.route("**/workflows/*/validate", route => route.fulfill({status: 409, json: {error: {code: "WORKFLOW_VERSION_CONFLICT", message: "The draft has changed."}}}));
  await page.goto("/admin/workflows"); await page.getByRole("button", {name: /Buyer onboarding/}).click();
  await page.getByRole("button", {name: "Validate & preview impact"}).click();
  await expect(page.getByRole("alert").filter({hasText: "Reload the latest record before retrying"})).toBeVisible();
  await page.route("**/workflows/*/validate", route => route.fulfill({status: 503, json: {error: {code: "DEPENDENCY_NOT_READY", message: "Mailer unavailable."}}}));
  await page.getByRole("button", {name: "Validate & preview impact"}).click();
  await expect(page.getByRole("alert").filter({hasText: "The API is unavailable."})).toBeVisible();
  await expect(page.getByRole("button", {name: "Validate & preview impact"})).toBeEnabled();
});

test("migration sends the reviewed impact and displays independent approval denial", async ({page}) => {
  await setup(page);
  const instanceId = "01M76CTVHV60BEXQ7NEAQKTQFY", planId = "01M76CTX8NQDJAHPEFJ4MTN911";
  let requested: Record<string, unknown> | undefined;
  await page.route("**/api/v1/workflow-instances**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/reviews")) return route.fulfill({json: {data: [], meta: {last_page: 1}}});
    if (path.endsWith("/migration-requests")) return route.fulfill({json: {data: []}});
    if (path.endsWith("/migration-preview")) return route.fulfill({json: {data: {impact_token: "c".repeat(64), approval_required: true, history_preserved: true}}});
    if (path.endsWith("/migrate")) {
      const body = route.request().postDataJSON(); expect(route.request().headers()["if-match"]).toBe('"8"');
      if (body.operation === "request") { requested = body; return route.fulfill({status: 202, json: {data: {id: planId, status: "pending"}}}); }
      return route.fulfill({status: 403, json: {error: {code: "FORBIDDEN", message: "A different Super Admin must approve."}}});
    }
    return route.fulfill({json: {data: {id: instanceId, version: 8, status: "blocked"}}});
  });
  await page.goto("/admin/workflows/reviews");
  await page.getByLabel("Instance ID", {exact: true}).fill(instanceId); await page.getByRole("button", {name: "Load instance", exact: true}).click();
  await page.getByLabel("Target published revision ID").fill(workflow.latest_version!.id);
  await page.getByRole("button", {name: "Preview migration impact"}).click();
  await expect(page.getByText("Requesting does not migrate this instance.", {exact: false})).toBeVisible();
  await page.getByLabel("Migration reason").fill("Reviewed version migration");
  await page.getByRole("button", {name: "Request independent approval"}).click();
  await expect.poll(() => requested).toBeTruthy();
  expect(requested).toMatchObject({operation: "request", target_version_id: workflow.latest_version!.id, impact_token: "c".repeat(64)});
  await page.getByLabel("Existing migration request ID").fill(planId);
  await page.getByRole("button", {name: "Approve another admin’s request"}).click();
  await expect(page.getByRole("alert").filter({hasText: "A different Super Admin must approve."})).toBeVisible();
});

test("lost test-send responses reuse the intent key and safe retry uses the delivery version", async ({page}) => {
  await setup(page);
  const published = {...template, status: "active", active_version_id: template.latest_version!.id};
  await page.route("**/email-templates/" + template.id, route => route.fulfill({json: {data: published}}));
  const keys: string[] = [];
  let retryRequested = false;
  await page.route("**/email-templates/*/test-send", route => {
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length === 1) return route.abort("failed");
    return route.fulfill({status: 202, json: {data: {id: "delivery1", status: "pending"}}});
  });
  await page.route("**/email-deliveries/delivery1**", route => {
    if (route.request().method() === "POST") { retryRequested = true; expect(route.request().headers()["if-match"]).toBe('"9"'); return route.fulfill({status: 202, json: {data: {id: "delivery1", status: "queued"}}}); }
    return route.fulfill({json: {data: {status: retryRequested ? "queued" : "blocked", version: 9, can_retry: !retryRequested}}});
  });
  await page.goto("/admin/email-templates"); await page.getByRole("button", {name: /Registration welcome/}).click();
  await page.getByLabel("Change reason").fill("Check published registration email");
  await page.getByRole("button", {name: "Send test to me"}).click();
  await expect(page.getByRole("alert").filter({hasText: "The API could not be reached"})).toBeVisible();
  await page.getByRole("button", {name: "Send test to me"}).click();
  await expect(page.getByText("Delivery: blocked")).toBeVisible();
  expect(keys).toHaveLength(2); expect(keys[0]).toBe(keys[1]);
  await page.getByRole("button", {name: "Retry blocked delivery"}).click();
  await expect(page.getByText("Delivery: queued")).toBeVisible();
  await expect(page.getByRole("button", {name: "Retry blocked delivery"})).toHaveCount(0);
});

test("starter requires explicit exact KYC and email bindings", async ({page}) => {
  await setup(page);
  const formVersion = "01M75W14DMZJRT6ENFWYNJM2K9", emailVersion = "01M75W14DMZJRT6ENFWYNJM2KA";
  await page.route("**/api/v1/forms?**", route => route.fulfill({json: {data: [
    {...workflow, id: "wrong-form", key: "buyer_kyc_extra", active_version_id: workflow.latest_version!.id},
    {...workflow, id: "right-form", key: "buyer_kyc", name: "Intended Buyer KYC", active_version_id: formVersion},
  ]}}));
  await page.route("**/api/v1/email-templates?**", route => route.fulfill({json: {data: [
    {...template, active_version_id: template.latest_version!.id},
    {...template, id: "intended", key: "kyc_request", name: "Intended email #07", active_version_id: emailVersion},
  ]}}));
  let saved: {schema: {steps: {key: string; config?: Record<string, unknown>}[]}} | undefined;
  await page.route("**/api/v1/workflows/" + workflow.id, route => {
    if (route.request().method() === "PATCH") saved = route.request().postDataJSON();
    return route.fulfill({json: {data: workflow}});
  });
  await page.goto("/admin/workflows"); await page.getByRole("button", {name: /Buyer onboarding/}).click();
  await expect(page.getByRole("button", {name: "Load buyer reference journey"})).toBeDisabled();
  await expect(page.getByLabel("Starter KYC revision").locator("option")).toHaveCount(2);
  await page.getByLabel("Starter KYC revision").selectOption(formVersion);
  await page.getByLabel("Starter email revision").selectOption(emailVersion);
  await page.getByRole("button", {name: "Load buyer reference journey"}).click();
  await page.getByLabel("Change reason").fill("Pin the intended published starter revisions");
  await page.getByRole("button", {name: "Save draft", exact: true}).click();
  await expect.poll(() => saved).toBeTruthy();
  expect(saved!.schema.steps.find(s => s.key === "buyer_kyc")?.config?.form_version_id).toBe(formVersion);
  expect(saved!.schema.steps.find(s => s.key === "welcome_email")?.config?.email_template_version_id).toBe(emailVersion);
});

test("conditions, assignment and tasks save through visual controls", async ({page}, info) => {
  await setup(page);
  let saved: {schema: {steps: {key: string; config?: Record<string, unknown>; actions?: unknown[]}[]}} | undefined;
  await page.route("**/api/v1/workflows/" + workflow.id, route => {
    if (route.request().method() === "PATCH") saved = route.request().postDataJSON();
    return route.fulfill({json: {data: workflow}});
  });
  await page.goto("/admin/workflows"); await page.getByRole("button", {name: /Buyer onboarding/}).click();
  await page.locator(".flow-node").filter({hasText: "Verify email"}).click();
  await page.getByRole("combobox", {name: "Match", exact: true}).selectOption("all");
  await page.getByRole("button", {name: "Add linked action"}).click();
  await page.getByRole("combobox", {name: "Action type", exact: true}).selectOption("assign");
  await page.getByLabel("Reviewer user ID").fill("42");
  await page.getByRole("button", {name: "Add linked action"}).click();
  await page.getByRole("combobox", {name: "Action type", exact: true}).last().selectOption("task");
  await page.getByLabel("Location ID", {exact: true}).fill("01M75W14DMZJRT6ENFWYNJM2K9");
  await page.getByLabel("Task type", {exact: true}).fill("review_evidence");
  await page.getByLabel("Due in minutes (optional)").fill("120");
  await page.getByLabel("Change reason").fill("Configure reviewer and operational follow-up");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  await page.screenshot({path: info.outputPath("workflow-action-controls.png"), fullPage: true});
  await page.getByRole("button", {name: "Save draft", exact: true}).click();
  await expect.poll(() => saved).toBeTruthy();
  const step = saved!.schema.steps.find(s => s.key === "verify_email");
  expect(step?.config?.completion_condition).toEqual({all: [{fact: "email_verified", op: "eq", value: true}]});
  expect(step?.actions).toEqual(expect.arrayContaining([expect.objectContaining({type: "assign", config: {user_id: 42}}), expect.objectContaining({type: "task", config: {location_id: "01M75W14DMZJRT6ENFWYNJM2K9", type: "review_evidence", due_in_minutes: 120}})]));
});

test("revision comparison selects snapshots and describes changed fields", async ({page}) => {
  await setup(page);
  const older = {...workflow.latest_version!, id: "older", version_no: 1, schema: {...initialGraph(), locale: "nl"}};
  await page.route("**/workflows/*/versions?**", route => route.fulfill({json: {data: [workflow.latest_version, older]}}));
  await page.route("**/workflows/*/compare?**", route => route.fulfill({json: {data: {changes: [{path: "locale", kind: "changed", before: "nl", after: "en"}], pagination: {last_page: 1}}}}));
  await page.goto("/admin/workflows"); await page.getByRole("button", {name: /Buyer onboarding/}).click();
  await page.getByRole("button", {name: "Version history & comparison"}).click();
  const comparison = page.getByRole("region", {name: "Revision comparison"});
  await expect(comparison).toContainText("locale");
  await expect(comparison).toContainText('"nl"');
  await page.getByLabel("Compare from").selectOption(workflow.latest_version!.id);
  await expect(comparison).toContainText("Select two different revisions");
});

test("placeholder picker inserts only declared variables into the selected field", async ({page}) => {
  await setup(page);
  await page.goto("/admin/email-templates"); await page.getByRole("button", {name: /Registration welcome/}).click();
  await page.getByLabel("Insert allowed placeholder").selectOption("user.first_name");
  await expect(page.getByLabel("Subject (en)")).toHaveValue("Welcome to {{brand.name}}{{user.first_name}}");
  await page.getByLabel("Insert placeholder into").selectOption("welcome:body");
  await page.getByLabel("Insert allowed placeholder").selectOption("brand.name");
  await page.locator(".cms-card summary").click();
  await expect(page.getByRole("textbox", {name: "Tekst", exact: true})).toHaveValue("Continue your registration to get started.{{brand.name}}");
  await page.getByRole("group", {name: "Allowed placeholders", exact: true}).getByRole("checkbox").first().uncheck();
  await expect(page.getByLabel("Insert allowed placeholder").locator('option[value="user.first_name"]')).toHaveCount(0);
});

test("notification route opens the instance with deadline and suggested action", async ({page}) => {
  await setup(page, "buyer");
  const id = "01M76CTVHV60BEXQ7NEAQKTQFY";
  await page.route("**/api/v1/workflow-instances/" + id, route => route.fulfill({json: {data: {id, workflow_id: workflow.id, version: 7, status: "waiting_input", active_step_key: "verify_email", active_step: {type: "verify", label_i18n: {en: "Verify your email"}, deadline_at: "2026-12-01T10:00:00Z"}, blockers: [{code: "EMAIL_NOT_VERIFIED", action: "verify_contact"}], allowed_actions: ["continue"], history: []}}}));
  await page.goto("/workflow-instances/" + id);
  await expect(page.getByRole("heading", {name: "Verify your email"})).toBeVisible();
  await expect(page.getByText("Active step deadline:", {exact: false})).toBeVisible();
  await expect(page.getByRole("link", {name: "Verify your email", exact: true})).toHaveAttribute("href", "/en/auth");
  await page.route("**/api/v1/workflow-instances?**", route => route.fulfill({json: {data: {available: [], instances: [], pagination: {available_last_page: 1, instances_last_page: 1}}}}));
  await page.goto("/en/dashboard?workflow_instance=" + id);
  await expect(page.getByRole("heading", {name: "Workflow from your notification"})).toBeVisible();
  await expect(page.getByRole("heading", {name: "Verify your email"})).toBeVisible();
});

test("uncertain delivery requires provider evidence before a safe retry", async ({page}) => {
  await setup(page, "super_admin", ["integrations.manage"]);
  const id = "01M76CTVHV60BEXQ7NEAQKTQFY";
  let reconciled = false, retried = false;
  let evidence: Record<string, unknown> | undefined;
  await page.route("**/api/v1/email-deliveries/" + id + "**", route => {
    const request = route.request();
    if (request.method() === "POST") {
      expect(request.headers()["idempotency-key"]).toBeTruthy();
      if (new URL(request.url()).pathname.endsWith("/reconcile")) {evidence = request.postDataJSON(); expect(request.headers()["if-match"]).toBe('"9"'); reconciled = true;}
      else {expect(reconciled).toBe(true); expect(request.headers()["if-match"]).toBe('"10"'); retried = true;}
      return route.fulfill({json: {data: {id}}});
    }
    return route.fulfill({json: {data: {id, status: retried ? "pending" : reconciled ? "blocked" : "uncertain", version: reconciled ? 10 : 9, attempts: 1, snapshot_checksum: "d".repeat(64), can_retry: reconciled && !retried}}});
  });
  await page.goto("/admin/email-templates"); await page.getByRole("button", {name: /Registration welcome/}).click();
  await page.getByLabel("Delivery ID", {exact: true}).fill(id);
  await page.getByRole("button", {name: "Look up delivery"}).click();
  await expect(page.getByText("Delivery: uncertain", {exact: false})).toBeVisible();
  await expect(page.getByRole("button", {name: "Retry confirmed failed delivery"})).toHaveCount(0);
  await page.getByLabel("Confirmed outcome").selectOption("not_accepted");
  await page.getByLabel("Provider reference").fill("provider-ticket-123");
  await page.getByLabel("Provider evidence").fill("Provider support confirmed this attempt was never accepted.");
  await page.getByLabel("Recovery reason").fill("Confirm non-acceptance from provider support");
  await page.getByRole("button", {name: "Record confirmed outcome"}).click();
  await expect(page.getByRole("button", {name: "Retry confirmed failed delivery"})).toBeVisible();
  expect(evidence).toMatchObject({outcome: "not_accepted", attempt: 1, snapshot_checksum: "d".repeat(64), provider_reference: "provider-ticket-123"});
  await page.getByRole("button", {name: "Retry confirmed failed delivery"}).click();
  await expect.poll(() => retried).toBe(true);
});

test("review queue opens the authorized submission from its instance context", async ({page}) => {
  await setup(page, "super_admin", ["kyc.review"]);
  const id = "01M76CTVHV60BEXQ7NEAQKTQFY", submission = "01M75W14DMZJRT6ENFWYNJM2K9";
  await page.route("**/api/v1/workflow-instances/reviews?**", route => route.fulfill({json: {data: [{id, version: 1, role_key: "buyer", subject_id: "9", status: "waiting_review", active_step_key: "review", allowed_actions: [], history: [], review_context: [{submission_id: submission, form_version_id: "version"}]}], meta: {last_page: 1}}}));
  await page.route("**/api/v1/kyc/reviews?**", route => route.fulfill({json: {data: [], meta: {last_page: 1}}}));
  await page.route("**/api/v1/kyc/reviews/" + submission, route => route.fulfill({json: {data: {submission_id: submission, role_key: "buyer", status: "under_review", version: 1, reviewer_id: null, answers: [], evidence: [], reviews: []}}}));
  await page.goto("/admin/workflows/reviews");
  await page.getByRole("link", {name: "Review submission " + submission}).click();
  await expect(page.getByRole("heading", {name: "Review details", exact: true})).toBeVisible();
});
