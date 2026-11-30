import {test,expect,type Page} from "@playwright/test";

// These are frontend contract tests. Responses are intercepted; no Laravel persistence is claimed.
const recordId="01KAZ000000000000000000051";
const caps=["yachts.view","yachts.update","cases.view","offers.view","offers.submit","appointments.view","operational_tasks.view","conversations.read","forms.manage","workflows.view","workflows.manage","email_templates.manage","pages.view","pages.create","pages.update","media.view","media.upload","media.edit","users.view","roles.view","roles.create","roles.update","contracts.view","contracts.draft","invoices.view","invoices.issue","integrations.manage"];
let capabilities:string[],failure:number,form:any,workflow:any;
const go=(page:Page,path="")=>page.goto("/nl/dashboard"+path,{waitUntil:"domcontentloaded"});

async function specialized(page:Page) {
  capabilities.push("contracts.template_manage","resources.view","resources.manage","finance.view","fees.manage","payments.refund","roles.assign","users.assign_roles","users.invite","office.view","office.act");
  let resource={id:recordId,name:"Travel lift",kind:"equipment",capacity:2,limits:{},active:true,version:1};
  let scenario={id:recordId,code:"NAV-01",title:"Scenario navigation",status:"NOT_RUN",version:1};
  let fee={id:recordId,code:"listing_fee",name:"Local listing fee",version:1,versions:[{id:recordId,version_number:1,status:"draft",basis:"fixed",amount_minor:1500,currency:"EUR",tax_code:"standard",payer_role:"seller",trigger:"manual",due_days:14,created_by:2,example:null}]};
  let modelRoute={version:1,primary_model:"model-a",proposed_model:null,definition:{prompt_version:"v1"},prompt_version:"v1",enabled:true,max_output_tokens:1000,max_input_bytes:4096,timeout_seconds:20,reserve_usd_minor:10,input_usd_minor_per_million:1,output_usd_minor_per_million:1,retries:0,review_threshold:0.8};
  const version={id:recordId,template_id:recordId,version_number:1,status:"draft",source_reference:"Approved legal text",sha256:"abc",required_signer_roles:["buyer","seller"],signature_policy:{order:"sequential",authentication_level:"email",four_eyes:true,expires_days:30},variables:[],document:[{type:"paragraph",text:"Contract text"}],layout:{},read_only:true};
  await page.route("**/api/v1/**",async route=>{
    const req=route.request(),path=new URL(req.url()).pathname.slice(7),body=req.method()==="GET"?null:req.postDataJSON();
    let data:any;
    if(path==="/contract-templates")data=req.method()==="POST"?{id:recordId,...body}:[{id:recordId,title:"Approved sales template",type:"sale_agreement",locale:"nl-NL",status:"active",version:1,active_version_id:recordId}];
    else if(path===`/contract-templates/${recordId}/versions`)data=req.method()==="POST"?version:[version];
    else if(path===`/contract-template-versions/${recordId}`)data=version;
    else if(path==="/contract-variable-catalog")data=[];
    else if(path==="/locations")data=[{id:recordId,name:"Test marina"}];
    else if(path==="/resources")data=[resource];
    else if(path===`/resources/${recordId}`){resource={...resource,...body,version:2};data=resource;}
    else if(path==="/location-spaces")data=[{id:recordId,code:"A-01",kind:"berth",status:"available",yacht_id:null,version:1}];
    else if(path==="/payments")data=[{id:recordId,payment_id:"tr_local_test",status:"paid",amount_minor:5000,currency:"EUR"}];
    else if(path===`/payments/${recordId}`)data={id:recordId,payment_id:"tr_local_test",intent_id:recordId,status:"paid",amount_minor:5000,currency:"EUR",settlement_minor:5000};
    else if(path===`/payments/${recordId}/refunds`)data=[];
    else if(path===`/payment-intents/${recordId}`)data={id:recordId,invoice_id:recordId};
    else if(path==="/fee-rules")data=req.method()==="POST"?fee:[fee];
    else if(path===`/fee-rules/${recordId}`){fee={...fee,...body,version:2};data=fee;}
    else if(path==="/reconciliations")data=req.method()==="POST"?{id:recordId}:[{id:recordId,connection_ref:"local-account",period_from:"2026-11-01",period_to:"2026-11-26",status:"completed",exception_count:0}];
    else if(path==="/payment-connections")data=[{ref:"local-account",mode:"test",status:"active"}];
    else if(path===`/reconciliations/${recordId}/exceptions`)data=[];
    else if(path==="/admin/ai/task-registry")data=[{task_code:"listing.summary",enabled:true,executable:true,proposed_model:"model-a",route:null}];
    else if(path==="/admin/ai/models")data=[{model_id:"model-a",proposed:false,latest_eval:null}];
    else if(path==="/admin/ai/tasks/listing.summary"){if(body)modelRoute={...modelRoute,...body,version:2};data=modelRoute;}
    else if(path==="/admin/ai/budgets")data={version:1,limit_usd_minor:2000,spent_usd_minor:20,reserved_usd_minor:0,alert_pct:80,action:"pause"};
    else if(path==="/office/brief")data={date:"2026-11-26",narrative:null,summary:{total:1,due_today:0,overdue:0,tomorrow_visits:0,unassigned:1}};
    else if(path==="/office/actions")data=[{id:"incident:"+recordId,kind:"incident",title:"Local incident",entity:{type:"incident",id:recordId},priority:"high",due_at:null,evidence_count:0,ai_run_id:null,approval_required:false,state_version:1,status:"open",assignee_id:null,snoozed_until:null}];
    else if(path==="/organizations")data=[{id:recordId,name:"Local company"}];
    else if(path==="/feed-connections")data=req.method()==="POST"?{id:recordId}:[{id:recordId,organization_id:recordId,partner:"boat24",account_ref:"local-account",account_name:"Local company account",format:"nautix",schema_version:"1.4",status:"disabled",version:1,active_snapshot_id:null}];
    else if(path===`/feed-connections/${recordId}/profile`)data={version:1,destination_key:"boat24",evidence_ref:"local-evidence",credentials_ref:null,verification_sla_hours:24,sold_behavior:"exclude",approved_at:null,independent_reviewer:false};
    else if(path==="/listings")data=[{id:recordId,title:"Local yacht listing",status:"published"},{id:"01KAZ000000000000000000052",title:"Second yacht listing",status:"published"}];
    else if(path===`/listings/${recordId}/feed-selections`)data=[{connection_id:recordId,partner:"boat24",format:"nautix",schema_version:"1.4",status:"configured",connection_version:1,enabled:false,category:"yacht",sale_class:"used",selection_version:1}];
    else if(path==="/permissions")data={modules:{yachts:[{key:"yachts.view",action:"view",risk:"low",is_assignable:true,allowed_scopes:["platform"]}]}};
    else if(path==="/roles")data=[{id:recordId,name:"Inspection role",key:"inspection",status:"active",version:1}];
    else if(path==="/admin/qa/scenarios")data=[scenario];
    else if(path===`/admin/qa/scenarios/${recordId}`){scenario={...scenario,...body,version:2};data=scenario;}
    else return route.fallback();
    return route.fulfill({json:{data,meta:{last_page:1}}});
  });
}

