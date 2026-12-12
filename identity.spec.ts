import { expect, test } from "@playwright/test";

const roleId = "01KAZ000000000000000000001";
const recordId = "01KAZ000000000000000000002";
const role = { id: roleId, key: "custom_harbour", name: "Custom harbour", role_group: "harbour", status: "active", is_system_template: false, version: 3,
  requires_invitation: true, allowed_scope_types: ["location"], effective_restrictions: { requires_invitation: true, allowed_scope_types: ["location"], sources: ["role_setting"] }, grants: [{ key: "yachts.view", scopes: ["own"] }] };
const capabilities = ["roles.view", "roles.create", "roles.update", "users.view", "roles.assign", "users.assign_roles", "users.invite"];

test.beforeEach(async ({ page, context }) => {
  await context.addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4438" }]);
  await page.route("**/api/v1/**", async route => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api/v1", "");
    let data: unknown = [];
    if (path === "/me") data = { id: "1", display_name: "Admin", email: "admin@example.test", status: "active", roles: [{ key: "super_admin", scope_type: "platform", scope_id: null }], capabilities, permission_version: 1, active_context: { scope_type: "platform", scope_id: null }, readiness: {}, navigation: [] };
    else if (path === "/bootstrap") data = { brand: {} };
    else if (path === "/roles") data = route.request().method() === "POST" ? role : [role];
    else if (path === `/roles/${roleId}`) data = role;
    else if (path === "/permissions") data = { modules: { yachts: ["view", "update"].map(action => ({ key: `yachts.${action}`, action, risk: "normal", is_assignable: true, allowed_scopes: ["own", "assigned"] })) } };
    else if (path === "/users") data = [{ id: "2", name: "Broker", email: "broker@example.test", status: "active" }];
    else if (path === "/users/2") data = { id: "2", name: "Broker", email: "broker@example.test", assignments: [] };
    else if (path === "/locations") data = [{ id: recordId, name: "Harbour", organization_id: roleId }];
    else if (path.endsWith("/permissions/preview")) data = { role_id: roleId, version: 3, diff: { before: role.grants, after: route.request().postDataJSON().grants }, impact: { users: 7, assignments_by_scope: { location: 8 } }, requires_approval: false, blockers: [], exceeds_authority: [], critical_permissions: [] };
    else if (path === "/access/preview/records") data = url.searchParams.get("resource_type") === "yacht" ? [{ id: recordId, resource_type: "yacht", label: "Harbour yacht", status: null }] : [];
    else if (path === "/access/preview") data = { allowed: true, reason_codes: ["CONTEXT_GRANTED_RESOURCE_POLICY_STILL_REQUIRED"], capabilities: ["yachts.update"], decision: { allowed: false, reason_code: "OUTSIDE_RESOURCE_SCOPE", permission: url.searchParams.get("permission"), resource_type: "yacht", resource_id: recordId, matched_grants: [], requires_fresh_mfa: false } };
    await route.fulfill({ json: { data, meta: { current_page: 1, last_page: 1 } } });
  });
  await page.goto("/en/dashboard/admin?section=roles-permissions");
  await expect(page.getByRole("region", { name: "Roles & permissions" }).getByRole("heading", { name: "Roles & permissions", exact: true })).toBeVisible();
});

test("custom roles send explicit restrictions and assignments use server restrictions", async ({ page }) => {
  await page.getByText("Create a custom role", { exact: true }).click();
  await page.getByLabel("Machine key", { exact: true }).fill("new_harbour");
  await page.getByLabel("Display name", { exact: true }).fill("New harbour");
  await page.getByLabel("Portal group", { exact: true }).selectOption("harbour");
  await page.getByLabel("Require verified invitation", { exact: true }).check();
  for (const scope of ["platform", "organization", "case"]) await page.getByLabel(scope, { exact: true }).uncheck();
  await page.getByLabel("Reason", { exact: true }).fill("New location team");
  const request = page.waitForRequest(request => request.method() === "POST" && new URL(request.url()).pathname === "/api/v1/roles");
  await page.getByRole("button", { name: "Create role", exact: true }).click();
  expect((await request).postDataJSON()).toMatchObject({ role_group: "harbour", requires_invitation: true, allowed_scope_types: ["location"] });
  await page.getByRole("button", { name: "Assignments", exact: true }).click();
  await page.getByRole("button", { name: /^Broker broker@example.test/ }).click();
  await page.getByRole("button", { name: "Custom harbour", exact: true }).click();
  await expect(page.getByText("This role requires a verified invitation.", { exact: true })).toBeVisible();
  await expect(page.getByText("Grant to Broker", { exact: true })).toHaveCount(0);
  await page.getByText("Invite by email", { exact: true }).click();
  await expect(page.getByLabel("Context", { exact: true }).locator("option")).toHaveText(["location"]);
});

test("matrix waits for impact and invalidates impact after edits", async ({ page }) => {
  await page.getByRole("button", { name: "Matrix", exact: true }).click();
  await page.getByRole("button", { name: "Custom harbour", exact: true }).click();
  const save = page.getByRole("button", { name: "Save permission matrix", exact: true });
  await expect(save).toBeDisabled();
  await page.getByLabel("yachts.update: own", { exact: true }).check();
  await expect(page.getByText("Affected users: 7.", { exact: true })).toBeVisible();
  await expect(save).toBeEnabled();
  await page.getByLabel("yachts.update: assigned", { exact: true }).check();
  await expect(save).toBeDisabled();
  await expect(save).toBeEnabled();
});

test("record preview displays the resource denial even when context allows", async ({ page }) => {
  await page.getByRole("button", { name: "Access Preview", exact: true }).click();
  await page.getByRole("button", { name: /^Broker broker@example.test/ }).click();
  await page.getByRole("combobox", { name: /^Action/ }).click();
  await page.getByRole("option", { name: "yachts.update", exact: true }).click();
  // B9: the record is chosen from the permission-scoped picker (GET /access/preview/records), not typed as a ULID.
  await page.getByRole("combobox", { name: "Record", exact: true }).click();
  await page.getByRole("option", { name: `Harbour yacht · ${recordId}` }).click();
  const request = page.waitForRequest("**/access/preview?*");
  await page.getByRole("button", { name: "Check access", exact: true }).click();
  const sent = new URL((await request).url()).searchParams;
  expect(sent.get("permission")).toBe("yachts.update");
  expect(sent.get("resource_id")).toBe(recordId);
  await expect(page.getByText("DENY", { exact: true })).toBeVisible();
  await expect(page.getByText(/outside resource scope/)).toBeVisible();
  await expect(page.getByText("ALLOW", { exact: true })).toHaveCount(0);
});

test("remote permission version changes refresh the workspace on fallback poll", async ({ page }) => {
  await page.route("**/api/v1/me", route => route.fulfill({ json: { data: { id: "1", display_name: "Admin", email: "admin@example.test", status: "active", roles: [], capabilities: [], permission_version: 2, active_context: { scope_type: "platform", scope_id: null }, readiness: {}, navigation: [] } } }));
  await expect(page.getByText("This section is unavailable in your current role.", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("heading", { name: "Roles & permissions", exact: true })).toHaveCount(0);
});
