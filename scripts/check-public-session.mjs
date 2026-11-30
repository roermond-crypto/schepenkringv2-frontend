import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const origin = process.env.NAVIGATION_TEST_URL ?? "http://127.0.0.1:3000";
const browser = await chromium.launch({channel:"chrome", headless:true});
const baseAccount = {
  id:"session-check", display_name:"Session check", email:"check@example.test", status:"active", email_verified:true,
  roles:[{key:"buyer",scope_type:"platform",scope_id:null}], capabilities:["pages.view","pages.update"],
  active_context:{scope_type:"platform",scope_id:null}, permission_version:1, readiness:{}, navigation:[],
};
let account;
let contentReads = 0;
try {
  const page = await browser.newPage({viewport:{width:1440,height:1000}});
  page.setDefaultTimeout(20_000);
  await page.route("**/api/v1/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/me") return route.fulfill({status:account ? 200 : 401, contentType:"application/json", body:JSON.stringify(account ? {data:account} : {error:{code:"UNAUTHENTICATED",message:"Sign in"}})});
    if (path === "/api/v1/content") {
      contentReads++;
      return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({data:[],meta:{last_page:1}})});
    }
    return route.fulfill({status:503,contentType:"application/json",body:'{"error":{"code":"OFFLINE","message":"Offline test"}}'});
  });
  const refresh = () => page.evaluate(() => window.dispatchEvent(new Event("focus")));
  const toolbar = page.getByRole("toolbar",{name:"Inline CMS"});
  await page.goto(`${origin}/en`);
  await expect(page.locator('.header-actions a[href="/en/auth"]').first()).toBeVisible();
  await expect(toolbar).toHaveCount(0);

  account = {...baseAccount};
  await refresh();
  await expect(page.locator('.header-actions a[href="/en/dashboard"]').first()).toBeVisible();
  await expect(page.locator('.header-actions a[href="/en/auth"]')).toHaveCount(0);
  await expect(page.locator('.header-actions a[href="/en/signup"]')).toHaveCount(0);
  await expect(toolbar).toHaveCount(0);
  await page.goto(`${origin}/en?cms_edit=hero.title`);
  await expect(page.locator('.header-actions a[href="/en/dashboard"]').first()).toBeVisible();
  await expect(toolbar).toHaveCount(0);
  assert.equal(contentReads,0,"Non-admin must not load CMS content");

  for (const route of ["auth","signup"]) {
    await page.goto(`${origin}/en/${route}`);
    await expect(page.getByRole("heading",{name:"You are already signed in."})).toBeVisible();
    await expect(page.locator(".account-login-card form")).toHaveCount(0);
  }

  account = {...baseAccount, roles:[{key:"super_admin",scope_type:"platform",scope_id:null}]};
  for (const [locale, edit, view] of [["en","Edit","View"],["nl","Bewerken","Bekijken"],["de","Bearbeiten","Ansehen"]]) {
    await page.goto(`${origin}/${locale}`);
    await expect(toolbar).toBeVisible();
    await expect(toolbar.getByRole("button",{name:view,exact:true})).toHaveAttribute("aria-pressed","true");
    await toolbar.getByRole("button",{name:edit,exact:true}).click();
    await expect(page.getByRole("button",{name:"Paginakop bewerken",exact:true})).toBeVisible();
    await toolbar.getByRole("button",{name:view,exact:true}).click();
    await expect(page.locator(".cms-pencil")).toHaveCount(0);
  }
  await page.goto(`${origin}/en`);
  await toolbar.getByRole("button",{name:"Edit",exact:true}).click();
  await page.getByRole("button",{name:"Paginakop bewerken",exact:true}).click();
  await expect(page).toHaveURL(/cms_edit=hero.title/);
  await expect(page.getByRole("heading",{name:"Pagina bewerken",exact:true})).toBeVisible();
  await toolbar.getByRole("button",{name:"View",exact:true}).click();
  await expect(page.locator("#public-title")).toBeVisible();
  await expect(page).not.toHaveURL(/cms_edit=/);

  account = {...account,capabilities:["pages.view"]};
  await refresh();
  await expect(toolbar).toHaveCount(0);
  account = {...account,capabilities:["pages.view","pages.update"]};
  await refresh();
  await expect(toolbar).toBeVisible();
  account = {...account,capabilities:["pages.view","pages.update"],active_context:{scope_type:"organization",scope_id:"other"}};
  await refresh();
  await expect(toolbar).toHaveCount(0);
  account = undefined;
  await page.evaluate(() => { const channel=new BroadcastChannel("nauticsecure.session"); channel.postMessage("signed-out"); channel.close(); });
  await expect(page.locator('.header-actions a[href="/en/auth"]').first()).toBeVisible();
  await expect(toolbar).toHaveCount(0);

  account = {...baseAccount};
  await page.setViewportSize({width:390,height:844});
  await refresh();
  await page.getByRole("button",{name:"Open menu",exact:true}).click();
  await expect(page.locator('#mobile-navigation > a[href="/en/dashboard"]')).toBeVisible();
  await expect(page.locator('#mobile-navigation > a[href="/en/auth"]')).toHaveCount(0);
  await expect(page.locator('#mobile-navigation > a[href="/en/signup"]')).toHaveCount(0);
  console.log("PASS: guest/buyer/Super Admin visibility, CMS edit/view, permission and scope checks, session updates, signed-in auth forms, and mobile account links.");
} finally {
  await browser.close();
}