test.beforeEach(async({page})=>{
  capabilities=[...caps];failure=0;
  form={id:recordId,key:"inspection",name:"Inspection form",purpose:"general",target_type:"user",status:"draft",version:1};
  workflow={id:recordId,key:"inspection",name:"Inspection workflow",purpose:"onboarding",target_role_group:"buyer",status:"draft",version:1};
  await page.route("**/api/v1/**",async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname.slice(7),body=req.method()==="GET"?null:req.postDataJSON();
    if(path==="/me")return route.fulfill({json:{data:{id:"1",display_name:"Local QA",email:"qa@example.test",email_verified:true,status:"active",roles:[{key:"super_admin",scope_type:"platform",scope_id:null}],active_context:{scope_type:"platform",scope_id:null},capabilities,readiness:{},navigation:[],permission_version:1,portals:[{key:"super_admin",scopes:[{scope_type:"platform",scope_id:null}],menu:[{key:"users"},{key:"forms"},{key:"yachts"},{key:"offers"},{key:"calendar"},{key:"inbox"}]}]}}});
    if(path==="/auth/csrf")return route.fulfill({json:{data:null},headers:{"Set-Cookie":"XSRF-TOKEN=test-token; Path=/; SameSite=Lax"}});
    if(failure && path.startsWith("/forms"))return route.fulfill({status:failure,json:{error:{code:"TEST_FAILURE",message:"Backend rejected this request",details:{reason:["A reason is required"]}}}});
    let data:any=[];
    if(path==="/bootstrap")data={brand:{}};
    else if(path==="/analytics/consent")data={consent_token:null,version:1};
    else if(path==="/forms" && req.method()==="POST"){form={...form,...body};data=form;}
    else if(path==="/forms")data=[form];
    else if(path===`/forms/${recordId}`){if(body)form={...form,version:form.version+1};data=form;}
    else if(path==="/workflows")data=[workflow];
    else if(path===`/workflows/${recordId}`){if(body)workflow={...workflow,name:body.name??workflow.name,version:workflow.version+1};data=workflow;}
    else if(path==="/email-templates")data=[{...workflow,name:"Inspection email"}];
    else if(path===`/email-templates/${recordId}`)data={...workflow,name:"Inspection email"};
    else if(path===`/content/${recordId}`)data={id:recordId,type:"page",key:"inspection_page",path:"/inspection",status:"active",version:1,scope_type:"platform",scope_id:null,draft:{fields:{"hero.title":"Inspection page","hero.description":"Saved draft text"},seo:{},locale:"nl",revision_id:recordId},publications:[]};
    else if(path===`/media/${recordId}`)data={id:recordId,filename:"inspection.webp",status:"ready",visibility:"private",bytes:1200,version:1,purpose:"cms_image",scope_type:"platform",scope_id:null,alt_text:{},tags:[],variants:[]};
    else if(path===`/roles/${recordId}`)data={id:recordId,name:"Inspection role",key:"inspection",status:"active",version:1,is_system_template:false,allowed_scope_types:["platform"]};
    else if(path===`/users/${recordId}`)data={id:recordId,name:"Inspection user",email:"inspection@example.test",status:"active",assignments:[]};
    else if(path==="/calendar/events")data={events:[]};
    else if(path==="/conversations")data=[];
    else if(path==="/dashboard/cases")data={open_cases:0,open_offers:0};
    return route.fulfill({json:{data,meta:{last_page:1}}});
  });
});

