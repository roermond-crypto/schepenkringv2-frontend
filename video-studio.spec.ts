import { expect, test, type Page } from "@playwright/test";
import { publishableArtifacts, sceneId, validateVideo, type VideoProject } from "./app/video-studio";
const id = "01K00000000000000000000001";
const listing = "01K00000000000000000000002";
const revision = "01K00000000000000000000003";
const scene = {id: "01K00000000000000000000004", asset_id: "01K00000000000000000000005", effect: "static" as const, duration_ms: 5000, texts: {nl: "Ontdek de Smelne", de: "Entdecken Sie die Smelne", fr: "Découvrez le Smelne", en: "Discover the Smelne"}, locks: [], stale_locales: []};
const project: VideoProject = {id, listing_id: listing, version: 3, published_revision_id: null, current_revision: {id: revision, number: 2, source_revision_id: revision, scenes_json: [scene]}, history: [{id: revision, number: 2, created_at: "2026-11-25T10:00:00Z"}], artifacts: [], operations: [], costs: {budget_usd_minor: 500, estimated_spend_usd_minor: 50, reserved_usd_minor: 0}};
const url = `/en/dashboard/video-studio?listing=${listing}&project=${id}`;
async function setup(page: Page, editable = true) {
  await page.context().addCookies([{name: "XSRF-TOKEN", value: "fixture", url: "http://127.0.0.1:4407"}]);
  await page.route("**/api/v1/**", route => {
    const path = new URL(route.request().url()).pathname.slice(7);
    if (path.startsWith("/public/media/")) return route.fulfill({path: "public/brand/dashboard-yacht.webp"});
    const data = path === "/me" ? {id: "1", display_name: "Video broker", email: "broker@example.test", email_verified: true, status: "active", roles: [{key: "broker", scope_type: "platform", scope_id: null}], capabilities: ["yachts.view", ...(editable ? ["yachts.update", "yachts.publish"] : [])], readiness: {}, permission_version: 1, active_context: {scope_type: "platform", scope_id: null}, navigation: []}
      : path === "/bootstrap" ? {brand: {}}
      : path === "/listings" ? [{id: listing, title: "Smelne 950 AK", slug: "smelne-950", active_revision_id: revision}]
      : path === `/video-projects/${id}` || path === `/listings/${listing}/video-project` ? project
      : path === `/listings/${listing}/preview` ? {images: [{asset_id: scene.asset_id, url: `/api/v1/public/media/${scene.asset_id}/${"a".repeat(64)}`}]} : [];
    return route.fulfill({json: {data}});
  });
}
test("saves localized edits with concurrency and protected fields", async ({page}, info) => {
  await setup(page); let saved = false;
  await page.route(`**/api/v1/video-projects/${id}`, route => {
    if (route.request().method() !== "PATCH") return route.fulfill({json: {data: project}});
    expect(route.request().headers()["if-match"]).toBe('"3"');
    expect(route.request().headers()["idempotency-key"]).toBeTruthy();
    const body = route.request().postDataJSON();
    expect(body.scenes[0].texts.de).toBe("Geprüfte Beschreibung");
    expect(body.scenes[0].texts.nl).toBe(scene.texts.nl);
    expect(body.scenes[0].locks).toContain("texts.de");
    saved = true; return route.fulfill({json: {data: {...project, version: 4, current_revision: {...project.current_revision, scenes_json: body.scenes}}}});
  });
  await page.goto(url);
  await page.getByRole("tab", {name: /Deutsch/}).click();
  
  await page.getByRole("textbox", {name: /Scene text/}).fill("Geprüfte Beschreibung");
  await expect(page.getByRole("button", {name: "Regenerate preview", exact: true})).toBeDisabled();
  await page.getByRole("button", {name: "Save draft", exact: true}).click();
  await expect(page.getByRole("status").filter({hasText: "Draft saved"})).toBeVisible(); expect(saved).toBe(true);
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.evaluate(() => document.body.clientWidth));
  await page.screenshot({path: info.outputPath("video-studio.png"), fullPage: true});
});
test("version conflict retains edits and does not render or publish", async ({page}) => {
  await setup(page);
  await page.route(`**/api/v1/video-projects/${id}`, route => route.request().method() === "PATCH" ? route.fulfill({status: 409, json: {error: {code: "VERSION_CONFLICT", message: "The video project changed."}}}) : route.fulfill({json: {data: project}}));
  await page.goto(url); 
  await page.getByRole("textbox", {name: /Scene text/}).fill("My protected correction");
  await page.getByRole("button", {name: "Save draft", exact: true}).click();
  await expect(page.locator(".vs-studio").getByRole("alert")).toContainText("Reload the latest record");
  await expect(page.getByRole("textbox", {name: /Scene text/})).toHaveValue("My protected correction");
  await expect(page.getByRole("button", {name: "Publish reviewed version"})).toBeDisabled();
});
test("read-only users cannot edit or create a project", async ({page}) => {
  await setup(page, false); await page.goto(url);
  await expect(page.getByRole("button", {name: "Save draft", exact: true})).toBeDisabled();
  await expect(page.getByRole("button", {name: "Add scene", exact: true})).toBeDisabled();
  
  await expect(page.getByRole("textbox", {name: /Scene text/})).toBeDisabled();
});
test("duplicate uses valid unique IDs and invalid durations cannot save", async ({page}) => {
  await setup(page); await page.goto(url);
  await page.getByRole("button", {name: "Duplicate scene", exact: true}).click();
  await expect(page.locator(".vs-scene")).toHaveCount(2);
  
  await page.getByRole("spinbutton", {name: "Duration (seconds)"}).fill("21");
  await expect(page.getByRole("button", {name: "Save draft", exact: true})).toBeDisabled();
  await expect(page.locator(".vs-studio").getByRole("alert")).toContainText("1–20 seconds");
});
test("schema guards reject invalid timings and incomplete publication variants", () => {
  expect(sceneId()).toMatch(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
  expect(validateVideo([scene])).toBe(true);
  expect(validateVideo([{...scene, duration_ms: 999}])).toBe(false);
  expect(validateVideo([{...scene, texts: {...scene.texts, en: "<script>"}}])).toBe(false);
  expect(publishableArtifacts(project)).toBe(false);
});

test("scene JSON distinguishes unsaved edits and storyboard never claims MP4 playback", async ({page}) => {
  await setup(page); await page.goto(url);
  await page.getByText("Inspect saved scene JSON", {exact: true}).click();
  await expect(page.locator(".vs-project pre")).toContainText(scene.asset_id);
  await page.getByRole("textbox", {name: /Scene text/}).fill("Reviewed scene correction");
  await expect(page.getByText("Inspect unsaved scene JSON", {exact: true})).toBeVisible();
  await expect(page.locator(".vs-project pre")).toContainText("Reviewed scene correction");
  await page.getByLabel("Storyboard scene", {exact: true}).selectOption(scene.id);
  await expect(page.locator(".vs-storyboard")).toContainText("Reviewed scene correction");
  await expect(page.locator(".vs-storyboard")).toContainText("actual MP4");
  await expect(page.locator(".vs-preview video")).toHaveCount(0);
  await expect(page.getByRole("button", {name: "Publish reviewed version"})).toBeDisabled();
});

test("rendered video uses the actual artifact subtitle endpoint", async ({page}) => {
  await setup(page);
  const artifact = {id: sceneId(), kind: "preview", locale: "en", aspect: "16:9", status: "ready", quality_json: {passed: true}};
  await page.route(`**/api/v1/video-projects/${id}`, route => route.fulfill({json: {data: {...project, artifacts: [artifact]}}}));
  await page.goto(url);
  await expect(page.locator(".vs-preview video track")).toHaveAttribute("src", `/api/v1/video-projects/${id}/artifacts/${artifact.id}/download?format=vtt`);
  await expect(page.locator(".vs-preview video track")).toHaveAttribute("default", "");
  await page.getByLabel("Show subtitles during playback").uncheck();
  await expect(page.locator(".vs-preview video track")).not.toHaveAttribute("default");
});
test("regeneration targets only the selected language and scene", async ({page}) => {
  await setup(page); let called = false;
  await page.route(`**/api/v1/video-projects/${id}/regenerate`, route => {
    expect(route.request().postDataJSON()).toEqual({scene_ids: [scene.id], locales: ["fr"]});
    expect(route.request().headers()["if-match"]).toBe('"3"'); called = true;
    return route.fulfill({json: {data: project}});
  });
  await page.goto(url); await page.getByRole("tab", {name: /Français/}).click();
  await page.getByRole("button", {name: "Refresh scene text", exact: true}).click();
  await expect.poll(() => called).toBe(true);
});
test("render errors retain the editor and cannot publish", async ({page}) => {
  await setup(page);
  await page.route(`**/api/v1/video-projects/${id}/render`, route => {
    expect(route.request().postDataJSON()).toEqual({kind: "preview", locale: "en", aspect: "16:9"});
    return route.fulfill({status: 503, json: {error: {code: "VIDEO_PROVIDER_DISABLED", message: "Worker unavailable"}}});
  });
  await page.goto(url); await page.getByRole("button", {name: "Regenerate preview", exact: true}).click();
  await expect(page.locator(".vs-studio").getByRole("alert")).toContainText("API is unavailable");
  await expect(page.getByRole("textbox", {name: /Scene text/})).toHaveValue(scene.texts.en);
  await expect(page.getByRole("button", {name: "Publish reviewed version"})).toBeDisabled();
});
test("opening a listing creates or retrieves its project", async ({page}) => {
  await setup(page); let created = false;
  await page.route(`**/api/v1/listings/${listing}/video-project`, route => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().headers()["idempotency-key"]).toBeTruthy(); created = true;
    return route.fulfill({json: {data: project}});
  });
  await page.goto(`/en/dashboard/video-studio?listing=${listing}`);
  await page.getByRole("button", {name: "Open / create video project"}).click();
  await expect(page).toHaveURL(url); await expect.poll(() => created).toBe(true);
  await expect(page.getByRole("textbox", {name: /Scene text/})).toHaveValue(scene.texts.en);
});
test("restoring a historical revision uses the versioned rollback API", async ({page}) => {
  await setup(page); const previous = "01K00000000000000000000006"; let restored = false;
  const withHistory = {...project, history: [...project.history, {id: previous, number: 1, created_at: "2026-11-24T10:00:00Z"}]};
  await page.route(`**/api/v1/video-projects/${id}`, route => route.fulfill({json: {data: withHistory}}));
  await page.route(`**/api/v1/video-projects/${id}/rollback`, route => {
    expect(route.request().postDataJSON()).toEqual({revision_id: previous});
    expect(route.request().headers()["if-match"]).toBe('"3"'); restored = true;
    return route.fulfill({json: {data: {...project, version: 4}}});
  });
  await page.goto(url); await page.getByRole("button", {name: "Revision history"}).click();
  await page.getByRole("button", {name: "Restore", exact: true}).last().click();
  await expect.poll(() => restored).toBe(true);
});
test("publication requires explicit review of every final artifact", async ({page}) => {
  await setup(page); let published = false;
  const complete = {...project, artifacts: ["nl", "de", "fr", "en"].flatMap(locale => ["16:9", "9:16", "1:1"].map(aspect => ({id: sceneId(), kind: "final", locale, aspect, status: "ready", quality_json: {passed: true, narrated: true}})))};
  await page.route(`**/api/v1/video-projects/${id}`, route => route.fulfill({json: {data: complete}}));
  await page.route(`**/api/v1/video-projects/${id}/publish`, route => {
    const body = route.request().postDataJSON(); expect(body.revision_id).toBe(revision); expect(body.reviewed_artifact_ids).toHaveLength(12); published = true;
    return route.fulfill({json: {data: {...complete, published_revision_id: revision}}});
  });
  await page.goto(url);
  await page.getByRole("textbox", {name: "Publication reason"}).fill("Reviewed all language and format versions.");
  await expect(page.getByRole("button", {name: "Publish reviewed version"})).toBeDisabled();
  for (const artifact of complete.artifacts) {
    const row = page.locator(".vs-review-grid > div").filter({hasText: `${artifact.locale.toUpperCase()} · ${artifact.aspect}`});
    await row.getByRole("button").click();
    await expect(page.locator(".vs-preview video")).toHaveAttribute("src", `/api/v1/video-projects/${id}/artifacts/${artifact.id}/download?format=mp4`);
    // The browser test does not generate a real MP4; signal the player load to exercise the review gate.
    await page.locator(".vs-preview video").dispatchEvent("loadeddata");
    await row.getByRole("checkbox").check();
  }
  await page.getByRole("button", {name: "Publish reviewed version"}).click();
  await expect.poll(() => published).toBe(true);
  await expect(page.getByRole("status").filter({hasText: "Video published successfully"})).toBeVisible();
});
test("AI director queues and applies a reviewed project-scoped plan", async ({page}) => {
  await setup(page); let prepared = false; let approved = false;
  const proposalId = "01K00000000000000000000007";
  const proposal = {id: proposalId, entity: {id}, version: 2, review_status: "pending", expires_at: null, suggestion: {scene_order: [scene.id], effects: [{scene_id: scene.id, effect: "zoom_in"}]}};
  await page.route("**/api/v1/ai/proposals?**", route => route.fulfill({json: {data: prepared ? [proposal] : []}}));
  await page.route("**/api/v1/ai/tasks/video.plan/prepare", route => {
    expect(route.request().postDataJSON()).toEqual({entity_id: id}); expect(route.request().headers()["idempotency-key"]).toBeTruthy(); prepared = true;
    return route.fulfill({status: 202, json: {data: {queued: true}}});
  });
  await page.route(`**/api/v1/ai/proposals/${proposalId}`, route => route.fulfill({json: {data: proposal}}));
  await page.route(`**/api/v1/ai/proposals/${proposalId}/decision`, route => {
    expect(route.request().postDataJSON()).toEqual({decision: "approve", expected_version: 2, reason: "Verified scene order and effect"}); approved = true;
    return route.fulfill({json: {data: {...proposal, review_status: "approved"}}});
  });
  await page.goto(url); await page.getByRole("button", {name: "Improve video with AI"}).click();
  await expect(page.getByRole("status").filter({hasText: "AI plan queued"})).toBeVisible();
  await page.getByRole("button", {name: "Refresh AI proposals"}).click();
  await page.getByRole("button", {name: /Review AI proposal/}).click();
  await page.getByRole("textbox", {name: "Review reason", exact: true}).fill("Verified scene order and effect");
  await page.getByRole("button", {name: "Apply reviewed plan"}).click();
  await expect.poll(() => approved).toBe(true);
});
