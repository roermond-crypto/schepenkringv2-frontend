// Disposable browser QA fixture. It never connects to a database or an external API.
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
const base="http://127.0.0.1:4402";
const uid=n=>"01KAZ0000000000000000"+String(n).padStart(6,"0");
const docId=uid(1), assetId=uid(2), secondId=uid(3), logoId=uid(4);
const png=readFileSync(new URL("../public/brand/home-hero.png",import.meta.url));
const imageUrl=n=>base+"/api/v1/public/media/"+uid(n)+"/"+"a".repeat(64);
let state;
function reset() {
  const snapshot={revision_id:uid(101),locale:"nl",fields:{"hero.title":"Koop en verkoop met zekerheid.","hero.description":"Lokale QA: onafhankelijke begeleiding voor koper en verkoper.","cta.label":"Start met kopen","cta.href":"/nl/aankopen","body.title":"Duidelijkheid bij elke stap","body.description":"Een gecontroleerd lokaal voorbeeld."},seo:{title:"NauticSecure lokale QA",description:"Geïsoleerde CMS-browsertest"}};
  const asset=(id,name,purpose,n)=>({id,filename:name,purpose,scope_type:"platform",scope_id:null,mime:"image/png",bytes:png.length,width:800,height:600,sha256:"a".repeat(64),visibility:"public",status:"ready",version:1,tags:["qa"],alt_text:{nl:name},
    variants:[{id:uid(n),recipe:{profile:"display"},format:"png",width:800,height:600,status:"ready",url:imageUrl(n)}],
    original_download_url:base+"/api/v1/media/"+id+"/original?signature=fixture",usages:{data:[],total:0,current_page:1,last_page:1}});
  state={role:"super_admin",version:1,draft:structuredClone(snapshot),live:structuredClone(snapshot),revisions:[{...snapshot,id:snapshot.revision_id,revision_no:1,author_id:"1",change_reason:"Oorspronkelijk gepubliceerd QA-voorbeeld",created_at:"2026-11-19T07:00:00Z"}],published:[snapshot.revision_id],
    assets:[asset(assetId,"qa-haven.png","cms_image",201),asset(secondId,"qa-vervanger.png","cms_image",202),asset(logoId,"qa-logo.png","brand_logo",203)],slots:[],events:[],reviews:[],batches:[],actorId:"1",conflict:false,revoke:false,scanFailure:false};
  state.assets[0].usages={data:[{id:uid(301),document_id:docId,revision_id:snapshot.revision_id,field_key:"hero.image",purpose:"cms_image",locale:"nl"}],total:1,current_page:1,last_page:1};
}
reset();
const row=()=>({id:docId,type:"page",key:"home",path:"/",scope_type:"platform",scope_id:null,status:"active",version:state.version});
const record=()=>({...row(),draft:state.draft,publications:[{locale:"nl",revision_id:state.live.revision_id,publication_id:uid(501),version:state.version}]});
const caps=["pages.view","pages.update","pages.create","pages.publish","pages.archive","media.view","media.upload","media.edit","media.archive","brand_assets.manage"];
createServer(async(req,res)=>{
  const url=new URL(req.url,base), path=url.pathname;
  const send=(data,status=200,headers={})=>res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store",...headers}).end(JSON.stringify({data,meta:{current_page:1,last_page:1,request_id:"local-task03-qa"}}));
  const fail=(code,status=403)=>res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"}).end(JSON.stringify({error:{code,message:code},meta:{request_id:"local-task03-qa"}}));
  let raw=Buffer.alloc(0);for await(const chunk of req) raw=Buffer.concat([raw,chunk]);
  let body={};try{body=JSON.parse(raw.toString());}catch{}
  if(path==="/ready")return send({ready:true});
  if(path==="/__qa/reset"&&req.method==="POST"){reset();return send({});}
  if(path==="/__qa/control"&&req.method==="POST"){Object.assign(state,body);return send({});}
  if(path==="/__qa/state")return send(state);
  if(path.startsWith("/api/v1/public/media/"))return res.writeHead(200,{"Content-Type":"image/png"}).end(png);
  const endpoint=path.replace("/api/v1","");
  if(endpoint==="/bootstrap")return send({brand:{name:"NauticSecure",logo_url:state.slots.find(s=>s.slot_key==="primary_logo")?imageUrl(203):null}});
  if(endpoint==="/public/content"){
    const locale=url.searchParams.get("locale")??"nl";
    const fallback=locale!==state.live.locale;
    return send({...state.live,translation:{requested_locale:locale,served_locale:state.live.locale,is_fallback:fallback,available_locales:[state.live.locale]},path:"/"+state.live.locale,media:[],seo:{...state.live.seo,canonical_url:base+"/"+state.live.locale,hreflang:{[state.live.locale]:base+"/"+state.live.locale}}});
  }
  if(endpoint==="/me"){
    if(state.role==="visitor")return fail("UNAUTHENTICATED",401);
    return send({id:state.actorId,display_name:"Lokale QA-beheerder",email:"qa@example.test",email_verified:true,status:"active",roles:[{key:state.role,scope_type:"platform",scope_id:null}],capabilities:state.role==="super_admin"?caps:[],readiness:{buyer:{mode:"full"},seller:{mode:"full"}},permission_version:1,active_context:{scope_type:"platform",scope_id:null},navigation:[]});
  }
  if(state.role!=="super_admin")return fail("FORBIDDEN");
  if(endpoint==="/auth/csrf")return send(null,200,{"Set-Cookie":"XSRF-TOKEN=qa-fixture; Path=/; SameSite=Lax"});
  if(["POST","PATCH","PUT"].includes(req.method)&&!endpoint.endsWith("/upload")){
    if(req.headers["x-xsrf-token"]!=="qa-fixture"||!req.headers["idempotency-key"]||(!body.change_reason&&!endpoint.includes("/reviews")))return fail("INVALID_MUTATION_HEADERS",422);
  }
  const version=(expected)=>{
    if(req.headers["if-match"]!=='"'+expected+'"'){fail("CONTENT_VERSION_CONFLICT",409);return false;}return true;
  };
  if(endpoint==="/content")return send([row()]);
  if(endpoint==="/content/reviews")return send(state.reviews.filter(r=>r.status===(url.searchParams.get("status")??"pending")));
  if(endpoint===`/content/${docId}/reviews`){
    const review={id:uid(700+state.reviews.length),document_id:docId,document_key:"home",locale:body.locale,revision_id:body.revision_id,revision_no:2,status:"pending",is_stale:false,requested_by:{id:state.actorId,name:"QA editor"},request_note:body.note};
    state.reviews.push(review);state.events.push({action:"review-submit",body});return send(review,201);
  }
  const decision=endpoint.match(/^\/content\/[^/]+\/reviews\/([^/]+)\/(approve|request-changes)$/);
  if(decision){
    const review=state.reviews.find(r=>r.id===decision[1]);if(!review)return fail("NOT_FOUND",404);
    if(review.requested_by.id===state.actorId)return fail("FOUR_EYES_REQUIRED");
    if(decision[2]==="approve"&&review.is_stale)return fail("REVIEW_STALE",409);
    review.status=decision[2]==="approve"?"approved":"changes_requested";review.decision_note=body.note;
    state.events.push({action:decision[2],body});return send(review);
  }
  if(endpoint==="/content/"+docId){
    if(req.method==="GET")return send({...record(),draft:(url.searchParams.get("locale")??"nl")===state.draft.locale?state.draft:null},200,{ETag:'"'+state.version+'"'});
    if(state.revoke)return fail("FORBIDDEN");
    if(state.conflict){state.conflict=false;state.version++;if(state.remoteFields)Object.assign(state.draft.fields,state.remoteFields);return fail("CONTENT_VERSION_CONFLICT",409);}
    if(!version(state.version))return;
    const next=body.locale===state.draft.locale?structuredClone(state.draft):{locale:body.locale,fields:{},seo:{}};
    for(const change of body.changes??[])next.fields[change.field_key]=change.value;
    next.seo={...next.seo,...body.seo};next.revision_id=uid(100+ ++state.version);
    state.draft=next;state.revisions.unshift({...next,id:next.revision_id,revision_no:state.revisions.length+1,author_id:"1",change_reason:body.change_reason,created_at:new Date().toISOString()});
    state.events.push({action:"draft",body,version:state.version});return send(record());
  }
  if(endpoint==="/content/"+docId+"/preview"){
    const revision=state.revisions.find(r=>r.id===url.searchParams.get("revision_id"));return revision?send(revision):fail("NOT_FOUND",404);
  }
  if(endpoint==="/content/"+docId+"/revisions")return send(state.revisions);
  if(endpoint==="/content/"+docId+"/publish"||endpoint==="/content/"+docId+"/rollback"){
    if(!version(state.version))return;
    const revision=state.revisions.find(r=>r.id===body.revision_id);
    if(!revision)return fail("REVISION_NOT_FOUND",404);
    if(endpoint.endsWith("/rollback")&&!state.published.includes(revision.id))return fail("NOT_PREVIOUSLY_PUBLISHED",422);
    state.live=structuredClone(revision);state.published.push(revision.id);state.version++;
    state.events.push({action:endpoint.endsWith("/rollback")?"rollback":"publish",body});return send(record());
  }
  if(endpoint==="/media"){
    const q=url.searchParams.get("q")??"",status=url.searchParams.get("status"),tag=url.searchParams.get("tag");
    return send(state.assets.filter(a=>a.filename.includes(q)&&(!status||a.status===status)&&(!tag||a.tags.includes(tag))));
  }
  if(endpoint==="/media/upload-intents"){
    const id=uid(10+state.assets.length);
    const asset={...structuredClone(state.assets[1]),id,filename:body.filename,sha256:body.sha256,bytes:body.bytes,visibility:body.visibility,purpose:body.purpose,status:"uploading",version:1,variants:[],usages:{data:[],total:0,current_page:1,last_page:1},
      upload_url:base+"/api/v1/media/"+id+"/upload?signature=fixture",required_headers:{"Content-Type":body.mime}};
    state.assets.push(asset);state.events.push({action:"intent",body});return send(asset,201);
  }
  const match=endpoint.match(/^\/media\/([^/]+)(?:\/(.*))?$/);
  if(match){
    const asset=state.assets.find(a=>a.id===match[1]),action=match[2];
    if(!asset)return fail("NOT_FOUND",404);
    if(action==="replacements")return send(state.batches);
    if(action?.match(/^replacements\/[^/]+\/revert$/)){
      const batch=state.batches.find(b=>b.id===action.split("/")[1]);if(!batch)return fail("NOT_FOUND",404);
      if(body.apply&&state.drifted)return fail("REPLACEMENT_CHANGED_SINCE",409);
      const plan={applied:Boolean(body.apply),revertible:!state.drifted,items:[{document_id:docId,locale:"nl",kind:"live",restores_revision_id:uid(101)},{document_id:docId,locale:"de",kind:"draft",restores_revision_id:uid(102)}],drifted:state.drifted?[{document_id:docId,locale:"nl",live_changed:true,draft_changed:false}]:[]};
      if(body.apply){batch.status="reverted";state.events.push({action:"batch-revert",body});}return send(plan);
    }
    if(!action&&req.method==="GET")return send(asset);
    if(action==="original")return res.writeHead(200,{"Content-Type":"application/octet-stream","Content-Disposition":"attachment; filename=qa-original.png"}).end(png);
    if(action==="upload"){asset.received=raw.length;state.events.push({action:"binary-upload",bytes:raw.length});return res.writeHead(204).end();}
    if(!version(asset.version))return;
    if(action==="finalize"){
      asset.status="scanning";asset.version++;state.events.push({action:"finalize",body});
      setTimeout(()=>{asset.status=state.scanFailure?"failed":"ready";asset.variants=[{...state.assets[1].variants[0],id:uid(220),url:imageUrl(220)}];asset.version++;},1000);
      return send(asset,202);
    }
    if(action==="variants"){
      const variant={id:uid(210+asset.variants.length),recipe:body,format:"webp",width:600,height:800,status:"ready",url:imageUrl(210+asset.variants.length)};
      asset.variants.push(variant);asset.version++;state.events.push({action:"variant",body});return send({...asset,variant_id:variant.id},202);
    }
    if(action==="replace"){
      state.events.push({action:body.apply?"replace":"impact",body});
      if(!body.apply)return send({documents:[{document_id:docId,version:state.version,locales:["nl"]}]});
      if(body.document_versions?.[docId]!==state.version)return fail("CONTENT_VERSION_CONFLICT",409);
      state.version++;asset.version++;const batch={id:uid(800+state.batches.length),old_asset_id:asset.id,new_asset_id:body.replacement_asset_id,status:"applied",change_reason:body.change_reason,created_at:new Date().toISOString(),items:2};state.batches.push(batch);return send({applied:true,replacement_id:batch.id,documents:[]});
    }
    if(action==="archive"){if(asset.usages.total)return fail("MEDIA_IN_USE",409);asset.status="archived";asset.version++;return send(asset);}
    if(!action){Object.assign(asset,{alt_text:body.alt_text,tags:body.tags,visibility:body.visibility});asset.version++;state.events.push({action:"metadata",body});return send(asset);}
  }
  if(endpoint==="/brand/assets")return send(state.slots);
  if(endpoint.startsWith("/brand/assets/")){
    const slot=endpoint.split("/").at(-1),old=state.slots.find(s=>s.slot_key===slot);
    if(!version(old?.version??0))return;
    const next={slot_key:slot,asset_id:body.asset_id,version:(old?.version??0)+1};
    state.slots=[...state.slots.filter(s=>s.slot_key!==slot),next];state.events.push({action:"brand",body});return send(next);
  }
  if(["/notifications","/conversations"].includes(endpoint))return send([]);
  return fail("NOT_FOUND",404);
}).listen(4402,"127.0.0.1",()=>console.log("Task03 disposable fixture: "+base));
