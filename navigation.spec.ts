import {test,expect,type Page} from "@playwright/test";
import {captureReferenceComparison} from "./scripts/reference-comparison";

for(const width of [320,768,1440])test(`responsive search and filter layouts at ${width}px`,async({page},info)=>{
  test.setTimeout(180000);
  await page.setViewportSize({width,height:1000});
  const routes=["/yachts","/planning/tasks","/sales/bids","/admin","/admin/forms","/admin/workflows","/admin/email-templates","/admin/roles-permissions","/admin/contracts","/admin/finance","/admin/content","/admin/media","/admin/analytics","/messages"];
  for(const route of routes){
    await test.step(route,async()=>{
      await go(page,route);
      const panel=page.locator('.filter-panel').first();
      await expect(panel).toBeVisible();
      await expect(panel.getByRole('button',{name:'Filters verbergen',exact:true})).toHaveAttribute('aria-expanded','true');
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
      expect(overflow,route+' must not overflow the viewport').toBe(false);
      const outside=await page.locator('.filter-panel-body input:visible,.filter-panel-body select:visible,.filter-panel-toggle:visible').evaluateAll(elements=>elements.filter(element=>{const box=element.getBoundingClientRect();return box.left < -1||box.right>window.innerWidth+1;}).map(element=>element.getAttribute('aria-label')??element.tagName));
      expect(outside,route+' filter controls must fit').toEqual([]);
      if(route==='/planning/tasks')await page.screenshot({path:info.outputPath(`responsive-filters-${width}.png`),fullPage:true});
    });
  }
});

test('responsive filter toggle preserves search values and applied selections',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await go(page,'/planning/tasks');
  const panel=page.locator('.filter-panel').first();
  await panel.getByRole('searchbox',{name:'Zoek taken'}).fill('Inspect');
  await panel.getByRole('combobox',{name:'Status',exact:true}).selectOption('in_progress');
  await panel.getByRole('button',{name:'Filters verbergen',exact:true}).click();
  const toggle=panel.getByRole('button',{name:'Filters tonen',exact:true});
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(panel.getByRole('searchbox')).toBeHidden();
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(panel.getByRole('searchbox')).toHaveValue('Inspect');
  await expect(panel.getByRole('combobox',{name:'Status',exact:true})).toHaveValue('in_progress');
});

async function expectSectionURL(page:Page,route:string){
  const expected=new URL('/nl/dashboard'+route,'http://local');
  await expect(page).toHaveURL(actual=>actual.pathname===expected.pathname&&[...expected.searchParams].every(([key,value])=>actual.searchParams.get(key)===value)&&actual.searchParams.get('section')===expected.searchParams.get('section'));
}

const uid=(n:number)=>"01KAZ"+String(n).padStart(21,"0");
const yachtId=uid(1),caseId=uid(2),offerId=uid(3),taskId=uid(4),location=uid(5),appointmentId=uid(6),conversationId=uid(7);
const caps=["yachts.view","yachts.create","yachts.update","cases.view","offers.view","offers.submit","offers.accept","appointments.view","appointments.schedule","appointments.approve","locations.view","operational_tasks.view","operational_tasks.manage","conversations.read","messages.send","users.view","roles.view","kyc.review","forms.manage","contracts.view","workflows.view","workflow_instances.approve","email_templates.manage","pages.view","media.view","analytics.view","invoices.view","integrations.manage","office.view","audit.view"];
let permissions:string[],deny:boolean,invalid:boolean;
let yacht:any,task:any,offer:any;
const deal={id:caseId,listing_id:uid(8),stage:"negotiating",status:"open",priority:"normal",version:1,buyer_id:1,seller_id:2,broker_id:3,last_activity_at:"2026-11-20T10:00:00Z"};
test.beforeEach(async({page})=>{
  permissions=[...caps];deny=false;invalid=false;
  yacht={id:yachtId,reference:"TEST-001",name:"Test yacht",make:"Bavaria",model:"37",vessel_type:"sailing_yacht",status:"draft",version:1,build_year:2008,loa_cm:1130,beam_cm:360,location_id:location,organization_id:null};
  task={id:taskId,type:"inspection",status:"todo",priority:"normal",assignee_id:1,note:"Inspect vessel",version:1,location_id:location,due_at_utc:null};
  offer={id:offerId,status:"countered",amount_minor:1000000,currency:"EUR",version:1,terms:{},expires_at:null};
  await page.route("**/api/v1/**",async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname.slice(7),method=req.method(),body=method!=="GET"?req.postDataJSON():null;
    if(deny&&path.startsWith("/yachts")){await route.fulfill({status:403,json:{error:{code:"FORBIDDEN",message:"Access denied"}}});return;}
    if(invalid&&method!=="GET"&&path!=="/auth/csrf"){await route.fulfill({status:422,json:{error:{code:"FIELD_VALIDATION_FAILED",message:"Invalid data",details:{make:["Make is required"]}}}});return;}
    let data:any=[];let meta:any={};
    if(path==="/me")data={id:"1",display_name:"Test Admin",email:"admin@example.test",email_verified:true,status:"active",roles:[{key:"super_admin",scope_type:"platform",scope_id:null}],capabilities:permissions,readiness:{},permission_version:1,active_context:{scope_type:"platform",scope_id:null},navigation:[]};
    else if(path==="/bootstrap")data={brand:{}};
    else if(path==="/auth/csrf"){await route.fulfill({json:{data:null},headers:{"Set-Cookie":"XSRF-TOKEN=test-token; Path=/; SameSite=Lax"}});return;}
    else if(path==="/auth/login"||path==="/auth/recover"||path==="/auth/logout")data=null;
    else if(path==="/auth/mfa")data={state:"authentication_complete",required:false,enrolled:true,session_verified:true,fresh_verified:true,methods:["totp","recovery_code"],return_to:"/nl/dashboard",session_mfa_enabled:true,passkeys_available:false};
    else if(path==="/analytics/consent")data={consent_token:null,version:1};
    else if(path==="/locations")data=[{id:location,name:"Test marina",organization_id:uid(9)}];
    else if(path==="/yachts"&&method==="GET"){data=url.searchParams.get("q")==="missing"?[]:[yacht];meta={next_cursor:url.searchParams.has("cursor")?null:"page2",prev_cursor:url.searchParams.has("cursor")?"page1":null};}
    else if(path==="/yachts"&&method==="POST"){yacht={...yacht,...body};data=yacht;}
    else if(path===`/yachts/${yachtId}`){if(method==="PATCH")yacht={...yacht,...body,version:yacht.version+1};data=yacht;}
    else if(path.endsWith("/completeness"))data={score_percent:75,missing:[]};
    else if(path.endsWith("/dossier-form"))data={schema_version_id:null,yacht_version:1,schema:null,values:[],legacy_values:[]};
    else if(path==="/operational-tasks"&&method==="GET")data=url.searchParams.get("status")==="done"?[]:[task];
    else if(path==="/operational-tasks"||path===`/operational-tasks/${taskId}`){task={...task,...body,version:task.version+1};data=task;}
    else if(path==="/dashboard/cases")data={open_cases:1,open_offers:1};
    else if(path==="/cases"){data=[deal];meta={next_cursor:url.searchParams.has("cursor")?null:"page2",prev_cursor:null};}
    else if(path===`/cases/${caseId}`)data=deal;
    else if(path===`/cases/${caseId}/offers`){if(method==="POST"){offer={...offer,...body};data=offer;}else data=[offer];}
    else if(path==="/offers"&&method==="GET"){data=[{...offer,case_id:caseId}];meta={next_cursor:null,prev_cursor:null};}
    else if(path===`/offers/${offerId}`&&method==="GET")data={...offer,case_id:caseId};
    else if(path===`/offers/${offerId}/respond`){offer={...offer,status:body.action==="accept"?"accepted":"countered",amount_minor:body.amount_minor??offer.amount_minor,version:offer.version+1};data=offer;}
    else if(path==="/calendar/events")data={events:[],busy:[]};
    else if(path===`/appointments/${appointmentId}`)data={id:appointmentId,appointment_type:"viewing",status:"confirmed",starts_at_utc:"2027-01-20T10:00:00Z",ends_at_utc:"2027-01-20T11:00:00Z",timezone:"Europe/Amsterdam",version:1,participants:[],resources:[],needs_assignment:false};
    else if(path==="/conversations")data=[{id:conversationId,subject:"Yacht enquiry",channel:"site_chat",status:"open",unread:1}];
    else if(path===`/conversations/${conversationId}`)data={id:conversationId,subject:"Yacht enquiry",channel:"site_chat",status:"open",unread:1,messages:[]};
    await route.fulfill({json:{data,meta}});
  });
});
const go=(page:Page,path="")=>page.goto("/nl/dashboard"+path,{waitUntil:"domcontentloaded"});
/** Radix-based Select: open the trigger, then pick the option from the listbox. */
async function chooseOption(page:Page,name:string|RegExp,option:string){await page.getByRole("combobox",{name}).click();await page.getByRole("option",{name:option,exact:true}).click();}

