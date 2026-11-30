import { expect, test, type Page, type Route } from "@playwright/test";

const caseId = "01KAZ000000000000000000001";
const yachtId = "01KAZ000000000000000000002";
const listingId = "01KAZ000000000000000000003";
const location = "01KAZ000000000000000000004";
const appointmentId = "01KAZ000000000000000000005";
const requestId = "01KAZ000000000000000000006";
const resourceId = "01KAZ000000000000000000007";
const harbour = { id: location, name: "Test Marina", organization_id: "01KAZ000000000000000000008" };
const calendarCase = { id: caseId, yacht_id: yachtId, listing_id: listingId, location_id: location, buyer_id: 1, broker_id: 2,
  seller_id: 3, status: "open", version: 7 };
const viewing = {
  id: appointmentId, appointment_type: "viewing", status: "confirmed", timezone: "Europe/Amsterdam",
  starts_at_utc: "2026-11-20T13:00:00Z", ends_at_utc: "2026-11-20T13:45:00Z",
  case_id: caseId, yacht_id: yachtId, location_id: location, organizer_id: 2, version: 3,
  participants: [{ id: "2", user_id: 2, role: "broker", attendance: "accepted" }],
  resources: [{ resource_id: resourceId, status: "confirmed" }],
};
const path = "/nl/dashboard/planning";
const respond = (route: Route, data: unknown, status = 200) => route.fulfill({ json: { data }, status });

async function setup(page: Page, role: string, scoped = false) {
  await page.clock.setFixedTime(new Date("2026-11-17T08:00:00Z"));
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test", url: "http://127.0.0.1:4396" }]);
  const scope = { scope_type: scoped ? "location" : "platform", scope_id: scoped ? location : null };
  await page.route("**/api/v1/**", async (route) => {
    const resource = new URL(route.request().url()).pathname.slice("/api/v1".length);
    if (resource === "/me") return respond(route, {
      id: role === "broker" ? "2" : "1", display_name: "Calendar tester", email: "calendar@example.test", email_verified: true,
      status: "active", roles: [{ key: role, ...scope }], capabilities: ["appointments.view", "appointments.schedule",
        ...(role === "broker" ? ["appointments.approve"] : []), ...(scoped ? ["locations.view", "resources.view", "resources.manage", "operational_tasks.view"] : [])],
      readiness: { buyer: { mode: "full", state: "complete" } }, permission_version: 1, navigation: [], active_context: scope,
    });
    if (resource === "/bootstrap") return respond(route, { brand: {} });
    if (resource === "/locations") return respond(route, [harbour]);
    if (resource === "/calendar/events") return respond(route, { events: [], busy: [] });
    if (resource === "/cases/" + caseId) return respond(route, calendarCase);
    return route.fulfill({ status: 404, json: { error: { code: "NOT_VISIBLE", message: "Not found" } } });
  });
}