test("role-specific portal menus retain exactly five primary tabs",async({page},info)=>{
  await go(page,"/admin");
  const nav=page.getByRole("navigation",{name:"Hoofdnavigatie"});
  await expect(page.locator(".admin-topbar-brand>a")).toHaveAttribute("aria-label",new RegExp(process.env.NAVIGATION_TEST_BRAND??"nauticsecure","i"));
  await expect(nav.getByRole("link")).toHaveText(["Overzicht","Jachten","Verkoop","Planning","Berichten"]);
  await expect(page.locator(".admin-sidebar")).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  await page.screenshot({path:info.outputPath("administration.png"),fullPage:true});
});

test("specialized legal template create uses a dedicated new route",async({page})=>{
  await specialized(page);await go(page,"/admin/contracts/templates/new");await page.getByLabel("Titel",{exact:true}).fill("Local legal template");
  const request=page.waitForRequest(r=>r.method()==="POST"&&new URL(r.url()).pathname==="/api/v1/contract-templates");await page.getByRole("button",{name:"Sjabloon aanmaken"}).click();
  expect((await request).postDataJSON()).toMatchObject({title:"Local legal template"});await expect(page).toHaveURL(new RegExp(`/contracts/templates/${recordId}$`));
});
test("specialized legal version detail and revision survive refresh",async({page})=>{
  await specialized(page);const base=`/admin/contracts/templates/${recordId}/versions/${recordId}`;await go(page,base);await expect(page.getByLabel("Juridische bronverwijzing")).toBeDisabled();
  await page.getByRole("button",{name:"Herzien als nieuw concept"}).click();await expect(page).toHaveURL(new RegExp(base+"/edit$"));await page.reload();await expect(page.getByLabel("Juridische bronverwijzing")).toHaveValue("Approved legal text");await expect(page.getByLabel("Juridische bronverwijzing")).toBeEnabled();
});
test("specialized harbor capacity saves from its edit route",async({page})=>{
  await specialized(page);const base=`/yachts/harbors/${recordId}/resources/${recordId}`;await go(page,base+"/edit");await page.getByLabel("Capaciteit wijzigen").fill("3");
  const request=page.waitForRequest(r=>r.method()==="PATCH"&&new URL(r.url()).pathname===`/api/v1/resources/${recordId}`);await page.getByRole("button",{name:"Opslaan",exact:true}).click();expect((await request).postDataJSON()).toMatchObject({capacity:3});await expect(page).toHaveURL(new RegExp(base+"$"));await page.reload();await expect(page.getByText("equipment · Capaciteit: 3")).toBeVisible();
});
test("specialized payment detail separates refund editing",async({page})=>{
  await specialized(page);const base=`/admin/finance/payments/${recordId}`;await go(page,base);await expect(page.getByText("tr_local_test",{exact:true})).toBeVisible();await expect(page.getByLabel("Terug te betalen bedrag (centen)")).toHaveCount(0);
  await page.getByRole("link",{name:"Bewerken",exact:true}).click();await expect(page).toHaveURL(new RegExp(base+"/edit$"));await page.reload();await expect(page.getByLabel("Terug te betalen bedrag (centen)")).toBeVisible();
});
test("specialized permission matrix has distinct detail and edit pages",async({page},info)=>{
  await specialized(page);const base=`/admin/roles-permissions/matrix/${recordId}`;await go(page,base);await expect(page.getByRole("checkbox",{name:"yachts.view: platform"})).toBeDisabled();await page.getByRole("link",{name:"Bewerken",exact:true}).click();await expect(page).toHaveURL(new RegExp(base+"/edit$"));await page.reload();await expect(page.getByRole("checkbox",{name:"yachts.view: platform"})).toBeEnabled();await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);await page.screenshot({path:info.outputPath("permission-matrix.png"),fullPage:true});
});
test("specialized assignment create restores user and role from URL",async({page})=>{
  await specialized(page);await go(page,`/admin/roles-permissions/assignments/new?user_id=${recordId}&role_id=${recordId}`);await expect(page.getByText("Toekennen aan Inspection user")).toBeVisible();await page.reload();await expect(page.getByText("Toekennen aan Inspection user")).toBeVisible();await expect(page.locator("dialog[open]")).toHaveCount(0);
});
test("specialized QA scenario edit saves to existing API",async({page})=>{
  await specialized(page);const base=`/admin/ops/quality/scenarios/${recordId}`;await go(page,base+"/edit");await page.getByLabel("Eigenaar",{exact:true}).fill("Local QA");const request=page.waitForRequest(r=>r.method()==="PATCH"&&new URL(r.url()).pathname===`/api/v1/admin/qa/scenarios/${recordId}`);await page.getByRole("button",{name:"Resultaat opslaan"}).click();expect((await request).postDataJSON()).toMatchObject({owner:"Local QA"});await expect(page).toHaveURL(new RegExp(base+"$"));await page.reload();await expect(page.getByText("Local QA",{exact:true}).last()).toBeVisible();
});
test("auxiliary fee-rule revision uses its own edit page",async({page})=>{
  await specialized(page);const base=`/admin/finance/rules/${recordId}`;await go(page,base);await expect(page.getByRole("link",{name:"Local listing fee",exact:true})).toBeVisible();await page.getByRole("button",{name:"Herzien als concept",exact:true}).click();await expect(page).toHaveURL(new RegExp(base+"/edit$"));await page.reload();await expect(page.getByLabel("Naam",{exact:true})).toHaveValue("Local listing fee");await page.getByLabel("Naam",{exact:true}).fill("Revised fee");const request=page.waitForRequest(r=>r.method()==="PATCH"&&new URL(r.url()).pathname===`/api/v1/fee-rules/${recordId}`);await page.getByRole("button",{name:"Concept opslaan voor goedkeuring"}).click();expect((await request).postDataJSON()).toMatchObject({name:"Revised fee"});await expect(page).toHaveURL(new RegExp(base+"$"));
});
test("auxiliary reconciliation create opens saved run details",async({page})=>{
  await specialized(page);await go(page,"/admin/finance/reconciliation/new");await page.getByRole("combobox",{name:"Account",exact:true}).selectOption("local-account");const request=page.waitForRequest(r=>r.method()==="POST"&&new URL(r.url()).pathname==="/api/v1/reconciliations");await page.getByRole("button",{name:"Reconciliatie starten"}).click();expect((await request).postDataJSON()).toMatchObject({connection_ref:"local-account"});await expect(page).toHaveURL(new RegExp(`/reconciliation/${recordId}$`));await page.reload();await expect(page.getByText("Geen afwijkingen vastgelegd.",{exact:true})).toBeVisible();
});
test("auxiliary model-routing settings use detail and edit URLs",async({page})=>{
  await specialized(page);const base="/admin/ai/routes/listing.summary";await go(page,base);await expect(page.getByLabel("Promptversie",{exact:true})).toBeDisabled();await page.getByRole("link",{name:"Bewerken",exact:true}).click();await expect(page).toHaveURL(new RegExp(base+"/edit$"));await page.reload();await expect(page.getByLabel("Promptversie",{exact:true})).toHaveValue("v1");await page.getByLabel("Promptversie",{exact:true}).fill("v2");const request=page.waitForRequest(r=>r.method()==="PATCH"&&new URL(r.url()).pathname==="/api/v1/admin/ai/tasks/listing.summary");await page.getByRole("button",{name:"Route opslaan",exact:true}).click();expect((await request).postDataJSON()).toMatchObject({prompt_version:"v2"});await expect(page).toHaveURL(new RegExp(base+"$"));
});
test("auxiliary budget editing survives refresh",async({page})=>{
  await specialized(page);const base="/admin/ai/budgets/deployment";await go(page,base);await expect(page.getByLabel("Limiet (USD-cent)")).toBeDisabled();await page.getByRole("link",{name:"Bewerken",exact:true}).click();await expect(page).toHaveURL(new RegExp(base+"/edit$"));await page.reload();await expect(page.getByLabel("Limiet (USD-cent)")).toBeEnabled();await expect(page.getByLabel("Limiet (USD-cent)")).toHaveValue("2000");
});
test("invoice list has a stable URL and separate create page",async({page})=>{
  await go(page,"/admin/finance/invoices");await expect(page.getByText("Geen facturen gevonden met deze filters.",{exact:true})).toBeVisible();await page.reload();await expect(page.getByText("Geen facturen gevonden met deze filters.",{exact:true})).toBeVisible();await page.getByRole("link",{name:"Factuur voorbereiden",exact:true}).click();await expect(page).toHaveURL(/\/finance\/invoices\/new$/);await expect(page.getByLabel("Goedgekeurde tariefcodes (komma-gescheiden)")).toBeVisible();
});
test("finance tabs warn before leaving an unsaved invoice",async({page})=>{
  await specialized(page);await go(page,"/admin/finance/invoices/new");await page.getByLabel("Goedgekeurde tariefcodes (komma-gescheiden)").fill("listing_fee");page.once("dialog",dialog=>dialog.dismiss());await page.getByRole("button",{name:"Betalingen",exact:true}).click();await expect(page).toHaveURL(/\/finance\/invoices\/new$/);await expect(page.getByLabel("Goedgekeurde tariefcodes (komma-gescheiden)")).toHaveValue("listing_fee");
});
test("read-only payment and matrix roles have no Edit link",async({page})=>{
  await specialized(page);capabilities=capabilities.filter(cap=>!["payments.refund","roles.update"].includes(cap));await go(page,`/admin/finance/payments/${recordId}`);await expect(page.getByText("tr_local_test",{exact:true})).toBeVisible();await expect(page.getByRole("link",{name:"Bewerken",exact:true})).toHaveCount(0);await go(page,`/admin/roles-permissions/matrix/${recordId}`);await expect(page.getByRole("checkbox",{name:"yachts.view: platform"})).toBeDisabled();await expect(page.getByRole("link",{name:"Bewerken",exact:true})).toHaveCount(0);
});
test("operational AI Office work items use full detail and edit routes",async({page})=>{
  await specialized(page);const base=`/admin/office/actions/incident%3A${recordId}`;await go(page,base);await expect(page.getByRole("heading",{name:"Local incident",exact:true})).toBeVisible();await expect(page.getByRole("button",{name:"Aan mij toewijzen",exact:true})).toBeDisabled();await page.getByRole("link",{name:"Bewerken",exact:true}).click();await expect(page).toHaveURL(new RegExp(base+"/edit$"));await page.reload();await expect(page.getByRole("button",{name:"Aan mij toewijzen",exact:true})).toBeEnabled();const request=page.waitForRequest(r=>r.method()==="PATCH"&&new URL(r.url()).pathname.includes("/office/actions/incident%3A"));await page.getByRole("button",{name:"Aan mij toewijzen",exact:true}).click();expect((await request).postDataJSON()).toMatchObject({assignee_id:1});
});
test("operational feed creation has a dedicated API-backed new page",async({page})=>{
  await specialized(page);await go(page,`/admin/ops/integrations/feeds/new?feed_company=${recordId}`);await page.getByLabel("Destination platform key",{exact:true}).fill("boat24");await page.getByLabel("Public account name",{exact:true}).fill("Local company account");await page.getByLabel("Company / office account reference",{exact:true}).fill("local-account");const request=page.waitForRequest(r=>r.method()==="POST"&&new URL(r.url()).pathname==="/api/v1/feed-connections");await page.getByRole("button",{name:"Create connection",exact:true}).click();expect((await request).postDataJSON()).toMatchObject({organization_id:recordId,partner:"boat24"});await expect(page.getByRole("status").filter({hasText:"Verbinding opgeslagen."})).toBeVisible();
});
test("operational feed detail preserves company context and separates editing",async({page})=>{
  await specialized(page);const base=`/admin/ops/integrations/feeds/${recordId}`;await go(page,base+`?feed_company=${recordId}&feed_page=1`);await expect(page.getByLabel("Account verification evidence reference",{exact:true})).toBeDisabled();await page.getByRole("link",{name:"Bewerken",exact:true}).click();await expect(page).toHaveURL(new RegExp(base+"/edit\\?feed_company="+recordId));await page.reload();await expect(page.getByLabel("Account verification evidence reference",{exact:true})).toBeEnabled();await expect(page.getByLabel("Account verification evidence reference",{exact:true})).toHaveValue("local-evidence");await expect(page.locator("dialog[open]")).toHaveCount(0);
});
test("operational yacht feed mappings have an edit route and unsaved warning",async({page})=>{
  await specialized(page);const base=`/yachts/${recordId}/feeds`;await go(page,base);await expect(page.getByText("Mapping instellen",{exact:true})).toHaveCount(0);await page.getByRole("link",{name:"Feeds bewerken",exact:true}).click();await expect(page).toHaveURL(new RegExp(base+"/edit$"));await page.reload();await page.getByText("Mapping instellen",{exact:true}).click();await page.getByLabel("Categoriecode",{exact:true}).fill("motor-yacht");page.once("dialog",dialog=>dialog.dismiss());await page.getByRole("link",{name:"Annuleren",exact:true}).click();await expect(page).toHaveURL(new RegExp(base+"/edit$"));const request=page.waitForRequest(r=>r.method()==="PUT"&&new URL(r.url()).pathname===`/api/v1/listings/${recordId}/feed-selections/${recordId}`);await page.getByRole("button",{name:"Mapping opslaan",exact:true}).click();expect((await request).postDataJSON()).toMatchObject({category:"motor-yacht",enabled:false});
});
test("operational yacht feed listing context survives refresh and Edit",async({page})=>{
  await specialized(page);const second="01KAZ000000000000000000052";await go(page,`/yachts/${recordId}/feeds`);await page.getByRole("combobox",{name:"Advertentie",exact:true}).selectOption(second);await expect(page).toHaveURL(new RegExp("listing="+second));await page.reload();await expect(page.getByRole("combobox",{name:"Advertentie",exact:true})).toHaveValue(second);await page.getByRole("link",{name:"Feeds bewerken",exact:true}).click();await expect(page).toHaveURL(new RegExp("/feeds/edit\\?listing="+second));await page.reload();await expect(page.getByRole("combobox",{name:"Advertentie",exact:true})).toHaveValue(second);await expect(page.getByRole("combobox",{name:"Advertentie",exact:true})).toBeDisabled();
});
test("administration shows searchable module descriptions",async({page})=>{
  await go(page,"/admin");await page.getByLabel("Zoek een beheeronderdeel").fill("Formulieren");
  await expect(page.getByRole("link",{name:/Formulieren Dynamische formulieren/})).toBeVisible();
});
test("video studio remains accessible outside primary navigation",async({page})=>{
  await go(page,"/admin");await expect(page.getByRole("link",{name:/AI Video Studio Jachtvideo/})).toHaveAttribute("href","/nl/dashboard/video-studio");
});
test("global search hides tools without permission",async({page})=>{
  capabilities=["yachts.view"];await go(page,"/admin");await page.getByRole("button",{name:"Onderdelen zoeken",exact:true}).click();
  await page.getByLabel("Zoek een onderdeel").fill("Gebruikers");
  await expect(page.getByRole("navigation",{name:"Zoekresultaten"}).getByRole("link")).toHaveCount(0);
});
test("search closes with Escape and returns focus",async({page})=>{
  await go(page,"/admin");const trigger=page.getByRole("button",{name:"Onderdelen zoeken",exact:true});await trigger.click();
  await page.getByLabel("Zoek een onderdeel").press("Escape");await expect(trigger).toBeFocused();await expect(trigger).toHaveAttribute("aria-expanded","false");
});
test("language selection remains available on mobile",async({page})=>{
  await go(page,"/admin");await page.getByRole("button",{name:"Taal kiezen"}).click();await expect(page.getByRole("link",{name:"English",exact:true})).toBeVisible();
});
for(const [resource,text] of [["forms","Inspection form"],["workflows","Inspection workflow"],["email-templates","Inspection email"],["content","Inspection page"],["media","inspection.webp"],["roles-permissions","Inspection role"],["users","Inspection user"]]) {
  test(`${resource} detail deep link survives refresh`,async({page})=>{
    await go(page,`/admin/${resource}/${recordId}`);await expect(page.getByText(text,{exact:true}).first()).toBeVisible();
    await page.reload();await expect(page.getByText(text,{exact:true}).first()).toBeVisible();await expect(page.locator("dialog[open]")).toHaveCount(0);
  });
}
test("form create submits existing API and opens a record URL",async({page})=>{
  await go(page,"/admin/forms/new");await page.getByLabel("Formuliernaam",{exact:true}).fill("Created form");await page.getByLabel("Formuliersleutel",{exact:true}).fill("created_form");await page.getByLabel("Reden van wijziging",{exact:true}).fill("Local contract test");
  const request=page.waitForRequest(r=>r.method()==="POST" && new URL(r.url()).pathname==="/api/v1/forms");await page.getByRole("button",{name:"Aanmaken",exact:true}).click();
  expect((await request).postDataJSON()).toMatchObject({name:"Created form",key:"created_form"});await expect(page).toHaveURL(new RegExp(`/admin/forms/${recordId}$`));
  await page.reload();await expect(page.getByText("Created form",{exact:true}).first()).toBeVisible();
});
test("form edits warn before Cancel and preserve input when dismissed",async({page})=>{
  await go(page,`/admin/forms/${recordId}/edit`);await page.getByLabel("Reden van wijziging",{exact:true}).fill("Unsaved reason");
  page.once("dialog",dialog=>dialog.dismiss());await page.getByRole("link",{name:"Annuleren",exact:true}).click();await expect(page.getByLabel("Reden van wijziging",{exact:true})).toHaveValue("Unsaved reason");
});
test("form validation renders server field errors",async({page})=>{
  await go(page,`/admin/forms/${recordId}/edit`);await page.getByLabel("Reden van wijziging",{exact:true}).fill("Validation check");failure=422;await page.getByRole("button",{name:"Concept opslaan",exact:true}).click();await expect(page.locator('[data-field-error="reason"]')).toContainText("A reason is required");
});
for(const status of [403,404,500])test(`form detail handles API ${status}`,async({page})=>{
  failure=status;await go(page,`/admin/forms/${recordId}`);await expect(page.getByRole("alert").filter({hasText:status>=500?"De server is tijdelijk niet bereikbaar":"Backend rejected this request"})).toBeVisible();
});
test("form archive requires destructive confirmation",async({page})=>{
  await go(page,`/admin/forms/${recordId}/edit`);await page.getByRole("combobox",{name:"Actie",exact:true}).selectOption("archive");await page.getByLabel("Reden van wijziging",{exact:true}).fill("Archive test");
  let called=false;page.on("request",r=>{if(r.url().endsWith("/archive"))called=true;});page.once("dialog",dialog=>dialog.dismiss());await page.getByRole("button",{name:"Archiveren",exact:true}).click();expect(called).toBe(false);
});
test("workflow edit preloads existing record and warns on exit",async({page})=>{
  await go(page,`/admin/workflows/${recordId}/edit`);await expect(page.getByLabel("Naam",{exact:true})).toHaveValue("Inspection workflow");await page.getByLabel("Naam",{exact:true}).fill("Unsaved workflow");
  page.once("dialog",dialog=>dialog.dismiss());await page.getByRole("link",{name:"Annuleren",exact:true}).click();await expect(page.getByLabel("Naam",{exact:true})).toHaveValue("Unsaved workflow");
});
test("workflow detail is read only and links to separate edit page",async({page})=>{
  await go(page,`/admin/workflows/${recordId}`);await expect(page.getByLabel("Naam",{exact:true})).toBeDisabled();await page.getByRole("link",{name:"Bewerken",exact:true}).click();await expect(page.getByLabel("Naam",{exact:true})).toBeEnabled();
});
test("CMS new record has a dedicated full page form",async({page})=>{
  await go(page,"/admin/content/new");await expect(page.getByLabel("Paginakop",{exact:true})).toBeVisible();await expect(page.getByLabel("Sleutel",{exact:true})).toBeVisible();await expect(page.locator("dialog[open]")).toHaveCount(0);
});
test("media upload has a dedicated full page form",async({page})=>{
  await go(page,"/admin/media/new");await expect(page.getByLabel("Bestand (JPEG, PNG, WebP)")).toBeVisible();await expect(page.getByRole("button",{name:"Uploaden",exact:true})).toBeDisabled();
});
test("roles create has a full page required field form",async({page})=>{
  await go(page,"/admin/roles-permissions/new");await expect(page.getByLabel("Technische sleutel",{exact:true})).toBeVisible();await expect(page.getByLabel("Weergavenaam",{exact:true})).toHaveAttribute("required","");
});
test("legacy administration record bookmarks migrate without losing context",async({page})=>{
  await go(page,`/admin?section=forms/${recordId}/edit&location_id=${recordId}#record`);await expect(page).toHaveURL(new RegExp(`/admin/forms/${recordId}/edit\\?location_id=${recordId}#record$`));await expect(page.getByLabel("Reden van wijziging",{exact:true})).toBeVisible();
});