test("requirements: eight sections and versioned core autosave preserve unrelated fields", async ({page}, info) => {
  const changes: {body: Record<string, unknown>; version: string | undefined}[] = [];
  page.on("request", request => {if (request.method() === "PATCH" && new URL(request.url()).pathname.endsWith("/yachts/" + yachtId)) changes.push({body: request.postDataJSON(), version: request.headers()["if-match"]});});
  await go(page, "/yachts/" + yachtId + "/edit");
  const sections = page.getByRole("navigation", {name: "Dossieronderdelen"});
  await expect(sections.getByRole("button")).toHaveCount(8);
  await expect(sections).toHaveCSS("flex-wrap", "wrap");
  await page.getByLabel("Jachtnaam", {exact: true}).fill("First autosave");
  await expect.poll(() => changes.length).toBe(1);
  expect(changes[0].version).toBe('"1"');
  expect(changes[0].body).not.toHaveProperty("build_year");
  await expect(page.getByLabel("Jachtnaam", {exact: true})).toBeEnabled();
  await page.getByLabel("Jachtnaam", {exact: true}).fill("Second autosave");
  await expect.poll(() => changes.length).toBe(2);
  expect(changes[1].version).toBe('"2"');
  await expect.poll(() => yacht.name).toBe("Second autosave");
  await sections.getByRole("button", {name: "Aanvullende jachtgegevens", exact: true}).click();
  await page.getByLabel("Bouwjaar", {exact: true}).fill("2010");
  await expect.poll(() => changes.length).toBe(3);
  expect(changes[2].body).not.toHaveProperty("make");
  expect(changes[2].version).toBe('"3"');
  await page.reload();
  await expect(page.getByLabel("Jachtnaam", {exact: true})).toHaveValue("Second autosave");
  expect(yacht.build_year).toBe(2010);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  await page.screenshot({path: info.outputPath("eight-section-editor.png"), fullPage: true});
});

test("requirements: autosave conflict keeps edits and stops automatic retries", async ({page}) => {
  let attempts = 0;
  await page.route("**/api/v1/yachts/" + yachtId, async route => {
    if (route.request().method() !== "PATCH") return route.fallback();
    attempts++; await route.fulfill({status: 409, json: {error: {code: "VERSION_CONFLICT", message: "A colleague changed this yacht."}}});
  });
  await go(page, "/yachts/" + yachtId + "/edit");
  await page.getByLabel("Jachtnaam", {exact: true}).fill("Keep my correction");
  await expect(page.locator(".ns-yacht-form").getByRole("alert")).toContainText("A colleague changed");
  await expect(page.getByLabel("Jachtnaam", {exact: true})).toHaveValue("Keep my correction");
  await page.waitForTimeout(1600);
  expect(attempts).toBe(1);
});

test("requirements: yacht media supports drag order and yacht-scoped video entry", async ({page}) => {
  const photos = [1, 2, 3].map(n => ({id: uid(30+n), media_asset_id: uid(40+n), usage: "gallery", visibility: "public", alt_i18n: {nl: "Foto " + n}, asset_status: "ready", variants: []}));
  let order: string[] = [];
  await page.route(`**/api/v1/yachts/${yachtId}/media`, route => route.fulfill({json: {data: photos}}));
  await page.route(`**/api/v1/yachts/${yachtId}/media/order`, route => {
    order = route.request().postDataJSON().media_ids;
    return route.fulfill({json: {data: {}}});
  });
  await page.route("**/api/v1/listings?**", route => {
    const query = new URL(route.request().url()).searchParams;
    expect(query.get("yacht_id")).toBe(yachtId); expect(query.get("status")).toBe("published");
    return route.fulfill({json: {data: [{id: uid(60), title: "This yacht only"}]}});
  });
  await go(page, "/yachts/" + yachtId + "/media");
  const transfer = await page.evaluateHandle(() => new DataTransfer());
  await page.getByRole("button", {name: "Sleep foto: Foto 1", exact: true}).dispatchEvent("dragstart", {dataTransfer: transfer});
  await page.getByRole("button", {name: "Sleep foto: Foto 3", exact: true}).locator("..").locator("..").dispatchEvent("drop", {dataTransfer: transfer});
  await expect.poll(() => order).toEqual([photos[1].id, photos[2].id, photos[0].id]);
  await page.getByRole("navigation", {name: "Mediaonderdelen"}).getByRole("button", {name: "Video’s", exact: true}).click();
  await expect(page.getByRole("link", {name: "AI-verkoopvideo genereren"})).toHaveAttribute("href", "/nl/dashboard/video-studio?listing=" + uid(60));
});