test("the empty week is usable and an appointment opens in a keyboard dismissible dialog", async ({ page }, testInfo) => {
  await setup(page, "broker");
  let events = false;
  await page.route("**/calendar/events?**", (route) => respond(route, { events: events ? [viewing] : [], busy: [] }));
  await page.route("**/appointments/" + appointmentId, (route) => respond(route, viewing));
  await page.goto(path);
  await expect(page.getByText("Geen afspraken in deze periode.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Week", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".admin-calendar-grid > strong").first()).toHaveText("ma");
  events = true;
  await page.getByRole("button", { name: "Maand", exact: true }).click();
  await page.locator(".schedule-event").first().click();
  await expect(page.getByRole("dialog").getByText("Bevestigd", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Europe/Amsterdam")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(testInfo.project.use.viewport!.width);
  await page.screenshot({ path: testInfo.outputPath("calendar.png"), fullPage: true });
});

test("a buyer requests the first real slot without booking an appointment", async ({ page }) => {
  await setup(page, "buyer");
  await page.route("**/availability/slots?**", (route) => respond(route, {
    available_slots: [{ starts_at: "2026-11-20T14:00:00+01:00", resource_ids: [resourceId] }],
    first_available_at: "2026-11-20T14:00:00+01:00", timezone: "Europe/Amsterdam",
  }));
  await page.route("**/cases/" + caseId + "/viewing-requests", (route) => {
    expect(route.request().headers()["if-match"]).toBe('"7"');
    expect(route.request().headers()["idempotency-key"]).toBeTruthy();
    expect(route.request().postDataJSON().preferred_slots).toEqual(["2026-11-20T14:00:00+01:00"]);
    return respond(route, { case: calendarCase, viewing_request: "accepted" }, 202);
  });
  await page.goto(path + "?case=" + caseId);
  await page.getByRole("button", { name: "Bezichtiging inplannen" }).click();
  await expect(page.getByRole("radio", { name: /Eerst beschikbaar/ })).toBeChecked();
  await expect(page.getByRole("button", { name: "Afspraak boeken" })).toHaveCount(0);
  await page.getByRole("button", { name: "Bezichtiging aanvragen" }).click();
  await expect(page.getByText("Bezichtiging aangevraagd. Er is nog geen afspraak geboekt.")).toBeVisible();
});

test("a booking conflict shows the server alternative and keeps the request linked", async ({ page }) => {
  await setup(page, "broker");
  const times = ["2026-11-20T14:00:00+01:00", "2026-11-20T16:00:00+01:00"];
  let taken = false;
  await page.route("**/appointment-requests/" + requestId, (route) => respond(route, {
    id: requestId, case_id: caseId, status: "new", appointment_type: "viewing", preferred_slots: [times[0]],
  }));
  await page.route("**/availability/slots?**", (route) => {
    const available = taken ? times.slice(1) : times;
    return respond(route, { available_slots: available.map((starts_at) => ({ starts_at, resource_ids: [resourceId] })),
      first_available_at: available[0], timezone: "Europe/Amsterdam" });
  });
  await page.route("**/api/v1/appointments", (route) => {
    const body = route.request().postDataJSON();
    expect(body).toMatchObject({ request_id: requestId, case_id: caseId, location_id: location, starts_at: times[taken ? 1 : 0] });
    if (taken) return respond(route, viewing, 201);
    taken = true;
    return route.fulfill({ status: 409, json: { error: { code: "SLOT_UNAVAILABLE", message: "That time was taken.", details: { alternatives: times.slice(1) } } } });
  });
  await page.goto(path + "?request=" + requestId);
  await page.getByRole("button", { name: "Afspraak boeken" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "That time was taken." })).toBeVisible();
  await page.getByRole("button", { name: /16:00/ }).click();
  await expect(page.getByRole("radio", { name: /16:00/ })).toBeChecked();
  await page.getByRole("button", { name: "Afspraak boeken" }).click();
  await expect(page.getByRole("link", { name: "Bevestigd" })).toHaveAttribute("href", path + "?appointment=" + appointmentId);
});

test("harbour manager sees real reservations, dimensions and due tasks at the active marina", async ({ page }, testInfo) => {
  await setup(page, "location_manager", true);
  await page.route("**/calendar/events?**", (route) => {
    expect(new URL(route.request().url()).searchParams.get("location_id")).toBe(location);
    return respond(route, { events: [viewing], busy: [] });
  });
  await page.route("**/resources?**", (route) => respond(route, [
    { id: resourceId, name: "Berth A1", kind: "berth", capacity: 1, limits: { max_length_cm: 1200 }, active: true, version: 2 },
  ]));
  await page.route("**/location-spaces?**", (route) => respond(route, [
    { id: yachtId, code: "A1", status: "occupied", yacht_id: yachtId, max_beam_cm: 410, version: 2 },
  ]));
  await page.route("**/operational-tasks?**", (route) => respond(route, [
    { id: caseId, type: "safety_check", status: "todo", appointment_id: appointmentId, due_at_utc: "2026-11-20T12:30:00Z" },
  ]));
  await page.goto("/nl/dashboard/yachts/harbors");
  await expect(page.getByText("Berth A1")).toBeVisible();
  await expect(page.getByText("Lengte 12 m")).toBeVisible();
  await expect(page.getByText("safety check")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open takenoverzicht" })).toHaveAttribute("href", `/nl/dashboard/planning/tasks?location=${location}`);
  await expect(page.getByRole("link", { name: /14:00.*Bezichtiging/ })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(testInfo.project.use.viewport!.width);
  await page.screenshot({ path: testInfo.outputPath("harbour.png"), fullPage: true });
});

test("staff can recover an unassigned booking using a versioned assignment", async ({ page }) => {
  await setup(page, "broker");
  let assigned = false;
  const pending = { ...viewing, status: "pending_approval", needs_assignment: true, dimension_review: false };
  await page.route("**/calendar/events?**", route => respond(route, { events: [pending], busy: [] }));
  await page.route("**/appointments/" + appointmentId, route => respond(route, { ...pending, needs_assignment: !assigned, version: assigned ? 4 : 3 }));
  await page.route("**/appointment-types", route => respond(route, [{ code: "viewing", required_roles: ["broker"] }]));
  await page.route("**/resources?**", route => respond(route, [{ id: resourceId, name: "Available broker", kind: "broker", active: true, user_id: 2 }]));
  await page.route(`**/appointments/${appointmentId}/assign`, route => {
    expect(route.request().postDataJSON()).toEqual({ role: "broker", resource_id: resourceId, reason: "Cover viewing" });
    expect(route.request().headers()["if-match"]).toBe('"3"');
    expect(route.request().headers()["idempotency-key"]).toBeTruthy();
    assigned = true;
    return respond(route, { ...pending, needs_assignment: false, version: 4 });
  });
  await page.goto(path);
  await page.locator(".schedule-event").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Bevestigen", exact: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Medewerker toewijzen of vervangen" }).click();
  await dialog.getByLabel("Vereiste rol").selectOption("broker");
  await dialog.getByRole("combobox", { name: "Medewerker", exact: true }).selectOption(resourceId);
  await dialog.getByLabel("Reden", { exact: true }).fill("Cover viewing");
  await dialog.getByRole("button", { name: "Wijziging toepassen" }).click();
  await expect(dialog.getByRole("button", { name: "Bevestigen", exact: true })).toBeVisible();
});

test("dimension and workflow blockers prevent confirmation and German calendar keeps Monday first", async ({ page }) => {
  await setup(page, "broker");
  const pending = { ...viewing, status: "pending_approval", needs_assignment: false, dimension_review: true, workflow_blocker: "KYC_REQUIRED" };
  await page.route("**/calendar/events?**", route => respond(route, { events: [pending], busy: [] }));
  await page.route("**/appointments/" + appointmentId, route => respond(route, pending));
  // German comes from the workspace language (URL), like every other dashboard page.
  await page.goto(path.replace("/nl/", "/de/"));
  await expect(page.locator(".admin-calendar-grid > strong").first()).toHaveText("Mo");
  await expect(page.getByRole("button", { name: "Heute", exact: true })).toBeVisible();
  await page.locator(".schedule-event").first().click();
  await expect(page.getByRole("dialog").getByRole("status").filter({ hasText: /Yachtabmessungen/ })).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Bestätigen", exact: true })).toHaveCount(0);
});

test("offline agenda retains only the loaded window and disables booking actions", async ({ page, context }) => {
  await setup(page, "broker");
  await page.route("**/calendar/events?**", route => respond(route, { events: [viewing], busy: [] }));
  await page.goto(path);
  await expect(page.locator(".schedule-event")).toHaveCount(1);
  await context.setOffline(true);
  await expect(page.getByText(/Offline · alleen-lezen agenda/)).toBeVisible();
  await expect(page.locator(".schedule-event")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Nieuwe afspraak" })).toBeDisabled();
  await page.getByRole("button", { name: "Volgende periode" }).click();
  await expect(page.locator(".schedule-event")).toHaveCount(0);
});

test.describe("desktop drag interaction", () => {
test.skip(({ isMobile }) => !!isMobile, "Touch users use the accessible reschedule dialog.");
test("drag reschedule requires confirmation and preserves the booking after a conflict", async ({ page }) => {
  await setup(page, "broker");
  await page.route("**/calendar/events?**", route => respond(route, { events: [viewing], busy: [] }));
  let writes = 0;
  await page.route(`**/appointments/${appointmentId}/reschedule`, route => {
    writes++;
    expect(route.request().headers()["if-match"]).toBe('"3"');
    expect(route.request().postDataJSON()).toMatchObject({ starts_at: "2026-11-21T14:00:00", timezone: "Europe/Amsterdam" });
    return route.fulfill({ status: 409, json: { error: { code: "SLOT_UNAVAILABLE", message: "That time was taken.", details: { alternatives: ["2026-11-21T16:00:00+01:00"] } } } });
  });
  await page.goto(path);
  await page.locator(".schedule-event").first().dragTo(page.locator(".admin-calendar-grid > button").nth(5));
  expect(writes).toBe(0);
  await page.getByRole("button", { name: "Verplaatsing bevestigen", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "That time was taken." })).toBeVisible();
  await expect(page.locator(".schedule-event time")).toHaveAttribute("datetime", viewing.starts_at_utc);
  await expect(page.getByRole("button", { name: /16:00/ })).toBeVisible();
});
});

test("offline viewing drafts require online review and explicit submission", async ({ page, context }) => {
  await setup(page, "buyer");
  let writes = 0;
  await page.route("**/availability/slots?**", route => respond(route, {
    available_slots: [{ starts_at: "2026-11-20T14:00:00+01:00", resource_ids: [resourceId] }],
    first_available_at: "2026-11-20T14:00:00+01:00", timezone: "Europe/Amsterdam",
  }));
  await page.route(`**/cases/${caseId}/viewing-requests`, route => { writes++; return respond(route, {}, 202); });
  await page.goto(path + "?case=" + caseId);
  await page.getByRole("button", { name: "Bezichtiging inplannen" }).click();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Bewaren als niet verzonden aanvraag" }).click();
  await expect(page.getByRole("heading", { name: "Niet verzonden · bezichtigingsaanvraag" })).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole("button", { name: "Bezichtiging aanvragen", exact: true })).toBeDisabled();
  expect(writes).toBe(0);
  await page.getByRole("button", { name: "Beschikbaarheid controleren" }).click();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await page.getByRole("button", { name: "Bezichtiging aanvragen", exact: true }).click();
  await expect(page.getByText("Bezichtiging aangevraagd. Er is nog geen afspraak geboekt.")).toBeVisible();
  expect(writes).toBe(1);
});
