import { expect, test } from "@playwright/test";
test.beforeEach(async ({page}) => {
  await page.context().addCookies([{name:"XSRF-TOKEN",value:"local-test",url:"http://127.0.0.1:4455"}]);
  await page.route("**/api/v1/**", route => route.fulfill({json:{data:[]}}));
  await page.route("**/api/v1/me", route => route.fulfill({status:401,json:{error:{code:"UNAUTHENTICATED",message:"Sign in"}}}));
  await page.route("**/api/v1/public/listings/*/videos?*", route => route.fulfill({json:{data:null}}));
  await page.route("**/api/v1/public/media/**", route => route.fulfill({path:"public/images/sell-a-boat.webp"}));
});
test("legacy seller signup opens password-free Quick Start", async ({page}, info) => {
  await page.goto("/nl/signup?role=seller");
  await expect(page).toHaveURL(/\/nl\/signup\/seller$/);
  await expect(page.getByRole("heading",{name:"Start in 1 minuut"})).toBeVisible();
  await expect(page.getByLabel("Volledige naam",{exact:true})).toBeVisible();
  await expect(page.locator('input[type="password"], select[name="role"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath("seller-signup.png"),fullPage:true});
});
test("buyer registration fixes the role and preserves the actual register API", async ({page}) => {
  await page.route("**/api/v1/auth/register", route => {
    expect(route.request().postDataJSON()).toMatchObject({role:"buyer",email:"buyer@example.test"});
    return route.fulfill({json:{data:{}}});
  });
  await page.goto("/nl/signup?role=admin");
  await expect(page).toHaveURL(/\/nl\/signup\/buyer$/);
  await expect(page.locator('select[name="role"]')).toHaveCount(0);
  await page.getByLabel("Volledige naam",{exact:true}).fill("Test Buyer");
  await page.getByLabel("E-mail",{exact:true}).fill("buyer@example.test");
  await page.getByLabel("Wachtwoord",{exact:true}).fill("example-password-123");
  await page.getByRole("button",{name:"Account aanmaken",exact:true}).click();
  await expect(page.getByLabel("Zescijferige e-mailcode")).toBeVisible();
});
test("legacy auth separates login and preserves invitation secrets for intentional submission", async ({page}) => {
  await page.goto("/nl/auth?return_to=%2Fnl%2Fdashboard");
  await expect(page).toHaveURL(/\/nl\/login\?return_to=/);
  await expect(page.getByLabel("Wachtwoord",{exact:true})).toBeVisible();
  const token = "a".repeat(64);
  await page.goto("/nl/auth?mode=invite&token=" + token);
  await expect(page.getByLabel("Uitnodigingstoken")).toHaveValue(token);
  await expect(page).toHaveURL(/\/nl\/invitations\/accept\?mode=invite$/);
  await page.goto("/nl/auth?token=" + token);
  await expect(page.getByRole("heading",{name:"Beveiligde link openen"})).toBeVisible();
  await page.getByRole("link",{name:"Uitnodiging accepteren",exact:true}).click();
  await expect(page.getByLabel("Uitnodigingstoken")).toHaveValue(token);
});
test("public collection filters, pagination and empty/error states", async ({page}, info) => {
  await page.goto("/nl/yachts");
  await expect(page.getByRole("heading",{name:"Smelne 950 AK",exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:"Volgende",exact:true})).toHaveAttribute("href",/cursor=next/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath("marketplace.png"),fullPage:true});
  await page.getByLabel("Zoeken",{exact:true}).fill("empty");
  await page.getByRole("button",{name:"Zoeken",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Even een andere koers"})).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
  await page.goto("/nl/yachts?q=error");
  await expect(page.getByRole("alert").filter({hasText:"We kunnen het aanbod niet laden"})).toBeVisible();
});
test("public detail gallery and anonymous viewing request use the existing API", async ({page}, info) => {
  let sent = false;
  await page.route("**/api/v1/public/listings/smelne-950-ak/inquiries", route => {
    const body=route.request().postDataJSON();
    expect(body).toMatchObject({type:"viewing",email:"guest@example.test"});
    expect(body.message).toContain("2026-12-15 om 14:00");sent=true;
    return route.fulfill({json:{data:{case_id:"case-test",message:"Aanvraag ontvangen; afspraak nog niet bevestigd.",email_confirmation:"queued"}}});
  });
  await page.goto("/nl/jachten/smelne-950-ak");
  await expect(page.getByRole("heading",{name:"Smelne 950 AK",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Bekijk foto 1 van 2",exact:true}).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button",{name:"Volgende foto",exact:true}).click();
  await expect(page.getByRole("dialog").getByText("2 / 2")).toBeVisible();
  await page.getByRole("button",{name:"Sluiten",exact:true}).click();
  await page.getByRole("button",{name:"Bezichtiging aanvragen",exact:true}).click();
  await page.getByLabel("E-mailadres",{exact:true}).fill("guest@example.test");
  await page.getByLabel("Naam",{exact:true}).fill("Test Guest");
  await page.getByLabel("Gewenste datum",{exact:true}).fill("2026-12-15");
  await page.getByLabel("Gewenste tijd (optioneel)",{exact:true}).fill("14:00");
  await page.getByLabel("Gewenste datum en bericht",{exact:true}).fill("Graag een bezichtiging.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath("public-detail.png"),fullPage:true});
  await page.getByRole("button",{name:"Versturen",exact:true}).click();
  await expect(page.getByText("Aanvraag ontvangen; afspraak nog niet bevestigd.")).toBeVisible();
  expect(sent).toBe(true);
});
test("server-approved SEO paths resolve publicly and correct stale segments", async ({page}) => {
  await page.goto("/nl/jachten/blue-wave-p9q4");
  await expect(page).toHaveURL(/\/nl\/yachts\/bavaria\/cruiser-37\/2018\/blue-wave-p9q4$/);
  await expect(page.getByRole("heading",{name:"Smelne 950 AK",exact:true})).toBeVisible();
  await page.goto("/nl/yachts/old/model/2017/blue-wave-p9q4");
  await expect(page).toHaveURL(/\/nl\/yachts\/bavaria\/cruiser-37\/2018\/blue-wave-p9q4$/);
});
test("anonymous questions require contact details without registration", async ({page}) => {
  await page.route("**/api/v1/public/listings/smelne-950-ak/inquiries", route => {
    expect(route.request().postDataJSON()).toMatchObject({type:"question",name:"Test Guest",email:"guest@example.test",message:"Is dit jacht nog beschikbaar?"});
    return route.fulfill({json:{data:{case_id:"question-test",message:"Vraag ontvangen.",email_confirmation:"queued"}}});
  });
  await page.goto("/nl/jachten/smelne-950-ak");
  await expect(page.getByLabel("Naam",{exact:true})).toHaveAttribute("required", "");
  await page.getByLabel("Naam",{exact:true}).fill("Test Guest");
  await page.getByLabel("E-mailadres",{exact:true}).fill("guest@example.test");
  await page.getByLabel("Bericht",{exact:true}).fill("Is dit jacht nog beschikbaar?");
  await page.getByRole("button",{name:"Versturen",exact:true}).click();
  await expect(page.getByText("Vraag ontvangen.",{exact:true})).toBeVisible();
});
test("five synthetic drafts stay separate and missing years block the review simulation", async ({page}, info) => {
  await page.goto("/nl/yachts/drafts");
  await expect(page.locator('button.yacht-market-card')).toHaveCount(5);
  await page.getByRole("button",{name:/Bouwjaar ontbreekt/}).click();
  await expect(page.getByText("Het bouwjaar is nog niet geverifieerd.",{exact:false})).toBeVisible();
  await page.getByRole("button",{name:"Voorbeeld bekijken",exact:true}).click();
  await expect(page.getByRole("button",{name:"Test beoordeling",exact:true})).toBeDisabled();
  await page.getByLabel("Geverifieerd bouwjaar").fill("2016");
  await page.getByRole("button",{name:"Voorbeeld bekijken",exact:true}).click();
  await page.getByRole("button",{name:"Test beoordeling",exact:true}).click();
  await page.getByRole("button",{name:"Test goedkeuring",exact:true}).click();
  await expect(page.getByRole("status")).toContainText("Goedgekeurd (simulatie)");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath("drafts.png"),fullPage:true});
});