test("requirements: batch uploads keep processing receipts and retry attachment without reupload", async ({page}) => {
  permissions.push("media.upload");
  let uploads = 0, ready = false, linked = false;
  await page.route("**/api/v1/media/upload-intents", route => {uploads++; return route.fulfill({json: {data: {id: uid(70), status: "ready"}}});});
  await page.route("**/api/v1/media/" + uid(70), route => route.fulfill({json: {data: {id: uid(70), status: ready ? "ready" : "processing"}}}));
  await page.route(`**/api/v1/yachts/${yachtId}/media`, route => {
    if (route.request().method() === "POST") {linked = true; return route.fulfill({json: {data: {id: uid(71)}}});}
    return route.fulfill({json: {data: linked ? [{id: uid(71), media_asset_id: uid(70), usage: "gallery", alt_i18n: {}, variants: []}] : []}});
  });
  await go(page, "/yachts/" + yachtId + "/media");
  await page.getByRole("button", {name: "Foto uploaden", exact: true}).click();
  const uploader = page.getByRole("heading", {name: "Jachtfoto’s uploaden"}).locator("..");
  await uploader.getByLabel("Foto’s (maximaal 50)").setInputFiles({name: "photo.png", mimeType: "image/png", buffer: Buffer.from("test image bytes")});
  await uploader.getByLabel("Reden voor upload").fill("Test yacht photos");
  await uploader.getByRole("button", {name: /Uploaden \/ verwerking/}).click();
  await expect(uploader.getByText(/Verwerken — nog niet gekoppeld/)).toBeVisible();
  ready = true;
  await uploader.getByRole("button", {name: /Uploaden \/ verwerking/}).click();
  await expect(uploader.getByRole("status")).toContainText("1 / 1");
  expect(uploads).toBe(1); expect(linked).toBe(true);
});

test("requirements: batch queue accepts 50 photos and rejects 51 without truncation", async ({page}) => {
  permissions.push("media.upload");
  const attached: string[] = [];
  let uploads = 0;
  await page.route("**/api/v1/media/upload-intents", route => {uploads++; return route.fulfill({json: {data: {id: uid(100 + uploads), status: "ready"}}});});
  await page.route(/\/api\/v1\/media\/01KAZ[0-9]+$/, route => route.fulfill({json: {data: {status: "ready"}}}));
  await page.route(`**/api/v1/yachts/${yachtId}/media`, route => {
    if (route.request().method() === "POST") {
      expect(route.request().headers()["if-match"]).toBe('"' + yacht.version + '"');
      attached.push(route.request().postDataJSON().media_asset_id); yacht.version++;
      return route.fulfill({json: {data: {}}});
    }
    return route.fulfill({json: {data: attached.map(id => ({id, media_asset_id: id, alt_i18n: {}, usage: "gallery", variants: []}))}});
  });
  await go(page, "/yachts/" + yachtId + "/media");
  await page.getByRole("button", {name: "Foto uploaden", exact: true}).click();
  const uploader = page.getByRole("heading", {name: "Jachtfoto’s uploaden"}).locator("..");
  const files = Array.from({length: 51}, (_, index) => ({name: `photo-${index}.png`, mimeType: "image/png", buffer: Buffer.from("test image bytes")}));
  await uploader.getByLabel("Foto’s (maximaal 50)").setInputFiles(files);
  await expect(uploader.getByRole("alert")).toContainText("Kies maximaal 50");
  await expect(uploader.getByRole("listitem")).toHaveCount(0);
  await uploader.getByLabel("Foto’s (maximaal 50)").setInputFiles(files.slice(0, 50));
  await expect(uploader.getByRole("listitem")).toHaveCount(50);
  await uploader.getByLabel("Reden voor upload").fill("Full photo batch");
  await uploader.getByRole("button", {name: /Uploaden \/ verwerking/}).click();
  await expect(uploader.getByRole("status")).toContainText("50 / 50", {timeout: 45000});
  expect(uploads).toBe(50); expect(new Set(attached).size).toBe(50);
});

test("requirements: uncertain finalize retains its receipt and never uploads the same photo twice", async ({page}) => {
  permissions.push("media.upload");
  let intents = 0, transfers = 0, finalizes = 0, attached = false;
  await page.route("**/api/v1/media/upload-intents", route => {
    intents++; return route.fulfill({json: {data: {id: uid(80), version: 1, status: "uploading", upload_url: `https://api.example.test/api/v1/media/${uid(80)}/upload?signature=fixture`, required_headers: {"Content-Type": "image/png"}}}});
  });
  await page.route(`**/api/v1/media/${uid(80)}/upload?**`, route => {transfers++; expect(route.request().postDataBuffer()?.toString()).toBe("test image bytes"); return route.fulfill({status: 204});});
  await page.route(`**/api/v1/media/${uid(80)}/finalize`, route => {finalizes++; return route.fulfill({status: 503, json: {error: {code: "SERVICE_UNAVAILABLE", message: "Finalization result is uncertain"}}});});
  await page.route(`**/api/v1/media/${uid(80)}`, route => route.fulfill({json: {data: {id: uid(80), status: "ready"}}}));
  await page.route(`**/api/v1/yachts/${yachtId}/media`, route => {
    if (route.request().method() === "POST") {attached = true; return route.fulfill({json: {data: {id: uid(81)}}});}
    return route.fulfill({json: {data: []}});
  });
  await go(page, "/yachts/" + yachtId + "/media");
  await page.getByRole("button", {name: "Foto uploaden", exact: true}).click();
  const uploader = page.getByRole("heading", {name: "Jachtfoto’s uploaden"}).locator("..");
  await uploader.getByLabel("Foto’s (maximaal 50)").setInputFiles({name: "photo.png", mimeType: "image/png", buffer: Buffer.from("test image bytes")});
  await uploader.getByLabel("Reden voor upload").fill("Retry existing receipt");
  await uploader.getByRole("button", {name: /Uploaden \/ verwerking/}).click();
  await expect(uploader.getByRole("alert").first()).toContainText("API is unavailable");
  await uploader.getByRole("button", {name: /Uploaden \/ verwerking/}).click();
  await expect(uploader.getByRole("status")).toContainText("1 / 1");
  expect({intents, transfers, finalizes, attached}).toEqual({intents: 1, transfers: 1, finalizes: 1, attached: true});
});

