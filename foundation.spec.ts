import {test,expect,type Page,type TestInfo} from "@playwright/test";
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {randomUUID} from "node:crypto";
import {spawn} from "node:child_process";
import type {Account} from "./app/api-client";

const brand = process.env.FOUNDATION_BRAND ?? "nauticsecure";
const runtime = JSON.parse(readFileSync(resolve(".navigation-real-test-results",brand,"runtime.json"),"utf8"));
const roles = ["buyer","seller","location_staff","location_manager","broker","super_admin"];
async function capture(page:Page,info:TestInfo,name:string,fullPage=true) {
  const path=info.outputPath(name+".png");
  if(fullPage) {
    await page.locator('img[loading="lazy"]').evaluateAll(images=>images.forEach(image=>(image as HTMLImageElement).loading="eager"));
    await page.waitForFunction(()=>Array.from(document.images).every(image=>image.complete),undefined,{timeout:20000});
  }
  await page.screenshot({path,fullPage});
  await info.attach(name,{path,contentType:"image/png"});
}
async function request(page:Page,path:string,body?:unknown) {
  const csrf = decodeURIComponent((await page.context().cookies()).find(cookie=>cookie.name==="XSRF-TOKEN")?.value??"");
  return page.request.fetch("/api/v1"+path,{timeout:20000,method:body?"POST":"GET",data:body,headers:{Accept:"application/json",...(body?{"X-XSRF-TOKEN":csrf,"Idempotency-Key":randomUUID()}: {})}});
}
test.beforeEach(async({page})=>{
  await page.route("**/*",route=>["localhost","127.0.0.1"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
});
test("English home, bootstrap navigation, signup and approved legal availability",async({page},info)=>{
  const response = await page.goto("/en",{waitUntil:"domcontentloaded"}); expect(response?.status()).toBe(200);
  await expect(page.locator("h1")).toContainText("Buy and sell privately");
  const bootstrap = await (await request(page,"/bootstrap?locale=en")).json();
  const mobile=info.project.name==="mobile-390";
  if(mobile) await page.getByRole("button",{name:"Open menu",exact:true}).click();
  const navigation=page.locator(mobile?"#mobile-navigation":".desktop-nav");
  for (const item of bootstrap.data.navigation.filter((item:{placement:string})=>item.placement==="header")) {
    await expect(navigation.getByRole("link",{name:item.label,exact:true})).toHaveAttribute("href",item.href);
  }
  if(mobile) await page.getByRole("button",{name:"Close menu",exact:true}).click();
  for(const path of ["/en/yachts","/en/verkopen/start"]) expect((await page.request.get(path)).status()).toBe(200);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await capture(page,info,"english-home");
  for (const path of ["/en/auth/register?role=seller","/nl/auth/register"]) {
    expect((await page.goto(path,{waitUntil:"domcontentloaded"}))?.status()).toBe(200);
    await expect(page.locator('form input[name="name"]')).toBeVisible();
    await expect(page.locator(".site-header")).toHaveCount(0);
    if(path.startsWith("/en")) await expect(page.locator("#identity-role")).toHaveValue("seller");
  }
  for (const locale of ["en","nl"]) for (const policy of ["privacy-policy","cookie-policy","terms-of-service"]) {
    expect((await page.goto(`/${locale}/legal/${policy}`,{waitUntil:"domcontentloaded"}))?.status()).toBe(200);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.getByRole("status")).toContainText(locale==="en"?"approved policy":"goedgekeurde beleid");
  }
});
test("contact form and assistant submit real session-bound messages",async({page},info)=>{
  expect((await page.goto("/en/contact",{waitUntil:"domcontentloaded"}))?.status()).toBe(200);
  await expect(page.getByRole("button",{name:"Send request",exact:true})).toBeEnabled();
  await page.getByLabel("Name",{exact:true}).fill("Local foundation visitor");
  await page.getByLabel("Email address",{exact:true}).fill("visitor@foundation.example.test");
  await page.getByLabel("Your question",{exact:true}).fill("Please tell me about professional boat guidance.");
  await page.getByRole("button",{name:"Send request",exact:true}).click();
  await expect(page.getByRole("status")).toContainText("received for review");
  await page.getByRole("button",{name:"Open assistant"}).click();
  await page.getByLabel("Your message",{exact:true}).fill("Can the team help me buy a boat?");
  await page.getByRole("button",{name:"Send",exact:true}).click();
  await expect(page.getByRole("log")).toContainText("Can the team help me buy a boat?");
  await page.getByLabel("Your message",{exact:true}).fill("I would like more information.");
  await page.getByRole("button",{name:"Send",exact:true}).click();
  await expect(page.getByRole("log")).toContainText("I would like more information.");
  await capture(page,info,"public-assistant");
  await page.getByRole("button",{name:"Close",exact:true}).click();
  await expect(page.getByRole("button",{name:"Open assistant"})).toBeFocused();
});
test("registration submits to Laravel without granting an unverified session",async({page},info)=>{
  await page.goto("/en/auth/register?role=seller",{waitUntil:"domcontentloaded"});
  const submit=page.locator("form").getByRole("button",{name:"Create account",exact:true});
  await expect(submit).toBeEnabled();
  await expect(page.locator("#identity-role")).toHaveValue("seller");
  await page.locator("#identity-name").fill("Foundation registration");
  await page.locator("#identity-email").fill(`registration-${randomUUID()}@foundation.example.test`);
  await page.locator("#identity-password").fill("Foundation-test-password-2026!");
  const response=page.waitForResponse(result=>new URL(result.url()).pathname==="/api/v1/auth/register"&&result.request().method()==="POST");
  await submit.click();expect((await response).status()).toBe(202);
  await expect(page.getByLabel("Six-digit email code",{exact:true})).toBeVisible();
  expect((await request(page,"/me")).status()).toBe(401);
  await capture(page,info,"signup-verification");
});
test("two local deployments reject cross-brand sessions and credentials",async({page},info)=>{
  const otherBrand=brand==="nauticsecure"?"schepenkring":"nauticsecure";
  const other=JSON.parse(readFileSync(resolve(".navigation-real-test-results",otherBrand,"runtime.json"),"utf8"));
  expect(other.env.DB_CONNECTION).toBe("sqlite");expect(other.env.DB_DATABASE.startsWith(other.root)).toBe(true);
  for (const key of ["APP_KEY","MONITORING_TOKEN","DB_DATABASE","SESSION_COOKIE","CACHE_PREFIX","DB_QUEUE","PRIVATE_STORAGE_PATH","DEPLOYMENT_ID"]) expect(runtime.env[key],key).not.toBe(other.env[key]);
  const monitoringToken=other.env.MONITORING_TOKEN;
  expect(typeof monitoringToken).toBe("string");
  const server=spawn("php",["-S",`127.0.0.1:${other.backendPort}`,"-t","public","tests/Fixtures/cms-browser-runtime.php"],{cwd:other.backend,env:{...process.env,...other.env,MONITORING_TOKEN:monitoringToken},stdio:"ignore"});
  try {
    const origin=`http://127.0.0.1:${other.backendPort}`;
    await expect.poll(async()=>{try{return (await page.request.get(origin+"/health/live")).status();}catch{return 0;}},{timeout:20000}).toBe(200);
    expect((await page.request.get(origin+"/health/ready")).status()).toBe(401);
    expect((await page.request.get(origin+"/health/ready",{headers:{Authorization:`Bearer ${runtime.env.MONITORING_TOKEN}`}})).status()).toBe(401);
    expect((await page.request.get(origin+"/health/ready",{headers:{Authorization:`Bearer ${monitoringToken}`}})).status()).toBe(200);
    const account=JSON.parse(readFileSync(resolve(runtime.root,"foundation-accounts.json"),"utf8")).buyer;
    expect((await request(page,"/auth/csrf")).status()).toBe(204);
    expect((await request(page,"/auth/login",{email:account.email,password:account.password})).status()).toBe(204);
    expect((await request(page,"/me")).status()).toBe(200);
    const crossSession=await page.request.get(origin+"/api/v1/me",{headers:{Accept:"application/json"}});
    expect(crossSession.status()).toBe(401);
    const csrfResponse=await page.request.get(origin+"/api/v1/auth/csrf");expect(csrfResponse.status()).toBe(204);
    const csrf=decodeURIComponent((await page.context().cookies()).find(cookie=>cookie.name==="XSRF-TOKEN")?.value??"");
    const crossLogin=await page.request.post(origin+"/api/v1/auth/login",{data:{email:account.email,password:account.password},headers:{Accept:"application/json","X-XSRF-TOKEN":csrf}});
    expect(crossLogin.status()).toBe(422);
    await info.attach("local-isolation",{body:JSON.stringify({brands:[brand,otherBrand],cross_session_status:crossSession.status(),cross_credentials_status:crossLogin.status(),distinct_resources:["database","session_cookie","cache_prefix","queue","private_storage","application_key","deployment"]}),contentType:"application/json"});
  } finally {server.kill();}
});
for (const role of roles) test(`${role}: real login, dashboard, portal menu, chat, notifications and logout`,async({page},info)=>{
  const errors:string[]=[]; page.on("pageerror",error=>errors.push(error.message));
  const accountsPath=resolve(runtime.root,"foundation-accounts.json");
  const accounts=JSON.parse(readFileSync(accountsPath,"utf8")); const account=accounts[role];
  await page.goto("/en/auth",{waitUntil:"domcontentloaded"});
  await expect(page.locator("form").getByRole("button",{name:"Sign in",exact:true})).toBeEnabled();
  if(role==="buyer") await capture(page,info,"login");
  await page.locator("#login-email").fill(account.email);
  await page.locator("#login-password").fill(account.password);
  const login=page.waitForResponse(response=>new URL(response.url()).pathname==="/api/v1/auth/login"&&response.request().method()==="POST");
  await page.locator("form").getByRole("button",{name:"Sign in",exact:true}).click();
  expect((await login).status()).toBe(204);
  await expect(page).toHaveURL(/\/en\/dashboard(?:\?|$)/);
  await expect(page.locator(".admin-shell")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const code=account.recovery.shift();writeFileSync(accountsPath,JSON.stringify(accounts));
  expect((await request(page,"/auth/mfa/verify",{code})).status()).toBe(200);
  await page.goto("/en/dashboard",{waitUntil:"domcontentloaded"});
  await expect(page.locator(".admin-shell")).toBeVisible();
  let me:Account=(await (await request(page,"/me")).json()).data;
  const assignment=me.roles.find(item=>item.key===role)!; expect(assignment).toBeTruthy();
  if (assignment.scope_type==="location") {
    const selected=page.waitForResponse(response=>{
      const url=new URL(response.url());
      return url.pathname==="/api/v1/me" && url.searchParams.get("location_id")===assignment.scope_id;
    });
    await page.getByLabel("Active role").selectOption([assignment.key,assignment.scope_type,assignment.scope_id].join(":"));
    const response=await selected;expect(response.status()).toBe(200);
    me=(await response.json()).data;
    expect(me.active_context.scope_id).toBe(assignment.scope_id);
    await expect(page).toHaveURL(new RegExp("location_id="+assignment.scope_id));
    await page.reload({waitUntil:"domcontentloaded"});
    await expect(page.getByLabel("Active role")).toHaveValue([assignment.key,assignment.scope_type,assignment.scope_id].join(":"));
  }
  const portal=me.portals!.find(item=>item.key===(role.startsWith("location_")?"harbour":role))!;
  expect(portal).toBeTruthy();
  const menu=page.getByRole("navigation",{name:"Main navigation"});
  await expect(menu.getByRole("link",{name:"Overview",exact:true})).toBeVisible();
  if (!portal.menu.some(item=>item.key==="inbox")) await expect(menu.getByRole("link",{name:"Messages",exact:true})).toHaveCount(0);
  await expect(page.locator(".dashboard-connection")).toHaveAttribute("data-loading","false",{timeout:60000});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await capture(page,info,`${role}-dashboard`);
  await page.getByRole("button",{name:"Notifications",exact:true}).click();
  await expect(page.locator("#admin-header-notifications")).toBeVisible();
  await expect(page.locator(".dashboard-connection")).toHaveAttribute("data-loading","false",{timeout:60000});
  await expect(page.locator("#admin-header-notifications [role=alert]")).toHaveCount(0);
  await capture(page,info,`${role}-notifications`,false);
  await page.getByRole("button",{name:"Notifications",exact:true}).click();
  await expect(page.locator("#admin-header-notifications")).not.toBeVisible();
  const conversations=await request(page,"/conversations?limit=5");
  expect([200,403]).toContain(conversations.status());
  await info.attach(`${role}-chat-access`,{body:JSON.stringify({status:conversations.status(),body:await conversations.json(),portal}),contentType:"application/json"});
  if (portal.menu.some(item=>item.key==="inbox")) {
    await menu.getByRole("link",{name:"Messages",exact:true}).click();
    await expect(page.locator(".admin-shell")).toBeVisible();
    await expect(page.locator(".dashboard-connection")).toHaveAttribute("data-loading","false",{timeout:60000});
    await expect(page.getByText("You do not have access to this section in the current context.",{exact:true})).toHaveCount(0);
    await expect(page.locator(".admin-chat-inbox")).toBeVisible();
    await capture(page,info,`${role}-chat`);
  }
  const docs=await page.request.get("/super-admin/api-docs",{headers:{Accept:"application/json"}});
  const denial=docs.headers()["content-type"]?.includes("json")?(await docs.json()).error?.code:undefined;
  await info.attach(`${role}-private-docs`,{body:JSON.stringify({status:docs.status(),code:denial}),contentType:"application/json"});
  expect(docs.status(),denial).toBe(role==="super_admin"?200:403);
  if(role==="super_admin") expect((await page.request.get("/super-admin/api-docs",{headers:{Accept:"text/html"}})).status()).toBe(200);
  await page.getByRole("button",{name:"Account",exact:true}).click();
  await page.getByRole("button",{name:"Sign out",exact:true}).click();
  await expect(page).toHaveURL(/\/en\/auth$/);
  expect((await request(page,"/me")).status()).toBe(401);
  expect(errors).toEqual([]);
});