async function kycFixture(page:Page){
  capabilities.push("kyc.review");
  await page.route(`**/api/v1/kyc/reviews/${recordId}`,route=>route.fulfill({json:{data:{submission_id:recordId,role_key:"buyer",status:"under_review",version:1,reviewer_id:"1",answers:[],evidence:[],reviews:[]}}}));
}
test("KYC review detail and decision use separate full pages",async({page})=>{
  await kycFixture(page);await go(page,`/admin/forms/reviews/${recordId}`);await expect(page.getByRole("heading",{name:"Beoordelingsdetails",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Besluit vastleggen"})).toHaveCount(0);await page.getByRole("link",{name:"Bewerken",exact:true}).click();
  await expect(page).toHaveURL(new RegExp(`/forms/reviews/${recordId}/edit$`));await expect(page.getByRole("button",{name:"Besluit vastleggen",exact:true})).toBeVisible();await expect(page.locator("dialog[open]")).toHaveCount(0);
});
test("legacy KYC submission bookmarks resolve to the record page",async({page})=>{
  await kycFixture(page);await go(page,`/admin?section=forms/reviews&submission=${recordId}`);await expect(page).toHaveURL(new RegExp(`/forms/reviews/${recordId}$`));await expect(page.getByRole("heading",{name:"Beoordelingsdetails",exact:true})).toBeVisible();
});

test("legacy KYC redirect preserves Back and Forward",async({page})=>{
  await kycFixture(page);await go(page,"/admin");await expect(page.getByLabel("Zoek een beheeronderdeel")).toBeVisible();
  await go(page,`/admin?section=forms/reviews&submission=${recordId}`);await expect(page).toHaveURL(new RegExp(`/forms/reviews/${recordId}$`));
  await page.goBack();await expect(page).toHaveURL(/\/nl\/dashboard\/admin$/);await expect(page.getByLabel("Zoek een beheeronderdeel")).toBeVisible();
  await page.goForward();await expect(page).toHaveURL(new RegExp(`/forms/reviews/${recordId}$`));await expect(page.getByRole("heading",{name:"Beoordelingsdetails",exact:true})).toBeVisible();
});

test("CMS metadata changes warn before leaving a new record",async({page})=>{
  await go(page,"/admin/content/new");await page.getByLabel("Sleutel",{exact:true}).fill("unsaved_metadata");
  page.once("dialog",dialog=>dialog.dismiss());await page.getByRole("link",{name:"Annuleren",exact:true}).click();
  await expect(page.getByLabel("Sleutel",{exact:true})).toHaveValue("unsaved_metadata");await expect(page).toHaveURL(/\/admin\/content\/new$/);
});

test("profile logout uses the existing session endpoint and login layout",async({page},info)=>{
  await go(page,"/admin");await page.getByRole("button",{name:"Account",exact:true}).click();
  const logout=page.waitForRequest(request=>new URL(request.url()).pathname==="/api/v1/auth/logout");
  await page.getByRole("button",{name:"Uitloggen",exact:true}).click();expect((await logout).method()).toBe("POST");
  await expect(page).toHaveURL(/\/nl\/login$/);await page.getByRole("button",{name:"Optioneel weigeren",exact:true}).click();
  await expect(page.getByLabel("E-mail",{exact:true})).toBeVisible();await expect(page.getByLabel("Wachtwoord",{exact:true})).toHaveAttribute("type","password");
  await page.screenshot({path:info.outputPath("login-layout.png"),fullPage:true});
});
