import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

const name = process.env.PLATFORM_BRAND === "schepenkring" ? "Schepenkring" : "NauticSecure";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/me", (route) => route.fulfill({ status: 401, json: { error: { code: "UNAUTHENTICATED" } } }));
});

test("serves the correct brand manifest, launch page and PNG icons", async ({ page, request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest).toMatchObject({ name, start_url: "/nl", scope: "/", display: "standalone" });
  expect(manifest.icons.map(({ sizes }: { sizes: string }) => sizes)).toEqual(["192x192", "512x512"]);
  for (const { src, sizes } of manifest.icons) {
    const image = await request.get(src);
    expect(image.headers()["content-type"]).toContain("image/png");
    const png = await image.body();
    const [width, height] = sizes.split("x").map(Number);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, height]);
  }
  await page.goto(manifest.start_url, { waitUntil: "domcontentloaded" });
  await expect(page.locator("link[rel=manifest]")).toHaveAttribute("href", "/manifest.webmanifest");
  await expect(page.getByRole("main").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe("activated");
  await expect(page.getByRole("complementary", { name: "Website-update" })).toHaveCount(0);
});

test("uses a generic offline page and leaves authenticated requests out of Cache Storage", async ({ page, request }) => {
  // Exercise the deployed worker with a real failed network connection. Browser offline
  // emulation does not consistently reach worker fetches in Firefox/WebKit (Playwright #42775).
  const worker = await request.get("/sw.js");
  expect(worker.ok()).toBe(true);
  const script = await worker.text();
  const marker = await (await request.get("/pwa-version.js")).text();
  let disconnected = false;
  const server = createServer((req, res) => {
    if (disconnected) { req.socket.destroy(); return; }
    res.setHeader("Cache-Control", "no-store");
    if (req.url === "/sw.js" || req.url === "/pwa-version.js") {
      res.setHeader("Content-Type", "application/javascript");
      res.end(req.url === "/sw.js" ? script : marker);
    } else {
      res.setHeader("Content-Type", "text/html");
      res.end('<!doctype html><html lang="nl"><title>Network fixture</title><main>Online</main></html>');
    }
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    await page.goto(origin + "/nl");
    await page.evaluate(() => navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }));
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe("activated");
    disconnected = true;
    const offline = await page.reload({ waitUntil: "domcontentloaded" });
    expect(offline?.status()).toBe(503);
    await expect(page.getByRole("heading", { name: "Je bent offline" })).toBeVisible();
    expect(await page.evaluate(() => caches.keys())).toEqual([]);
    await expect(page.evaluate(() => fetch("/api/v1/admin/qa/findings"))).rejects.toThrow();
    for (const path of ["/nl/dashboard/account", "/nl?token=private"]) {
      const privatePage = await page.context().newPage();
      await expect(privatePage.goto(origin + path, { waitUntil: "domcontentloaded" })).rejects.toThrow();
      await privatePage.close();
    }
    disconnected = false;
    expect((await page.reload({ waitUntil: "domcontentloaded" }))?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Je bent offline" })).toHaveCount(0);
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test("locks an open private workspace when the connection drops", async ({ page, context, baseURL }) => {
  await page.unroute("**/api/v1/me");
  const account = {
    id: "local-test-member",
    display_name: "PWA local test member",
    email: "pwa@example.test",
    email_verified: true,
    status: "active",
    roles: [{ key: "buyer", scope_type: "platform", scope_id: null }],
    capabilities: [],
    readiness: { buyer: { mode: "full", state: "ready" } },
    permission_version: 1,
    active_context: { scope_type: "platform", scope_id: null },
    navigation: [],
  };
  // Serve session fixtures at the network boundary: WebKit can lose protocol
  // request interception across offline/online transitions. The app stays real.
  const server = createServer(async (req, res) => {
    if (["/api/v1/me", "/api/v1/bootstrap"].includes(req.url ?? "")) {
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "private, no-store");
      res.end(JSON.stringify({ data: req.url === "/api/v1/me" ? account : { brand: {} } }));
      return;
    }
    try {
      const upstream = await fetch(baseURL + (req.url ?? "/"), { redirect: "manual" });
      res.statusCode = upstream.status;
      upstream.headers.forEach((value, key) => {
        if (!["content-encoding", "content-length", "transfer-encoding"].includes(key)) res.setHeader(key, value);
      });
      res.end(Buffer.from(await upstream.arrayBuffer()));
    } catch { res.writeHead(502).end(); }
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const response = await page.goto(origin + "/nl/dashboard/account", { waitUntil: "domcontentloaded" });
  expect(response?.headers()["cache-control"]).toContain("no-store");
  await expect(page.getByRole("heading", { name: "PWA local test member" })).toBeVisible();

  await context.setOffline(true);
  await expect(page.getByRole("alert").filter({ hasText: "Je bent offline" })).toBeVisible();
  await expect(page.getByText("pwa@example.test")).toHaveCount(0);
  expect(await page.evaluate(() => caches.keys())).toEqual([]);

  await context.setOffline(false);
  await expect(page.getByRole("heading", { name: "PWA local test member" })).toBeVisible();
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test("private and query-string navigations never receive the public offline fallback", async ({ page, context }) => {
  await page.goto("/nl", { waitUntil: "domcontentloaded" });
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe("activated");
  await context.setOffline(true);
  for (const path of ["/nl/dashboard/account", "/nl?token=private", "/api/v1/admin/qa/findings"]) {
    const privatePage = await context.newPage();
    await expect(privatePage.goto(path, { waitUntil: "domcontentloaded" })).rejects.toThrow();
    await privatePage.close();
  }
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
});

test("a waiting update stays deferred until explicit reload consent", async ({ page }) => {
  // Controlled browser lifecycle fixture: real offline/cache behavior is tested above.
  await page.addInitScript(() => {
    const events = new EventTarget();
    const worker = { state: "installed", postMessage(message: { type: string }) {
      sessionStorage.setItem("update-message", message.type);
      sessionStorage.setItem("update-activated", "yes");
      events.dispatchEvent(new Event("controllerchange"));
    } };
    const registration = { waiting: sessionStorage.getItem("update-activated") ? null : worker,
      installing: null, addEventListener() {}, removeEventListener() {}, update: async () => {} };
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: {
      controller: { state: "activated" }, register: async () => registration,
      addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events),
    } });
    sessionStorage.setItem("page-loads", String(Number(sessionStorage.getItem("page-loads") ?? 0) + 1));
  });
  await page.goto("/nl", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("complementary", { name: "Website-update" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("page-loads"))).toBe("1");
  expect(await page.evaluate(() => sessionStorage.getItem("update-message"))).toBeNull();
  await page.getByRole("button", { name: "Bijwerken en herladen" }).click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("page-loads"))).toBe("2");
  expect(await page.evaluate(() => sessionStorage.getItem("update-message"))).toBe("SKIP_WAITING");
  await expect(page.getByRole("complementary", { name: "Website-update" })).toHaveCount(0);
});

test("later dismisses the update without activating or reloading", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: {
      controller: { state: "activated" }, addEventListener() {}, removeEventListener() {},
      register: async () => ({ waiting: { state: "installed", postMessage() { throw new Error("Update must not activate"); } },
        installing: null, addEventListener() {}, removeEventListener() {} }),
    } });
  });
  await page.goto("/nl", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Later", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "Website-update" })).toHaveCount(0);
});