test("requirements: pricing edits preserve descriptions and listing language", async ({page}) => {
  let listing = {id: uid(90), yacht_id: yachtId, title: "Verified listing", status: "draft", version: 1, locale: "de", description: "Approved description", asking_price_minor: 100000, currency: "EUR", review: null};
  let sent: Record<string, unknown> | undefined;
  await page.route("**/api/v1/listings?**", route => route.fulfill({json: {data: [listing]}}));
  await page.route("**/api/v1/listings/" + listing.id, route => {
    if (route.request().method() === "PATCH") {sent = route.request().postDataJSON(); listing = {...listing, ...sent, version: 2};}
    return route.fulfill({json: {data: listing}});
  });
  await go(page, "/yachts/" + yachtId + "/edit");
  await page.getByRole("navigation", {name: "Dossieronderdelen"}).getByRole("button", {name: "Prijzen", exact: true}).click();
  await page.getByRole("button", {name: "Verified listing", exact: true}).click();
  await page.getByLabel("Vraagprijs", {exact: true}).fill("2500");
  await page.getByRole("button", {name: "Advertentie opslaan", exact: true}).click();
  await expect.poll(() => sent).toEqual({asking_price_minor: 250000, currency: "EUR"});
  expect(listing.description).toBe("Approved description"); expect(listing.locale).toBe("de");
});

test("demo email sections keep their identity when reordered and removed",async({page})=>{
  const warnings:string[]=[];
  page.on("console",message=>{if(message.type()==="error")warnings.push(message.text());});
  const template={id:uid(40),key:"ns2_demo_viewing",name:"NS2 Demo bezichtigingsbericht",status:"draft",version:1,purpose:"onboarding",latest_version:{id:uid(41),version_no:1,schema:{default_locale:"nl",subject_i18n:{nl:"NS2 Demo: je bezichtiging"},body_structured_i18n:{nl:[{id:"demo-intro",type:"text",title:"NS2 Demo bezichtiging",body:"Dit is lokale demo-inhoud. Er is geen e-mail verstuurd."}]},allowed_variables_json:[]}}};
  await page.route("**/api/v1/email-templates**",route=>route.fulfill({json:{data:new URL(route.request().url()).pathname.endsWith(template.id)?template:[template],meta:{last_page:1}}}));
  await go(page,"/admin?section=email-templates");
  await page.getByRole("button",{name:/NS2 Demo bezichtigingsbericht/}).click();
  const editor=page.getByRole("region",{name:"E-maileditor"});
  await expect(editor.locator("details.cms-card summary")).toContainText(["NS2 Demo bezichtiging"]);
  await editor.getByRole("button",{name:"Sectie toevoegen",exact:true}).click();
  const added=editor.locator("details.cms-card").last();
  await added.locator("summary").click();
  await added.getByLabel("Sectiekop",{exact:true}).fill("Second section");
  await added.getByRole("button",{name:"Omhoog",exact:true}).click();
  const first=editor.locator("details.cms-card").first();
  await expect(first.getByLabel("Sectiekop",{exact:true})).toHaveValue("Second section");
  await first.getByRole("button",{name:"Sectie verwijderen",exact:true}).click();
  await expect(editor.locator("details.cms-card summary")).toContainText(["NS2 Demo bezichtiging"]);
  expect(warnings.filter(message=>/unique.*key|same key/i.test(message))).toEqual([]);
});

