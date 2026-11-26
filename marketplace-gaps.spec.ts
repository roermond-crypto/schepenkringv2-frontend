import { expect, test, type Page } from "@playwright/test";
import {card,listing,capture} from "./marketplace-gaps-data.mjs";
const location="location-1";
async function workspace(page: Page, role: string, capabilities: string[], scope = "platform") {
  await page.context().addCookies([{name:"XSRF-TOKEN", value:"local-test", url:"http://127.0.0.1:4398"}]);
  await page.route("**/api/v1/me", route => route.fulfill({json:{data:{
    id:"2", display_name:"Task 06 test", email:"test@example.test", email_verified:true, status:"active",
    roles:[{key:role,scope_type:scope,scope_id:scope === "location" ? location : null}], capabilities,
    readiness:{[role]:{mode:"onboarding_only",state:"incomplete"}}, permission_version:1,
    active_context:{scope_type:scope,scope_id:scope === "location" ? location : null}, navigation:[],
  }}}));
  await page.route("**/api/v1/bootstrap", route => route.fulfill({json:{data:{brand:{}}}}));
}

test("private draft and revision previews use the buyer presentation and handle denied access", async ({page}, info) => {
  await workspace(page,"seller",["yachts.view","yachts.update"]);
  await page.route("**/api/v1/listings?*", route => route.fulfill({json:{data:[listing]}}));
  await page.route("**/api/v1/listings/" + listing.id, route => route.fulfill({json:{data:{...listing,status:"draft",active_revision_id:null}}}));
  const revisions = capture("listing-revisions");
  await page.route("**/api/v1/listings/*/revisions", route => route.fulfill({json:revisions}));
  let denied = false;
  await page.route("**/api/v1/listings/*/preview*", route => {
    expect(route.request().method()).toBe("GET");
    if (denied) return route.fulfill({status:403,json:{error:{code:"FORBIDDEN",message:"Preview access denied"}}});
    const revision = new URL(route.request().url()).searchParams.get("revision_id");
    if (revision) expect(revision).toBe(revisions.data[0].id);
    return route.fulfill({json:{data:{...capture("public-listing-detail").data,title:revision ? "Revision preview" : "Draft preview",status:"draft",description:"Private draft description"}}});
  });
  await page.route("**/api/v1/public/media/**", route => route.fulfill({path:"public/images/sell-a-boat.webp"}));
  await page.goto("/admin/listings/" + listing.id + "/review");
  await page.getByRole("button",{name:"Advertentievoorbeeld",exact:true}).click();
  const preview = page.getByRole("region",{name:"Privé advertentievoorbeeld"});
  await expect(preview.getByRole("heading",{name:"Draft preview"})).toBeVisible();
  await expect(preview.getByText("Private draft description")).toBeVisible();
  await expect(preview.getByRole("heading",{name:"Motoren",exact:true})).toBeVisible();
  await expect(preview.getByRole("img",{name:"Zijaanzicht"})).toBeVisible();
  await expect(preview.getByRole("link")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath("private-preview.png"),fullPage:true});
  await page.getByRole("button",{name:"Advertentievoorbeeld",exact:true}).click();
  await page.getByRole("button",{name:"Revisies bekijken"}).click();
  await page.locator("details").filter({has:page.getByRole("button",{name:"Deze revisie bekijken"})}).first().locator("summary").click();
  await page.getByRole("button",{name:"Deze revisie bekijken"}).first().click();
  await expect(page.getByRole("heading",{name:"Revision preview"})).toBeVisible();
  await page.getByRole("button",{name:"Revisies bekijken"}).click();
  denied = true;
  await page.getByRole("button",{name:"Advertentievoorbeeld",exact:true}).click();
  await expect(page.getByRole("alert").filter({hasText:"Preview access denied"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Draft preview"})).toHaveCount(0);
});

test("saved search notifications use versioned preferences and paginated alerts", async ({page}) => {
  await page.context().addCookies([{name:"XSRF-TOKEN",value:"local-test",url:"http://127.0.0.1:4398"}]);
  let search = {id:"saved-1",name:"Mijn jachten",filters:{make:"Smelne"},notify_enabled:true,last_notified_at:"2026-11-25T10:00:00Z",version:1};
  await page.route("**/api/v1/favorites", route => route.fulfill({json:{data:[]}}));
  await page.route("**/api/v1/saved-searches", route => {
    if (route.request().method() === "POST") expect(route.request().postDataJSON()).toMatchObject({notify_enabled:true,filters:{make:"Smelne"}});
    return route.fulfill({json:{data:route.request().method() === "POST" ? search : [search]}});
  });
  let conflict = false;
  await page.route("**/api/v1/saved-searches/saved-1", route => {
    expect(route.request().headers()["if-match"]).toBe('"' + search.version + '"');
    if (conflict) { search = {...search,version:search.version+1}; return route.fulfill({status:409,json:{error:{code:"VERSION_CONFLICT",message:"Search changed"}}}); }
    search = {...search, ...route.request().postDataJSON(),version:search.version+1};
    return route.fulfill({json:{data:search}});
  });
  await page.route("**/api/v1/saved-search-alerts*", route => {
    const cursor = new URL(route.request().url()).searchParams.get("cursor");
    if (cursor) expect(cursor).toBe("next-alert");
    return route.fulfill({json:{data:cursor ? [] : [{id:"alert-1",search_id:search.id,listing:card,created_at:search.last_notified_at}],meta:{next_cursor:cursor ? null : "next-alert"}}});
  });
  await page.goto("/nl/yachts?make=Smelne");
  await page.getByLabel("Naam zoekopdracht",{exact:true}).fill("Mijn jachten");
  await page.getByLabel("Meldingen bij nieuwe matches",{exact:true}).check();
  await page.getByRole("button",{name:"Bewaar zoekopdracht",exact:true}).click();
  await expect(page.getByText("Zoekopdracht opgeslagen.")).toBeVisible();
  await page.getByRole("button",{name:"Favorieten en zoekopdrachten"}).click();
  await expect(page.getByText(/Laatste melding:/)).toBeVisible();
  await page.getByLabel("Meldingen voor Mijn jachten",{exact:true}).uncheck();
  await expect(page.getByText("Meldingen uitgeschakeld.")).toBeVisible();
  conflict = true;
  await page.getByLabel("Meldingen voor Mijn jachten",{exact:true}).check();
  await expect(page.getByRole("alert")).toContainText("Search changed");
  await expect(page.getByLabel("Meldingen voor Mijn jachten",{exact:true})).not.toBeChecked();
  await page.getByRole("button",{name:"Meldingen bekijken"}).click();
  await expect(page.getByRole("heading",{name:card.title,exact:true})).toHaveCount(2);
  await page.getByRole("button",{name:"Meer meldingen laden"}).click();
  await expect(page.getByRole("button",{name:"Meer meldingen laden"})).toHaveCount(0);
});
