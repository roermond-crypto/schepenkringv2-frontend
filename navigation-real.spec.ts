import {test,expect,type Page,type BrowserContext} from "@playwright/test";
import {readFileSync,writeFileSync,mkdirSync,existsSync} from "node:fs";
import {resolve} from "node:path";
import {randomUUID} from "node:crypto";
import {recordLocalProof} from "./scripts/navigation-proof-recorder.mjs";

const brand=process.env.NAVIGATION_REAL_BRAND??"nauticsecure";
const runtime=JSON.parse(readFileSync(resolve(".navigation-real-test-results",brand,"runtime.json"),"utf8"));
const base=`http://127.0.0.1:${runtime.port}`;
const accountsFile=resolve(runtime.root,"accounts.json");
const location=JSON.parse(readFileSync(resolve(runtime.root,"fixtures.json"),"utf8")).location as string;
const sessions=new Map<string,Awaited<ReturnType<BrowserContext["cookies"]>>>();
let calls:{method:string;path:string;status:number;request_id?:string}[]=[];
let errors:string[]=[];
async function request(page:Page,path:string,method="GET",body?:unknown,version?:number) {
  const token=decodeURIComponent((await page.context().cookies()).find(c=>c.name==="XSRF-TOKEN")?.value??"");
  return page.request.fetch(base+"/api/v1"+path,{method,data:body,headers:{Accept:"application/json",Origin:base,Referer:base+"/",...(method!=="GET"?{"X-XSRF-TOKEN":token,"Idempotency-Key":randomUUID()}:{}),...(version!==undefined?{"If-Match":'"'+version+'"'}:{})}});
}
async function data(page:Page,path:string,method="GET",body?:unknown,status=200,version?:number) {
  const response=await request(page,path,method,body,version);expect(response.status(),await response.text()).toBe(status);return (await response.json()).data;
}
async function login(page:Page,project:string,verify=true) {
  const accounts=JSON.parse(readFileSync(accountsFile,"utf8")),account=accounts[project];
  expect((await request(page,"/auth/csrf")).status()).toBe(204);
  expect((await request(page,"/auth/login","POST",{email:account.email,password:account.password})).status()).toBe(204);
  if(verify){const code=account.recovery.shift();expect(code).toBeTruthy();writeFileSync(accountsFile,JSON.stringify(accounts));await data(page,"/auth/mfa/verify","POST",{code});sessions.set(project,await page.context().cookies());}
}
async function createYacht(page:Page,make="QA-"+randomUUID().slice(0,8)){return data(page,"/yachts","POST",{make,model:"Real Laravel",vessel_type:"motor_yacht"},201);}
const go=(page:Page,path="")=>page.goto("/nl/dashboard"+path);
test.beforeEach(async({page},info)=>{
  calls=[];errors=[];
  await page.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort("blockedbyclient"));
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{const url=new URL(response.url());if(url.pathname.startsWith("/api/v1/")&&!url.pathname.startsWith("/api/v1/auth/"))calls.push({method:response.request().method(),path:url.pathname+url.search,status:response.status(),request_id:response.headers()["x-request-id"]});});
  if(info.title.includes("MFA boundary"))return;
  const cookies=sessions.get(info.project.name);if(cookies)await page.context().addCookies(cookies);else await login(page,info.project.name);
});
test.afterEach(async({},info)=>{
  const dir=resolve(`test-results/navigation-real-${brand}/http`);mkdirSync(dir,{recursive:true});
  const filename=info.project.name+"-"+info.title.replaceAll(/[^a-z0-9]+/gi,"-")+".json";
  writeFileSync(resolve(dir,filename),JSON.stringify({brand,calls,uncaught_errors:errors},null,2));
  await info.attach("real-laravel-http",{body:Buffer.from(JSON.stringify(calls,null,2)),contentType:"application/json"});
  expect(errors).toEqual([]);
});

