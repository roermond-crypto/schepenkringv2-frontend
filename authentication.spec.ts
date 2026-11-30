import { expect, test, type Page } from "@playwright/test";

const status = { state: "verification_required", required: true, enrolled: true, session_verified: false, fresh_verified: false, methods: ["totp", "recovery_code"], return_to: "/en/dashboard", session_mfa_enabled: true, passkeys_available: false };

async function fixture(page: Page, initial = status) {
  let current = { ...initial };
  const requests: { path: string; body: unknown }[] = [];
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "fixture", url: "http://127.0.0.1:4442" }]);
  await page.route("**/api/v1/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/v1", "");
    if (request.method() !== "GET") requests.push({ path, body: request.postDataJSON() });
    if (path === "/auth/mfa") return route.fulfill({ json: { data: current } });
    if (path === "/auth/mfa/verify") {
      if (request.postDataJSON().code === "invalid") return route.fulfill({ status: 403, json: { error: { code: "MFA_INVALID", message: "The verification code is invalid or expired." } } });
      current = { ...current, state: "authentication_complete", session_verified: true, fresh_verified: true };
      return route.fulfill({ json: { data: { verified: true, recovery_codes: [] } } });
    }
    if (path === "/auth/mfa/setup") return route.fulfill({ json: { data: { secret: "TEST-ENROLLMENT-KEY", otpauth_uri: "otpauth://totp/test" } } });
    if (path === "/auth/mfa/confirm") {
      current = { ...current, enrolled: true, state: "authentication_complete", session_verified: true, fresh_verified: true, methods: ["totp", "recovery_code"] };
      return route.fulfill({ json: { data: { verified: true, recovery_codes: ["one-time-fixture-code"] } } });
    }
    if (["/auth/login", "/auth/logout", "/auth/csrf"].includes(path)) return route.fulfill({ status: 204 });
    if (path === "/bootstrap") return route.fulfill({ json: { data: { brand: {} } } });
    return route.fulfill({ status: 401, json: { error: { code: "UNAUTHENTICATED", message: "Sign in." } } });
  });
  return requests;
}

test("password login checks backend MFA policy before opening the workspace", async ({ page }) => {
  const requests = await fixture(page);
  await page.goto("/en/auth?return_to=" + encodeURIComponent("/en/dashboard/sales?section=bids"));
  await page.getByLabel("Email", { exact: true }).fill("broker@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
  await expect(page).toHaveURL(/\/login\/mfa\?/, { timeout: 30000 });
  await expect(page.getByRole("heading", { name: "Confirm your identity" })).toBeVisible();
  expect(requests.find(request => request.path === "/auth/login")?.body).toMatchObject({ return_to: "/en/dashboard/sales" });
  expect(new URL(page.url()).searchParams.get("return_to")).toBe("/en/dashboard/sales?section=bids");
});

test("invalid code stays central; recovery verifies and returns to the scoped destination", async ({ page }) => {
  const requests = await fixture(page);
  await page.route("**/en/dashboard/sales?*", route => route.fulfill({ contentType: "text/html", body: "<h1>Original destination</h1>" }));
  await page.goto("/login/mfa?locale=en&return_to=" + encodeURIComponent("/en/dashboard/sales?section=bids"));
  await page.getByLabel("Authenticator or recovery code").fill("invalid");
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "invalid or expired" })).toBeVisible();
  await page.getByLabel("Authenticator or recovery code").fill("saved-recovery-code");
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Original destination" })).toBeVisible();
  expect(new URL(page.url()).search).toBe("?section=bids");
  expect(requests.filter(request => request.path === "/auth/mfa/verify")).toHaveLength(2);
});

test("ordinary customers see optional enrollment, without forced authenticator setup", async ({ page }) => {
  await fixture(page, { ...status, required: false, enrolled: false, state: "authentication_complete", methods: [] });
  await page.goto("/account/security?locale=en");
  await expect(page.getByText("Authenticator setup is optional for your current access.")).toBeVisible();
  await expect(page.getByLabel("Current password")).toHaveCount(0);
  await expect(page.getByLabel("Authenticator or recovery code")).toHaveCount(0);
  await page.getByRole("link", { name: "Passkey availability" }).click();
  await expect(page.getByText("Passkey registration and phone verification are not available for this deployment yet.")).toBeVisible();
  await expect(page.getByRole("button", { name: /passkey|QR/i })).toHaveCount(0);
});

