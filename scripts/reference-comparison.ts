import {mkdir,writeFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import type {Page,TestInfo} from "@playwright/test";
import {expect} from "@playwright/test";

const references:Record<string,[string,string]>={
  "yacht-create":["/jachten/nieuw","Direct create-form reference"],
  "yacht-detail":["/jachten/0","Direct yacht-detail reference; API insights retained"],
  "yacht-edit":["/jachten/0/bewerken","Direct edit-form reference; full production fields retained"],
  "yacht-media":["/jachten/0","Yacht-detail pattern; sample has no media editor"],
  "yacht-feeds":["/jachten/0","Yacht-detail pattern; sample has no feed editor"],
  "offer-list":["/verkoop/biedingen","Direct offer-list reference"],
  "offer-detail":["/verkoop/biedingen/101","Direct offer-detail reference; API history retained"],
  "offer-edit":["/verkoop/biedingen/101/bewerken","Direct offer-form reference; supported API actions retained"],
  "offer-create":["/verkoop/biedingen/nieuw","Direct create-form reference; case relationship retained"],
  "sales-dossier":["/verkoop/biedingen/101","Offer-detail layout pattern; sample has no sales-case editor"],
  "task-create":["/jachten/nieuw","Shared form pattern; sample has no task form"],
  "task-detail":["/verkoop/biedingen/101","Shared detail pattern; sample has no task detail"],
  "task-edit":["/jachten/0/bewerken","Shared edit-form pattern; sample has no task editor"],
  "appointment-create":["/jachten/nieuw","Shared form pattern; sample has no booking form"],
  "appointment-detail":["/verkoop/biedingen/101","Shared detail pattern; sample has no appointment detail"],
  "appointment-edit":["/verkoop/biedingen/101/bewerken","Shared edit-form pattern; sample has no rescheduling form"],
  messages:["/berichten","Direct inbox reference"],account:["/beheer/account","Direct account reference"],
  security:["/beheer/account","Account pattern; sample has no security form"],
  "admin-users":["/beheer/users","Shared administration pattern; sample contains a concept panel"],
  "admin-forms":["/beheer/forms","Shared administration pattern; production editor retained"],
  "admin-roles":["/beheer/roles-permissions","Shared administration pattern; production permissions retained"],
  "admin-finance":["/beheer/finance","Shared administration pattern; production finance retained"],
  "admin-contracts":["/beheer/contracts","Shared administration pattern; production contract editor retained"],
  "cms-content":["/beheer/content","Shared administration pattern; production CMS retained"],
  "cms-media":["/beheer/media","Shared administration pattern; production media editor retained"],
};

export async function captureReferenceComparison(page:Page,info:TestInfo,name:string){
  const mapping=references[name];if(!mapping)throw Error("Missing reference mapping: "+name);
  const folder=`test-results/reference-comparison-${process.env.NAVIGATION_COMPARE_PHASE??"after"}/${info.project.name}/${name}`;
  await mkdir(folder,{recursive:true});
  await page.screenshot({path:folder+"/app.png",fullPage:true});
  const sample=await page.context().newPage();
  await sample.goto(pathToFileURL("C:/Users/Sakhawat Kamran/Downloads/NS2_Frontend_Design_Template/index.html").href+"#"+mapping[0]);
  // Exclude only the concept-demo ribbon so both content shells start below the 84px header.
  await sample.addStyleTag({content:".demo-ribbon{display:none!important}"});
  await sample.evaluate(()=>document.fonts.ready);
  await sample.screenshot({path:folder+"/reference.png",fullPage:true});
  const inspect=async(target:Page,selectors:Record<string,string>)=>target.evaluate(selectors=>Object.fromEntries(Object.entries(selectors).map(([key,selector])=>{
    const el=document.querySelector(selector);if(!el)return [key,null];const css=getComputedStyle(el),rect=el.getBoundingClientRect();
    return [key,{x:rect.x,y:rect.y,width:rect.width,height:rect.height,fontSize:css.fontSize,fontWeight:css.fontWeight,lineHeight:css.lineHeight,padding:css.padding,borderRadius:css.borderRadius,gap:css.gap}];
  })),selectors);
  const actual=await inspect(page,{shell:".admin-workspace",heading:".admin-workspace h1",actions:".ns-head-actions",button:".ns-head-actions .ns-button",card:".admin-workspace .ns-card,.admin-workspace .workspace-panel",formCard:".ns-form-card",detailCard:".ns-detail-main",field:".admin-workspace input:not([type=checkbox]):not([type=radio])",label:".admin-workspace label",form:".ns-form-grid"});
  actual.card=actual.formCard??actual.detailCard??actual.card;
  const reference=await inspect(sample,{shell:"main",heading:"main h1",actions:".head-actions",button:".head-actions .btn",card:"main .card",field:"main .input",label:"main .form-row label",form:"main .form-grid"});
  await writeFile(folder+"/measurements.json",JSON.stringify({name,viewport:info.project.use.viewport,referenceRoute:mapping[0],relationship:mapping[1],normalization:"Concept demo ribbon hidden; content, fonts and geometry otherwise unchanged",actual,reference},null,2));
  await sample.close();
  expect(actual.shell?.width,"Reference content width").toBe(reference.shell?.width);
  expect(actual.heading?.x,"Reference heading left alignment").toBe(reference.heading?.x);
  expect(actual.heading?.fontSize,"Reference heading size").toBe(reference.heading?.fontSize);
  if(actual.button&&reference.button)expect(actual.button.height,"Reference heading button height").toBeCloseTo(reference.button.height,0);
  if(name==="yacht-create"||name==="yacht-edit"){
    expect(actual.card?.padding,"Reference form-card padding").toBe(reference.card?.padding);
    expect(actual.form?.gap,"Reference form-field gap").toBe(reference.form?.gap);
    expect(actual.field?.height,"Reference field height").toBe(reference.field?.height);
  }
}
