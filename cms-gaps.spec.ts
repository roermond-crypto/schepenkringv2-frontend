import {test, expect, type Page} from "@playwright/test";
const fixture = "http://127.0.0.1:4402";
const uid = (n: number) => "01KAZ0000000000000000" + String(n).padStart(6,"0");
const control = (request: any, data: object) => request.post(fixture + "/__qa/control", {data});
const state = async (request: any) => (await (await request.get(fixture + "/__qa/state")).json()).data;
async function editor(page: Page, locale = "nl") {
  await page.goto("/" + locale);
  await page.getByRole("button", {name:"Pagina bewerken", exact:true}).click();
  await page.getByRole("button", {name:"Paginakop bewerken", exact:true}).click();
  await expect(page.getByLabel("Paginakop", {exact:true})).toBeEnabled();
}
test.beforeEach(async ({page, request}) => {
  await request.post(fixture + "/__qa/reset");
  await page.route("**/*", route => ["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort());
  page.on("dialog", dialog => dialog.accept());
});
test.afterEach(async ({page}, info) => {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  await page.screenshot({path: info.outputPath("screen.png")});
});

test("review handoff, independent approval and request changes", async ({page, request}) => {
  await editor(page);
  await page.getByLabel("Paginakop", {exact:true}).fill("Review concept");
  await expect(page.getByRole("status")).toContainText("Concept opgeslagen");
  await page.getByRole("button", {name:"Indienen voor review", exact:true}).click();
  await expect(page.getByRole("status")).toContainText("ingediend voor review");
  expect((await state(request)).live.fields["hero.title"]).toBe("Koop en verkoop met zekerheid.");
  await page.goto("/nl/dashboard/admin?section=content");
  await page.getByText("Redactionele reviewqueue", {exact:true}).click();
  await page.getByRole("button", {name:"Reviews laden", exact:true}).click();
  await expect(page.getByText("Een andere bevoegde redacteur moet deze aanvraag beoordelen.")).toBeVisible();
  await expect(page.getByRole("button", {name:"Goedkeuren zonder publiceren"})).toHaveCount(0);
  await control(request, {actorId:"2"}); await page.reload();
  await page.getByText("Redactionele reviewqueue", {exact:true}).click();
  await page.getByRole("button", {name:"Reviews laden", exact:true}).click();
  await expect(page.getByRole("button", {name:"Goedkeuren zonder publiceren"})).toBeDisabled();
  await page.getByRole("button", {name:"Reviewrevisie bekijken"}).click();
  await expect(page.getByRole("button", {name:"Goedkeuren zonder publiceren"})).toBeEnabled();
  await page.getByRole("button", {name:"Goedkeuren zonder publiceren"}).click();
  await expect(page.getByText("Geen reviews gevonden.")).toBeVisible();
  let data = await state(request); expect(data.reviews[0].status).toBe("approved");
  expect(data.live.fields["hero.title"]).toBe("Koop en verkoop met zekerheid.");
  await control(request, {reviews:[{...data.reviews[0],status:"pending",is_stale:true}]});
  await page.getByRole("button", {name:"Reviews laden", exact:true}).click();
  await expect(page.getByRole("button", {name:"Goedkeuren zonder publiceren"})).toBeDisabled();
  await page.getByLabel("Reviewnotitie", {exact:true}).fill("Graag introductie bijwerken");
  await page.getByRole("button", {name:"Wijzigingen aanvragen", exact:true}).click();
  await expect(page.getByText("Geen reviews gevonden.")).toBeVisible();
  expect((await state(request)).reviews[0].status).toBe("changes_requested");
});

for (const locale of ["en","de"]) test(`${locale} inline revision and public fallback`, async ({page, request}) => {
  for (const path of ["", "/aankopen", "/verkopen"]) {
    await page.goto("/" + locale + path);
    await expect(page.locator(".cms-translation-note")).toContainText(locale === "en" ? "translation missing" : "Übersetzung fehlt");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  }
  await editor(page, locale);
  const title = locale === "en" ? "Buy with confidence" : "Sicher kaufen";
  await page.getByLabel("Paginakop", {exact:true}).fill(title);
  await expect(page.getByRole("dialog").getByRole("status")).toContainText("Concept opgeslagen");
  const data = await state(request); expect(data.events.at(-1).body.locale).toBe(locale);
  expect(data.live.locale).toBe("nl");
  await page.getByRole("button", {name:"Concept bekijken", exact:true}).click();
  await expect(page.getByText("Privévoorbeeld · " + locale.toUpperCase(), {exact:true})).toBeVisible();
  await expect(page.locator("#public-title")).toHaveText(title);
  await page.getByRole("button", {name:"Terug naar bewerken"}).click();
  await page.getByRole("button", {name:"Publiceren", exact:true}).click();
  await expect(page.getByRole("dialog").getByRole("status")).toContainText("Live versie bijgewerkt");
  await page.goto("/" + locale);
  await expect(page.locator("#public-title")).toHaveText(title);
  await expect(page.locator(".cms-translation-note")).not.toContainText(locale === "en" ? "translation missing" : "Übersetzung fehlt");
});

test("stale edit compares fields and rebases selected values", async ({page, request}) => {
  await editor(page);
  await control(request, {conflict:true,remoteFields:{"hero.title":"Andere redacteur", "body.title":"Andere sectiekop"}});
  await page.getByLabel("Paginakop", {exact:true}).fill("Mijn lokale kop");
  const comparison = page.getByRole("region", {name:"Wijzigingen vergelijken"});
  await expect(comparison).toBeVisible();
  await expect(comparison.getByText("Mijn lokale kop",{exact:true})).toBeVisible();
  await expect(comparison.getByText("Andere redacteur",{exact:true})).toBeVisible();
  await expect(comparison.getByRole("button", {name:"Keuzes toepassen op concept"})).toBeDisabled();
  await comparison.getByLabel("Keuze voor hero.title").selectOption("local");
  await comparison.getByRole("button", {name:"Keuzes toepassen op concept"}).click();
  await expect(page.getByRole("status")).toContainText("Concept opgeslagen");
  const data = await state(request);
  expect(data.draft.fields["hero.title"]).toBe("Mijn lokale kop"); expect(data.draft.fields["body.title"]).toBe("Andere sectiekop");
  expect(data.events.at(-1).body.base_revision_id).toBe(uid(101));
});

for (const drifted of [false,true]) test(`shared replacement undo with drift=${drifted}`, async ({page, request}) => {
  await control(request, {drifted,batches:[{id:uid(801),old_asset_id:uid(2),new_asset_id:uid(3),status:"applied",change_reason:"Nieuwe foto",created_at:"2026-11-25T08:00:00Z",items:2}]});
  await page.goto("/nl/dashboard/admin?section=media"); await page.getByRole("button", {name:/qa-haven.png/}).click();
  await page.getByLabel("Reden van wijziging", {exact:true}).fill("Oude foto herstellen");
  await page.getByText("Vervangingsgeschiedenis en ongedaan maken", {exact:true}).click();
  await page.getByRole("button", {name:"Vervangingen laden", exact:true}).click();
  await page.getByRole("button", {name:"Terugdraaien bekijken", exact:true}).click();
  await expect(page.getByRole("region",{name:"Impact van terugdraaien"})).toContainText("DE");
  const undo = page.getByRole("button", {name:"Volledige vervanging ongedaan maken", exact:true});
  if (drifted) {await expect(undo).toBeDisabled(); expect((await state(request)).events.some((e:any) => e.action === "batch-revert")).toBe(false);}
  else {await undo.click(); await expect(page.getByText("Volledige vervanging teruggedraaid.", {exact:true})).toBeVisible(); expect((await state(request)).events.filter((e:any) => e.action === "batch-revert")).toHaveLength(1);}
});

test("workspace loading uses configured canonical logo", async ({page, request}) => {
  await control(request, {slots:[{slot_key:"primary_logo",asset_id:uid(4),version:1}]});
  let release!: () => void;
  const ready = new Promise<void>(resolve => {release = resolve;});
  await page.route("**/api/v1/me*", async route => {await ready; await route.continue();});
  await page.goto("/nl/dashboard/admin");
  await expect(page.locator(".admin-topbar-brand img")).toHaveAttribute("src", /\/api\/v1\/public\/media\//);
  release();
  await expect(page.locator(".admin-loading-sidebar")).toHaveCount(0);
});