test("yacht details and edit keep canonical full page routes",async({page},info)=>{
  await go(page,"/yachts");
  await page.getByRole("button",{name:/Jacht beheren/}).click();
  await expectSectionURL(page,"/yachts/"+yachtId);
  const tabs=page.getByRole("navigation",{name:"Sectietabbladen"});
  await tabs.getByRole("link",{name:"Bewerken tabblad",exact:true}).click();
  await page.getByLabel("Jachtnaam").fill("Parent tab edited yacht");
  await page.getByRole("button",{name:"Dossier opslaan",exact:true}).click();
  await expect(page.getByText("Opgeslagen.",{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Jachtnaam")).toHaveValue("Parent tab edited yacht");
  expect(new URL(page.url()).pathname).toBe("/nl/dashboard/yachts/"+yachtId+"/edit");
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  await page.screenshot({path:info.outputPath("yacht-parent-tabs.png"),fullPage:true});
});

test("parent section switches planning tasks and appointment details",async({page})=>{
  await go(page,"/planning");
  const tabs=page.getByRole("navigation",{name:"Sectietabbladen"});
  await tabs.getByRole("link",{name:"Taken tabblad",exact:true}).click();
  await page.getByRole("link",{name:"inspection",exact:true}).click();
  await expectSectionURL(page,"/planning/tasks/"+taskId);
  await tabs.getByRole("link",{name:"Bewerken tabblad",exact:true}).click();
  await page.getByLabel("Notitie").fill("Edited inside planning");
  await page.getByRole("button",{name:"Opslaan",exact:true}).click();
  await expect(page.getByText("Edited inside planning",{exact:true})).toBeVisible();
  await go(page,"/planning/appointments/"+appointmentId);
  await expectSectionURL(page,"/planning/appointments/"+appointmentId);
});

test("dossier negotiation opens each offer on its own ID page and accepts it there",async({page})=>{
  await go(page,"/sales/bids?case="+caseId);
  await page.getByRole("link",{name:"Bodpagina openen",exact:true}).click();
  await expectSectionURL(page,"/sales/bids/"+offerId);
  expect(new URL(page.url()).searchParams.has("case")).toBe(false);
  await page.getByRole("navigation",{name:"Recordpagina’s"}).getByRole("link",{name:"Bewerken tabblad",exact:true}).click();
  await expectSectionURL(page,"/sales/bids/"+offerId+"/edit");
  await chooseOption(page,/^Actie/,"Akkoord bevestigen");
  await page.getByRole("button",{name:"Bevestigen",exact:true}).click();
  await expectSectionURL(page,"/sales/bids/"+offerId+"?saved=1");
  await expect(page.getByText("Bod opgeslagen.",{exact:true})).toBeVisible();
  expect(offer.status).toBe("accepted");
});

test("parent section groups administration and embeds CMS tabs",async({page},info)=>{
  await go(page,"/admin");
  await page.getByRole("navigation",{name:"Beheergroepen"}).getByRole("link",{name:"Mensen & toegang",exact:true}).click();
  await expect(page.locator(".ns-admin-child").getByRole("heading",{name:"Gebruikers",exact:true})).toBeVisible();
  await page.getByRole("navigation",{name:"Beheergroepen"}).getByRole("link",{name:"Inhoud & marketing",exact:true}).click();
  await expect(page.locator(".ns-admin-child").getByRole("heading",{name:"Inhoud beheren",exact:true})).toBeVisible();
  await page.getByRole("navigation",{name:"Beheeronderdelen"}).getByRole("link",{name:"Media Studio",exact:true}).click();
  await expect(page.locator(".ns-admin-child").getByRole("heading",{name:"Media Studio",exact:true})).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/nl/dashboard/admin");
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  await page.screenshot({path:info.outputPath("admin-parent-tabs.png"),fullPage:true});
});

test("parent section tabs respect unsaved changes photos and browser history",async({page})=>{
  await go(page,"/yachts/"+yachtId+"/edit");
  const tabs=page.getByRole("navigation",{name:"Sectietabbladen"});
  await page.getByLabel("Jachtnaam").fill("Unsaved parent tab value");
  page.once("dialog",dialog=>dialog.dismiss());
  await tabs.getByRole("link",{name:"Foto’s tabblad",exact:true}).click();
  await expect(page.getByLabel("Jachtnaam")).toHaveValue("Unsaved parent tab value");
  page.once("dialog",dialog=>dialog.accept());
  await tabs.getByRole("link",{name:"Foto’s tabblad",exact:true}).click();
  await expect(page.getByText("Nog geen foto’s gekoppeld.",{exact:true})).toBeVisible();
  await tabs.getByRole("link",{name:"Details tabblad",exact:true}).click();
  await expectSectionURL(page,"/yachts/"+yachtId);
  await page.goBack();
  await expect(page.getByText("Nog geen foto’s gekoppeld.",{exact:true})).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/nl/dashboard/yachts/"+yachtId+"/media");
});

test("parent section administration hides unavailable tabs",async({page})=>{
  permissions=["yachts.view"];
  await go(page,"/admin?section=users");
  await expect(page.getByText("Dit onderdeel is niet beschikbaar in je huidige rol.",{exact:true})).toBeVisible();
  await expect(page.getByRole("navigation",{name:"Beheergroepen"}).getByRole("link")).toHaveCount(1);
  await expect(page.locator(".ns-admin-child")).toHaveCount(0);
});

test("reference detail columns and heading actions stay aligned",async({page},info)=>{
  await go(page,`/yachts/${yachtId}`);
  await expect(page.locator(".ns-count-card")).toHaveCount(4);
  await expect(page.locator(".ns-ring>strong")).toHaveText("75%");
  const main=page.locator(".ns-detail-main"),aside=page.locator(".ns-detail-aside").first();
  const left=await main.boundingBox(),right=await aside.boundingBox();
  expect(left).toBeTruthy();expect(right).toBeTruthy();
  if(info.project.name==="desktop"){
    expect(Math.abs(left!.y-right!.y)).toBeLessThan(2);
    expect(left!.width/right!.width).toBeCloseTo(1.4,1);
  }else expect(right!.y).toBeGreaterThan(left!.y+left!.height-2);
  await expect(page.locator(".ns-page-head").getByRole("link",{name:"Bewerken",exact:true})).toBeVisible();
});

test("offer chart and timeline use API revisions",async({page})=>{
  await page.route(`**/api/v1/offers/${offerId}/versions`,route=>route.fulfill({json:{data:[
    {revision:1,action:"submitted",amount_minor:1000000,currency:"EUR",occurred_at:"2026-11-19T10:00:00Z",terms:{}},
    {revision:2,action:"counter",amount_minor:1250000,currency:"EUR",occurred_at:"2026-11-20T10:00:00Z",terms:{}},
  ]}}));
  await go(page,`/sales/bids/${offerId}`);
  await expect(page.locator(".sales-timeline li")).toHaveCount(2);
  await expect(page.locator(".ns-value-chart rect")).toHaveCount(2);
  await expect(page.locator(".ns-value-chart rect title").last()).toContainText("12,5K");
});

test("overview calendar switches views and opens selected day",async({page})=>{
  await go(page);
  await expect(page.locator(".ns-count-card")).toHaveCount(5);
  await page.getByRole("button",{name:"List view",exact:true}).click();
  await expect(page.locator(".dashboard-appointment-table")).toBeVisible();
  await page.getByRole("button",{name:"Calendar view",exact:true}).click();
  await page.getByRole("button",{name:"Next calendar month",exact:true}).click();
  const first=page.locator(".dashboard-overview-calendar-grid button").first();
  const date=(await first.getAttribute("aria-label"))!.slice(0,10);
  await first.click();
  await page.getByRole("link",{name:"Volledige kalender openen"}).click();
  await expect(page).toHaveURL(new RegExp("/planning\\?date="+date+"&view=day$"));
});
test("yacht status filter reaches Laravel contract",async({page})=>{await go(page,"/yachts");const request=page.waitForRequest(r=>new URL(r.url()).pathname==="/api/v1/yachts"&&new URL(r.url()).searchParams.get("status")==="active");await page.getByRole("combobox",{name:"Status",exact:true}).selectOption("active");expect((await request).method()).toBe("GET");await page.getByRole("combobox",{name:"Sorteer deze pagina",exact:true}).selectOption("name");await expect(page.getByRole("button",{name:"Jacht beheren"})).toBeVisible();});
test("unsaved yacht tab changes can be cancelled",async({page})=>{await go(page,`/yachts/${yachtId}/edit`);await page.getByLabel("Jachtnaam").fill("Unsaved tab change");page.once("dialog",dialog=>dialog.dismiss());await page.getByRole("button",{name:"Specificaties",exact:true}).click();await expect(page.getByLabel("Jachtnaam")).toHaveValue("Unsaved tab change");});
test("five primary modules and no second sidebar",async({page},info)=>{await go(page);await expect(page.getByRole("navigation",{name:"Hoofdnavigatie"}).getByRole("link")).toHaveCount(5);await expect(page.locator(".admin-sidebar")).toHaveCount(0);await expect(page.locator(".ns-hero")).toContainText("Test");if(process.env.NAVIGATION_TEST_BRAND)await expect(page.locator(".ns-hero .ns-kicker")).toContainText(new RegExp(process.env.NAVIGATION_TEST_BRAND,"i"));await expect(page.locator(".dashboard-connection")).toHaveAttribute("data-loading","false");await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);await page.screenshot({path:info.outputPath("overview.png"),fullPage:true});});
test("admin centre groups and search",async({page})=>{await go(page,"/admin");await expect(page.locator(".ns-group")).toHaveCount(5);await page.getByLabel("Zoek een beheeronderdeel").fill("Media");await expect(page.locator(".ns-group")).toHaveCount(1);await expect(page.getByRole("link",{name:/Media Studio/})).toBeVisible();});
test("admin permissions hide tools",async({page})=>{permissions=["yachts.view"];await go(page,"/admin");await expect(page.locator(".admin-topbar").getByRole("link",{name:"Beheercentrum",exact:true})).toHaveCount(0);await expect(page.locator(".ns-group")).toHaveCount(0);await expect(page.getByText("Geen toegankelijke onderdelen gevonden.")).toBeVisible();});
test("yacht registry opens record page",async({page})=>{await go(page,"/yachts");await page.getByRole("button",{name:"Jacht beheren"}).click();await expectSectionURL(page,`/yachts/${yachtId}`);await expect(page.getByRole("button",{name:"Dossier opslaan"})).toHaveCount(0);});
test("yacht create persists across refresh",async({page})=>{await go(page,"/yachts/new");await page.getByLabel("Merk",{exact:true}).fill("New make");await page.getByLabel("Model",{exact:true}).fill("New model");await page.getByRole("button",{name:"Dossier opslaan"}).click();await expectSectionURL(page,`/yachts/${yachtId}/edit?saved=1`);await page.reload();await expect(page.getByLabel("Merk",{exact:true})).toHaveValue("New make");});
test("yacht edit confirmed save and versioned request",async({page})=>{await go(page,`/yachts/${yachtId}/edit`);await page.getByLabel("Jachtnaam").fill("Updated yacht");const request=page.waitForRequest(r=>r.method()==="PATCH"&&r.url().endsWith(`/yachts/${yachtId}`));await page.getByRole("button",{name:"Dossier opslaan"}).click();expect((await request).headers()["if-match"]).toBe('"1"');await expect(page.getByText("Opgeslagen.",{exact:true})).toBeVisible();await page.reload();await expect(page.getByLabel("Jachtnaam")).toHaveValue("Updated yacht");});
test("server validation stays on page",async({page})=>{invalid=true;await go(page,"/yachts/new");await page.getByLabel("Merk",{exact:true}).fill("Bad");await page.getByLabel("Model",{exact:true}).fill("Bad");await page.getByRole("button",{name:"Dossier opslaan"}).click();await expect(page.getByText(/Make is required/)).toBeVisible();await expectSectionURL(page,"/yachts/new");});
test("yacht search and cursor pagination call server",async({page})=>{await go(page,"/yachts");await page.getByLabel("Zoek dossier").fill("missing");await page.getByRole("button",{name:"Zoeken",exact:true}).click();await expect(page.getByText("Geen jachten gevonden.")).toBeVisible();await page.getByLabel("Zoek dossier").fill("");await page.getByRole("button",{name:"Zoeken",exact:true}).click();await page.getByRole("button",{name:"Volgende",exact:true}).click();await expect(page.getByRole("button",{name:"Vorige",exact:true})).toBeEnabled();});
test("yacht authorization failure is visible",async({page})=>{deny=true;await go(page,"/yachts");await expect(page.getByText("Access denied",{exact:true})).toBeVisible();await expect(page.getByText("Test yacht",{exact:true})).toHaveCount(0);});
test("feeds without listings cannot fake save",async({page})=>{await go(page,`/yachts/${yachtId}/feeds`);await expect(page.getByText("Maak eerst een advertentie aan in het jachtdossier.",{exact:true})).toBeVisible();await expect(page.getByRole("button",{name:/Opslaan/})).toHaveCount(0);});
test("sales list detail and edit use separate pages",async({page})=>{await go(page,"/sales/bids");await page.getByRole("row").filter({hasText:"#"+offerId.slice(-8)}).getByRole("link").first().click();await expectSectionURL(page,`/sales/bids/${offerId}`);await page.getByRole("link",{name:"Bewerken",exact:true}).click();await expectSectionURL(page,`/sales/bids/${offerId}/edit`);await expect(page.locator("dialog[open]")).toHaveCount(0);});
test("sales transition uses existing API",async({page})=>{const sent:any[]=[];page.on("request",request=>{if(request.method()==="POST"&&request.url().endsWith(`/offers/${offerId}/respond`))sent.push(request.postDataJSON());});await go(page,`/sales/bids/${offerId}/edit`);await chooseOption(page,/^Actie/,"Akkoord bevestigen");await page.getByRole("button",{name:"Bevestigen",exact:true}).click();await expectSectionURL(page,`/sales/bids/${offerId}?saved=1`);expect(sent).toEqual([{action:"accept",expected_version:1}]);await expect(page.locator(".sales-offer").first()).toHaveAttribute("data-status","accepted");});
test("offer create uses case endpoint",async({page})=>{await go(page,`/sales/bids/new?case=${caseId}`);await page.getByLabel("Bedrag (EUR)").fill("12500");await page.getByRole("button",{name:"Bevestigen",exact:true}).click();await expectSectionURL(page,`/sales/bids/${offerId}?saved=1`);await expect(page.locator(".sales-offer-amount").first()).toContainText("12.500");});
test("dossier shows contract controls in the case sidebar",async({page})=>{permissions=[...permissions.filter(cap=>cap!=="invoices.view"),"cases.advance"];await go(page,`/sales/dossiers/${caseId}`);const contracts=page.locator("section.case-contracts");await expect(contracts.getByRole("heading",{name:"Contracten",exact:true})).toBeVisible();await expect(contracts.getByText("Nog geen contract voor dit dossier.",{exact:true})).toBeVisible();await expect(page.getByRole("link",{name:"Contract Studio",exact:true})).toHaveCount(0);});
test("planning calendar and tasks share subtabs",async({page})=>{await go(page,"/planning");await expect(page.locator(".schedule")).toBeVisible();await page.getByRole("navigation",{name:"Sectietabbladen"}).getByRole("link",{name:"Taken tabblad",exact:true}).click();await expect(page.getByText("Inspect vessel")).toBeVisible();});
test("task create then detail and edit persists",async({page})=>{await go(page,"/planning/tasks/new");await page.getByRole("combobox",{name:"Locatie",exact:true}).selectOption(location);await page.getByLabel("Type",{exact:true}).fill("inspection");await page.getByLabel("Notitie").fill("New inspection");await page.getByRole("button",{name:"Opslaan",exact:true}).click();await expectSectionURL(page,`/planning/tasks/${taskId}`);await page.getByRole("link",{name:"Bewerken",exact:true}).click();await page.getByLabel("Notitie").fill("Updated inspection");await page.getByRole("button",{name:"Opslaan",exact:true}).click();await page.reload();await expect(page.getByText("Updated inspection",{exact:true})).toBeVisible();});
test("task filter and search",async({page})=>{await go(page,"/planning/tasks");await page.getByLabel("Zoek taken").fill("missing");await expect(page.getByText("Geen taken gevonden.")).toBeVisible();await page.getByLabel("Zoek taken").fill("");await page.getByRole("combobox",{name:"Status",exact:true}).selectOption("done");await expect(page.getByText("Geen taken gevonden.")).toBeVisible();});
test("appointment deep link and full page edit",async({page})=>{await go(page,`/planning/appointments/${appointmentId}`);await expect(page.getByText("Bevestigd",{exact:true})).toBeVisible();await page.getByRole("link",{name:"Bewerken",exact:true}).click();await expect(page.getByLabel(/Nieuwe tijd/)).toBeVisible();await expect(page.locator("dialog[open]")).toHaveCount(0);});
test("inbox reuses conversations and filters",async({page},info)=>{await go(page,"/messages");await page.getByRole("button",{name:/Yacht enquiry/}).click();await expect(page.getByRole("heading",{name:"Yacht enquiry"})).toBeVisible();if(info.project.name==="mobile")await page.getByRole("button",{name:"Terug naar inbox",exact:true}).click();await page.getByRole("button",{name:"Unread",exact:true}).click();await expect(page.getByRole("button",{name:/Yacht enquiry/})).toBeVisible();});
test("account security exposes existing MFA",async({page})=>{await go(page,"/account/security");await page.getByRole("link",{name:"Beveiligingsinstellingen openen",exact:true}).click();await expect(page).toHaveURL(/\/account\/security\?locale=nl$/);await expect(page.getByRole("heading",{name:"Accountbeveiliging",exact:true})).toBeVisible();await expect(page.getByText("Er is een authenticator geregistreerd voor je account.",{exact:true})).toBeVisible();});
for(const [old,next] of [["admin/yachts","yachts"],["admin/tasks","planning/tasks"],["admin/schedule","planning"],["admin/biddings","sales/bids"],["chat","messages"]])test(`legacy ${old} redirects`,async({page})=>{await go(page,"/"+old);await expectSectionURL(page,"/"+next);});
test("browser Back and Forward retain record deep links",async({page})=>{await go(page,"/yachts");await page.getByRole("button",{name:"Jacht beheren"}).click();await expectSectionURL(page,`/yachts/${yachtId}`);await page.goBack();await expect(page).toHaveURL(/\/yachts$/);await page.goForward();await expectSectionURL(page,`/yachts/${yachtId}`);});
test("unsaved form warns before navigation",async({page})=>{await go(page,"/yachts/new");await page.getByLabel("Merk",{exact:true}).fill("Unsaved");page.once("dialog",dialog=>dialog.dismiss());await page.getByRole("navigation",{name:"Hoofdnavigatie"}).getByRole("link",{name:"Overzicht"}).click();await expectSectionURL(page,"/yachts/new");});
test("login uses existing csrf and session endpoints",async({page})=>{
  await page.goto("/login");await expect(page.getByLabel("E-mail",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Optioneel weigeren",exact:true}).click();
  await page.getByLabel("E-mail",{exact:true}).fill("admin@example.test");await page.getByLabel("Wachtwoord",{exact:true}).fill("test-password");
  await page.getByRole("button",{name:"Inloggen",exact:true}).last().click();await expect(page).toHaveURL(/\/nl\/dashboard$/);
});
test("password recovery and reset have real forms",async({page})=>{await page.goto("/forgot-password");await expect(page.getByRole("heading",{name:"Wachtwoord vergeten?",exact:true})).toBeVisible();await page.goto("/reset-password");await expect(page.getByLabel("Herstelcode",{exact:true})).toBeVisible();});

test("offer index filters and pages through the offer API",async({page})=>{
  const queries:URLSearchParams[]=[];
  const records=Array.from({length:25},(_,n)=>({...offer,id:uid(100+n),case_id:caseId,amount_minor:1000000+(25-n)*100,created_at:new Date(Date.UTC(2026,10,1,0,n)).toISOString()}));
  await page.route(url=>url.pathname==="/api/v1/offers",route=>{const query=new URL(route.request().url()).searchParams;queries.push(query);const q=query.get("q");return route.fulfill({json:{data:q?records.filter(record=>record.id===q):records,meta:{next_cursor:query.has("cursor")||q?null:"page2",prev_cursor:query.has("cursor")?"page1":null}}});});
  await go(page,"/sales/bids");
  const table=page.getByRole("table",{name:"Biedingen",exact:true});
  await expect(table.getByRole("row")).toHaveCount(26);
  expect(queries.at(-1)?.get("limit")).toBe("25");
  await page.getByRole("button",{name:"Volgende",exact:true}).click();
  await expect.poll(()=>queries.at(-1)?.get("cursor")).toBe("page2");
  await chooseOption(page,"Status","Geaccepteerd");
  await expect.poll(()=>queries.at(-1)?.get("status")).toBe("accepted");
  expect(queries.at(-1)?.has("cursor")).toBe(false);
  await page.getByRole("searchbox").fill(uid(110));await page.getByRole("searchbox").press("Enter");
  await expect.poll(()=>queries.at(-1)?.get("q")).toBe(uid(110));
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table.getByRole("row").nth(1).getByRole("link").first()).toHaveAttribute("href",`/nl/dashboard/sales/bids/${uid(110)}`);
  await expect(table.getByRole("row").nth(1).getByRole("link",{name:/Onderhandeling/})).toHaveAttribute("href",`/nl/dashboard/sales/bids?case=${caseId}`);
});

test("legacy calendar appointment links open full pages without dialogs",async({page})=>{
  await go(page,`/planning?appointment=${appointmentId}`);await expectSectionURL(page,`/planning/appointments/${appointmentId}`);
  await expect(page.getByText("Bevestigd",{exact:true})).toBeVisible();await expect(page.locator("dialog[open]")).toHaveCount(0);
});

const templateViews: [string,string,string?][] = [
  ["yacht-create","/yachts/new","Nieuw jacht"],
  ["yacht-detail","/yachts/"+yachtId,"Jachtdossier"],
  ["yacht-edit","/yachts/"+yachtId+"/edit","Jacht bewerken"],
  ["yacht-media","/yachts/"+yachtId+"/media","Jachtfoto’s"],
  ["yacht-feeds","/yachts/"+yachtId+"/feeds","Publicatiefeeds"],
  ["offer-create","/sales/bids/new?case="+caseId,"Nieuw bod"],
  ["offer-list","/sales/bids","Biedingen"],
  ["offer-negotiation","/sales/bids?case="+caseId,"Biedingen"],
  ["offer-detail","/sales/bids/"+offerId,"Bod bekijken"],
  ["offer-edit","/sales/bids/"+offerId+"/edit","Bod beheren"],
  ["sales-dossier","/sales/dossiers/"+caseId,"Verkoopdossier"],
  ["task-create","/planning/tasks/new","Nieuwe taak"],
  ["task-detail","/planning/tasks/"+taskId,"Taakdetails"],
  ["task-edit","/planning/tasks/"+taskId+"/edit","Taak bewerken"],
  ["appointment-detail","/planning/appointments/"+appointmentId,"Afspraakdetails"],
  ["appointment-create","/planning/appointments/new","Nieuwe afspraak"],
  ["appointment-edit","/planning/appointments/"+appointmentId+"/edit","Afspraak bewerken"],
  ["messages","/messages","Berichten"],
  ["account","/account"],
  ["security","/account/security","Beveiliging"],
  ["admin-users","/admin/users"],
  ["admin-forms","/admin/forms"],
  ["admin-roles","/admin/roles-permissions"],
  ["admin-finance","/admin/finance"],
  ["admin-contracts","/admin/contracts"],
  ["cms-content","/admin/content"],
  ["cms-media","/admin/media"],
];
for(const [name,path,title] of templateViews)test("template appearance "+name,async({page},info)=>{
  const failures:string[]=[];page.on("pageerror",error=>failures.push(error.message));
  await page.goto(name.startsWith("cms-")?path:"/nl/dashboard"+path);
  await expect(page.locator(".admin-workspace h1").first()).toBeVisible();
  if(title)await expect(page.locator(".admin-workspace h1").first()).toHaveText(title);
  await expect(page.getByRole("navigation",{name:"Breadcrumb"})).toBeVisible();
  await expect(page.locator(".dashboard-connection")).toHaveAttribute("data-loading","false");
  if(name==="yacht-edit") {
    const columns=await page.locator(".ns-yacht-form .ns-form-grid").first().evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length);
    expect(columns).toBe(info.project.name==="mobile"?1:2);
  }
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  expect(await page.locator(".admin-workspace h1").first().evaluate(el=>getComputedStyle(el).fontStyle)).toBe("normal");
  expect(failures).toEqual([]);
  await page.evaluate(()=>document.fonts.ready);
  await page.locator(".admin-topbar img").evaluateAll(async images=>{await Promise.all(images.map(image=>image instanceof HTMLImageElement?image.decode().catch(()=>{}):Promise.resolve()));});
  await page.screenshot({path:info.outputPath(name+".png"),fullPage:true});
  if(process.env.NAVIGATION_COMPARE_PHASE)await captureReferenceComparison(page,info,name);
});

test("template dark styling stays readable",async({page},info)=>{
  await go(page,`/yachts/${yachtId}/edit`);
  await expect(page.getByLabel("Merk",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Donker thema",exact:true}).click();
  await expect(page.locator(".admin-shell")).toHaveAttribute("data-theme","dark");
  expect(await page.getByLabel("Merk",{exact:true}).evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe("rgb(255, 255, 255)");
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  await page.screenshot({path:info.outputPath("dark-yacht-form.png"),fullPage:true});
});

test("overview includes pending tasks from the API",async({page})=>{await go(page);await expect(page.locator('.ns-count-card').filter({hasText:'Mijn open taken'})).toContainText('1');await expect(page.locator('.ns-count-card').filter({hasText:'Mijn open taken'}).getByRole('link')).toHaveAttribute('href','/nl/dashboard/planning/tasks');});
for(const [module,section] of [['yachts',yachtId+'/edit'],['sales','bids/'+offerId],['planning','tasks/'+taskId]])test('legacy section bookmark migrates '+module,async({page})=>{const context=module==='sales'?'&case='+caseId:'';await go(page,'/'+module+'?section='+section+'&source=bookmark'+context);await expectSectionURL(page,'/'+module+'/'+section+'?source=bookmark'+(module==='sales'?'&case='+caseId:''));await page.reload();await expectSectionURL(page,'/'+module+'/'+section+'?source=bookmark'+(module==='sales'?'&case='+caseId:''));});
for(const [old,next] of [['admin/biddings/'+offerId+'/edit','sales/bids/'+offerId+'/edit'],['admin/tasks/'+taskId,'planning/tasks/'+taskId],['admin/schedule/'+appointmentId,'planning/appointments/'+appointmentId]])test('legacy nested bookmark '+old,async({page})=>{await go(page,'/'+old+'?source=bookmark&case='+caseId);await expectSectionURL(page,'/'+next+'?source=bookmark&case='+caseId);});

test('MFA verification displays server failure and confirmed success',async({page})=>{
  let verified=false;
  await page.route('**/api/v1/auth/mfa',route=>route.fulfill({json:{data:{state:verified?"authentication_complete":"verification_required",required:true,enrolled:true,session_verified:verified,fresh_verified:verified,methods:["totp","recovery_code"],return_to:"/en/dashboard",session_mfa_enabled:true,passkeys_available:false}}}));
  await page.route('**/api/v1/auth/mfa/verify',async route=>{
    const code=route.request().postDataJSON().code;
    if(code==='123456')verified=true;
    await route.fulfill(verified?{json:{data:{verified:true,recovery_codes:[]}}}:{status:422,json:{error:{code:'INVALID_MFA_CODE',message:'Invalid authenticator code'}}});
  });
  await page.goto('/account/security?locale=en');
  await page.getByLabel('Authenticator or recovery code',{exact:true}).fill('000000');
  await page.getByRole('button',{name:'Verify',exact:true}).click();
  await expect(page.getByRole('alert').filter({hasText:'Invalid authenticator code'})).toBeVisible();
  await expect(page.getByText('Identity verified.',{exact:true})).toHaveCount(0);
  await page.getByLabel('Authenticator or recovery code',{exact:true}).fill('123456');
  await page.getByRole('button',{name:'Verify',exact:true}).click();
  await expect(page.getByText('Identity verified.',{exact:true})).toBeVisible();
});

test('English yacht links use full page routes',async({page})=>{
  await page.goto('/en/dashboard/yachts/'+yachtId,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Section tabs'}).getByRole('link',{name:'Edit tab',exact:true}).click();
  await expect(page).toHaveURL(new RegExp('/en/dashboard/yachts/'+yachtId+'/edit$'));
  await expect(page.getByRole('navigation',{name:'Main navigation'}).getByRole('link')).toHaveCount(5);
});
test('resource path takes precedence over stale section query',async({page})=>{
  await go(page,'/yachts/'+yachtId+'/edit?section=new&source=email#record');
  await expectSectionURL(page,'/yachts/'+yachtId+'/edit?source=email');
  expect(new URL(page.url()).hash).toBe('#record');
  await expect(page.getByLabel('Jachtnaam')).toHaveValue('Test yacht');
});

test('overview requests active yachts and lays out all five statistics',async({page},info)=>{
  const request=page.waitForRequest(r=>new URL(r.url()).pathname==='/api/v1/yachts'&&new URL(r.url()).searchParams.get('status')==='active');
  await go(page);await request;
  await expect(page.locator('.ns-count-card')).toHaveCount(5);
  await expect(page.locator('.ns-count-card').first()).toContainText('Actieve jachten');
  const columns=await page.locator('.ns-count-cards').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(info.project.name==='desktop'?5:2);
  await page.screenshot({path:info.outputPath('five-statistics.png'),fullPage:true});
});