test("real login and MFA boundary",async({page},info)=>{
  await login(page,info.project.name,false);
  const denied=await request(page,"/yachts");expect(denied.status()).toBe(403);expect((await denied.json()).error.code).toBe("MFA_REQUIRED");
  const accounts=JSON.parse(readFileSync(accountsFile,"utf8")),code=accounts[info.project.name].recovery.shift();writeFileSync(accountsFile,JSON.stringify(accounts));
  await data(page,"/auth/mfa/verify","POST",{code});
  expect((await data(page,"/me")).capabilities).toContain("yachts.create");
  sessions.set(info.project.name,await page.context().cookies());
});
test("five modules show real Laravel overview",async({page},info)=>{
  await go(page);await expect(page.getByRole("navigation",{name:"Hoofdnavigatie"}).getByRole("link")).toHaveCount(5);
  await expect(page.locator(".ns-hero")).toContainText("Disposable");await expect(page.locator(".dashboard-connection")).toHaveAttribute("data-loading","false");
  await expect(page.locator(".ns-hero .ns-kicker")).toContainText(new RegExp(brand,"i"));
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  await page.screenshot({path:info.outputPath("real-overview.png"),fullPage:true});
});
test("real yacht create edit save and refresh proof",async({page},info)=>{
  if(process.env.NAVIGATION_RECORD_PROOF)test.setTimeout(180000);
  const finish=process.env.NAVIGATION_RECORD_PROOF?await recordLocalProof(page,info.outputPath("local-create-edit-proof.webm")):undefined;
  try {
  const make="Browser-"+randomUUID().slice(0,8);await go(page,"/yachts/new");await page.getByLabel("Merk",{exact:true}).fill(make);await page.getByLabel("Model",{exact:true}).fill("API persistence");
  const created=page.waitForResponse(r=>r.request().method()==="POST"&&new URL(r.url()).pathname==="/api/v1/yachts");await page.getByRole("button",{name:"Dossier opslaan"}).click();
  const response=await created;expect(response.status()).toBe(201);const yacht=(await response.json()).data;
  await expect(page).toHaveURL(new RegExp("/yachts/"+yacht.id+"/edit"));await page.getByLabel("Jachtnaam").fill("Saved in "+brand+" SQLite");
  const saved=page.waitForResponse(r=>r.request().method()==="PATCH"&&new URL(r.url()).pathname===`/api/v1/yachts/${yacht.id}`);await page.getByRole("button",{name:"Dossier opslaan"}).click();expect((await saved).status()).toBe(200);
  await expect(page.getByText("Opgeslagen.",{exact:true})).toBeVisible();await page.reload();await expect(page.getByLabel("Jachtnaam")).toHaveValue("Saved in "+brand+" SQLite");
  expect((await data(page,"/yachts/"+yacht.id)).name).toBe("Saved in "+brand+" SQLite");
  writeFileSync(resolve(runtime.root,"boundary-"+info.project.name+".json"),JSON.stringify({id:yacht.id,brand}));
  await page.screenshot({path:info.outputPath("real-saved-yacht.png"),fullPage:true});
  } finally {if(finish){const path=await finish();await info.attach("local-real-api-proof",{path,contentType:"video/webm"});}}
});
test("yacht search reaches real database",async({page})=>{const yacht=await createYacht(page);await go(page,"/yachts");await page.getByLabel("Zoek dossier").fill(yacht.make);await page.getByRole("button",{name:"Zoeken",exact:true}).click();await expect(page.getByRole("heading",{name:yacht.make+" Real Laravel",exact:true})).toBeVisible();});
test("yacht pagination uses real cursors",async({page})=>{await createYacht(page);await createYacht(page);const response=await request(page,"/yachts?limit=1");expect(response.status()).toBe(200);const first=await response.json();expect(first.data).toHaveLength(1);expect(first.meta.next_cursor).toBeTruthy();const second=await data(page,"/yachts?limit=1&cursor="+encodeURIComponent(first.meta.next_cursor));expect(second[0].id).not.toBe(first.data[0].id);});
test("real validation rejects invalid yacht data",async({page})=>{const response=await request(page,"/yachts","POST",{model:"Invalid",vessel_type:"motor_yacht"});expect(response.status()).toBe(422);expect((await response.json()).error.details.make).toBeTruthy();await go(page,"/yachts/new");await page.getByLabel("Model",{exact:true}).fill("Missing make");await page.getByRole("button",{name:"Dossier opslaan"}).click();await expect(page).toHaveURL(/\/yachts\/new$/);});
test("real version conflict prevents lost writes",async({page})=>{const yacht=await createYacht(page);await data(page,"/yachts/"+yacht.id,"PATCH",{name:"Current database value"},200,yacht.version);const stale=await request(page,"/yachts/"+yacht.id,"PATCH",{name:"Stale overwrite"},yacht.version);expect(stale.status()).toBe(409);expect((await data(page,"/yachts/"+yacht.id)).name).toBe("Current database value");});
test("real yacht status filter excludes draft records",async({page})=>{await createYacht(page);await go(page,"/yachts");await page.getByRole("combobox",{name:"Status",exact:true}).selectOption("active");await expect(page.getByText("Geen jachten gevonden.")).toBeVisible();expect(await data(page,"/yachts?status=active")).toEqual([]);});
test("real task create edit and refresh",async({page})=>{await go(page,"/planning/tasks/new?location="+location);await page.getByRole("combobox",{name:"Locatie",exact:true}).selectOption(location);await page.getByLabel("Type",{exact:true}).fill("inspection");await page.getByLabel("Notitie").fill("Real database task");await page.getByRole("button",{name:"Opslaan",exact:true}).click();await expect(page.getByText("Real database task",{exact:true})).toBeVisible();await page.getByRole("link",{name:"Bewerken",exact:true}).click();await page.getByLabel("Notitie").fill("Persisted task edit");await page.getByRole("button",{name:"Opslaan",exact:true}).click();await page.reload();await expect(page.getByText("Persisted task edit",{exact:true})).toBeVisible();expect((await data(page,"/operational-tasks?location_id="+location)).some((task:any)=>task.note==="Persisted task edit")).toBe(true);});
test("planning calendar reads real events",async({page})=>{await go(page,"/planning");await expect(page.locator(".schedule")).toBeVisible();await expect(page.locator(".dashboard-connection")).toHaveAttribute("data-loading","false");await page.getByRole("link",{name:"Taken",exact:true}).click();await expect(page).toHaveURL(/\/planning\/tasks$/);});
test("sales uses existing cases without popup",async({page})=>{await go(page,"/sales/bids");await expect(page.getByRole("heading",{name:"Kies een verkoopdossier"})).toBeVisible();await expect(page.getByText("Geen dossiers gevonden.")).toBeVisible();expect(await data(page,"/cases")).toEqual([]);await expect(page.locator("dialog[open]")).toHaveCount(0);});
test("messages uses real unified inbox",async({page})=>{await go(page,"/messages");await expect(page.getByRole("region",{name:"Inbox",exact:true})).toBeVisible();await expect(page.getByText("No conversations match this filter.")).toBeVisible();expect(await data(page,"/conversations")).toEqual([]);});
test("administration uses real account capabilities",async({page})=>{await go(page,"/admin");await expect(page.locator(".ns-group")).toHaveCount(5);const me=await data(page,"/me");expect(me.capabilities).toContain("roles.view");await page.getByLabel("Zoek een beheeronderdeel").fill("Media");await expect(page.getByRole("link",{name:/Media Studio/})).toBeVisible();});
test("existing local bookmarks retain routes and queries",async({page})=>{for(const [old,next] of [["admin/yachts","yachts"],["admin/biddings","sales/bids"],["admin/tasks","planning/tasks"],["admin/schedule","planning"],["chat","messages"]]){await go(page,"/"+old+"?source=bookmark");await expect(page).toHaveURL(new RegExp("/"+next+"\\?source=bookmark$"));}});
test("anonymous requests cannot access local records",async({browser})=>{const context=await browser.newContext();const page=await context.newPage();expect((await page.request.get(base+"/api/v1/yachts",{headers:{Accept:"application/json"}})).status()).toBe(401);await go(page,"/yachts");await expect(page).toHaveURL(/\/nl\/auth$/);await context.close();});
test("separate brand databases do not share yachts",async({page},info)=>{if(brand==="schepenkring"){const other=JSON.parse(readFileSync(resolve(".navigation-real-test-results/nauticsecure/runtime.json"),"utf8"));const boundary=JSON.parse(readFileSync(resolve(other.root,"boundary-"+info.project.name+".json"),"utf8"));expect((await request(page,"/yachts/"+boundary.id)).status()).toBe(404);}else{const yacht=await createYacht(page);expect((await data(page,"/yachts/"+yacht.id)).id).toBe(yacht.id);}});
test("logout invalidates the real Laravel session",async({page})=>{await go(page);await page.getByRole("button",{name:"Account",exact:true}).click();await page.getByRole("button",{name:"Uitloggen",exact:true}).click();await expect(page).toHaveURL(/\/nl\/auth$/);expect((await request(page,"/me")).status()).toBe(401);sessions.clear();});