test("required enrollment preserves one-time recovery codes until acknowledged", async ({ page }) => {
  await fixture(page, { ...status, enrolled: false, state: "enrollment_required", methods: [] });
  await page.route("**/en/dashboard", route => route.fulfill({ contentType: "text/html", body: "<h1>Verified workspace</h1>" }));
  await page.goto("/login/mfa?locale=en");
  await page.getByLabel("Current password").fill("fixture-password");
  await page.getByRole("button", { name: "Set up authenticator", exact: true }).click();
  await expect(page.getByText("TEST-ENROLLMENT-KEY")).toBeVisible();
  await page.getByLabel("Authenticator code", { exact: true }).fill("123456");
  await page.getByRole("button", { name: "Confirm setup", exact: true }).click();
  await expect(page.getByText("one-time-fixture-code")).toBeVisible();
  await expect(page).toHaveURL(/\/login\/mfa/);
  await page.getByRole("button", { name: "I saved these codes" }).click();
  await expect(page.getByRole("heading", { name: "Verified workspace" })).toBeVisible();
});

test("anonymous central verification returns to sign-in without a redirect loop", async ({ page }) => {
  await fixture(page);
  await page.route("**/api/v1/auth/mfa", route => route.fulfill({ status: 401, json: { error: { code: "UNAUTHENTICATED", message: "Sign in." } } }));
  await page.goto("/login/mfa?locale=en&return_to=/en/dashboard/sales");
  await expect(page).toHaveURL(/\/en\/auth\?return_to=/);
  expect(new URL(page.url()).searchParams.get("return_to")).toBe("/en/dashboard/sales");
});

test("sensitive verification asks for fresh server assurance and logout ends the flow", async ({ page }) => {
  await fixture(page);
  const request = page.waitForRequest("**/api/v1/auth/mfa?purpose=sensitive");
  const response = await page.goto("/login/mfa?locale=en&purpose=sensitive");
  await request;
  expect(response?.headers()["cache-control"]).toContain("no-store");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/auth$/);
});

for (const [role, destination] of [
  ["buyer", "/mijn/zaken/01KAZ000000000000000000002"],
  ["seller", "/verkopen/aanmelding/01KAZ000000000000000000002"],
]) {
  test(`${role} magic link follows server policy without forced MFA`, async ({ page }) => {
    await fixture(page, { ...status, required: false, enrolled: false, state: "authentication_complete", methods: [] });
    await page.route("**/api/v1/auth/magic-link/redeem", route => route.fulfill({ json: { data: { redirect_path: destination, resource_access: null } } }));
    await page.route(`**${destination}`, route => route.fulfill({ contentType: "text/html", body: "<h1>Personal environment</h1>" }));
    await page.goto("/m#" + "a".repeat(64));
    await page.getByRole("button", { name: "Doorgaan", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Personal environment" })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(destination);
    expect(new URL(page.url()).hash).toBe("");
  });
}

test("expired or already-consumed email link shows recovery without opening a workspace", async ({ page }) => {
  await fixture(page);
  await page.route("**/api/v1/auth/magic-link/redeem", route => route.fulfill({ status: 410, json: { error: { code: "LINK_EXPIRED", message: "Deze link is verlopen of al gebruikt." } } }));
  await page.goto("/m#" + "b".repeat(64));
  await page.getByRole("button", { name: "Doorgaan", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "verlopen of al gebruikt" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stuur een nieuwe link" })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/m");
  expect(new URL(page.url()).hash).toBe("");
});

test("magic-link customer with stronger backend policy still completes MFA", async ({ page }) => {
  await fixture(page);
  await page.route("**/api/v1/auth/magic-link/redeem", route => route.fulfill({ json: { data: { redirect_path: "/mijn/zaken/01KAZ000000000000000000002", resource_access: null } } }));
  await page.goto("/m#" + "c".repeat(64));
  await page.getByRole("button", { name: "Doorgaan", exact: true }).click();
  await expect(page).toHaveURL(/\/login\/mfa\?/);
  await expect(page.getByLabel("Authenticator- of herstelcode")).toBeVisible();
});

test("refresh rechecks existing server assurance and keeps verification completed", async ({ page }) => {
  await fixture(page, { ...status, state: "authentication_complete", session_verified: true, fresh_verified: true });
  await page.goto("/account/security?locale=en");
  await expect(page.getByRole("button", { name: "Replace authenticator" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Replace authenticator" })).toBeVisible();
  await expect(page.getByLabel("Authenticator or recovery code")).toHaveCount(0);
});

test("endpoint-specific MFA does not loop through an optional role policy", async ({ page }, testInfo) => {
  await fixture(page);
  await page.route("**/api/v1/auth/mfa*", route => route.fulfill({ json: { data: new URL(route.request().url()).searchParams.get("purpose") === "sensitive"
    ? status : { ...status, state: "authentication_complete", required: false } } }));
  await page.goto("/login/mfa?locale=en&required=1&return_to=/en/dashboard/sales");
  await expect(page.getByLabel("Authenticator or recovery code")).toBeVisible();
  await expect(page).toHaveURL(/\/login\/mfa\?/);
  await page.screenshot({ path: testInfo.outputPath("central-mfa.png"), fullPage: true });
});
