import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve} from "node:path";
import {spawn} from "node:child_process";
import {createHmac,randomUUID} from "node:crypto";

const brand=process.argv[2]??"nauticsecure";
assert.ok(["nauticsecure","schepenkring"].includes(brand));
const runtime=JSON.parse(readFileSync(resolve(".navigation-real-test-results",brand,"runtime.json"),"utf8"));
assert.equal(runtime.env.DB_CONNECTION,"sqlite");
assert.ok(runtime.env.DB_DATABASE.startsWith(runtime.root));
const accounts=JSON.parse(readFileSync(resolve(runtime.root,"foundation-accounts.json"),"utf8"));
const roleKeys=["buyer","seller","location_staff","location_manager","broker","super_admin"];
const selectedRoles=process.argv[3]?[process.argv[3]]:roleKeys;
assert.ok(selectedRoles.every(role=>roleKeys.includes(role)));
const port=runtime.backendPort+100;
const server=spawn("php",["-S",`127.0.0.1:${port}`,"-t","public","tests/Fixtures/cms-browser-runtime.php"],{cwd:runtime.backend,env:{...process.env,...runtime.env},stdio:"ignore"});
const results=[];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try {
  let ready=false;
  for(let attempt=0;attempt<30;attempt++) {
    try {ready=(await fetch(`http://127.0.0.1:${port}/health/live`,{signal:AbortSignal.timeout(1000)})).status===200;} catch {}
    if(ready)break;
    await sleep(250);
  }
  assert.ok(ready,"Isolated HTTP server did not start");
  for(const role of selectedRoles) {
    const cookies=new Map();
    const calls=[];
    async function call(path,body) {
      const method=body?"POST":"GET";
      const response=await fetch(`http://127.0.0.1:${port}`+path,{method,signal:AbortSignal.timeout(20000),headers:{Accept:"application/json",Cookie:[...cookies].map(([key,value])=>`${key}=${value}`).join("; "),...(body?{"Content-Type":"application/json","X-XSRF-TOKEN":decodeURIComponent(cookies.get("XSRF-TOKEN")??""),"Idempotency-Key":randomUUID()}: {})},body:body?JSON.stringify(body):undefined,redirect:"manual"});
      for(const cookie of response.headers.getSetCookie()){const pair=cookie.split(";",1)[0];const at=pair.indexOf("=");cookies.set(pair.slice(0,at),pair.slice(at+1));}
      const payload=response.headers.get("content-type")?.includes("json")?await response.json():null;
      calls.push({method,path,status:response.status,code:payload?.error?.code});
      return {status:response.status,data:payload?.data};
    }
    try {
      assert.equal((await call("/api/v1/me")).status,401);
      assert.equal((await call("/api/v1/auth/csrf")).status,204);
      assert.equal((await call("/api/v1/auth/login",{email:accounts[role].email,password:accounts[role].password})).status,204);
      // The guarded local fixture uses this RFC test secret, never a real user's factor.
      const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
      const digest=createHmac("sha1",Buffer.from("12345678901234567890")).update(counter).digest();
      const code=String((digest.readUInt32BE(digest.at(-1)&15)&0x7fffffff)%1000000).padStart(6,"0");
      assert.equal((await call("/api/v1/auth/mfa/verify",{code})).status,200);
      let me=await call("/api/v1/me");assert.equal(me.status,200);
      const assignment=me.data.roles.find(item=>item.key===role);assert.ok(assignment);
      const scope=new URLSearchParams();
      if(assignment.scope_type==="location") {
        const directory=await call("/api/v1/locations");assert.equal(directory.status,200);
        const location=directory.data.find(item=>item.id===assignment.scope_id);assert.ok(location);
        scope.set("organization_id",location.organization_id);scope.set("location_id",location.id);
        me=await call("/api/v1/me?"+scope);assert.equal(me.status,200);
      }
      const portal=role.startsWith("location_")?"harbour":role;
      assert.ok(me.data.portals.some(item=>item.key===portal));
      const chat=await call("/api/v1/conversations?limit=5&"+scope);
      assert.equal(chat.status,me.data.capabilities.includes("conversations.read")?200:403);
      const notifications=await call("/api/v1/conversations?unread=1&limit=5&"+scope);
      assert.equal(notifications.status,chat.status);
      const docs=await call("/super-admin/api-docs");
      assert.equal(docs.status,role==="super_admin"?200:403);
      assert.equal((await call("/api/v1/auth/logout",{})).status,204);
      assert.equal((await call("/api/v1/me")).status,401);
      results.push({role,status:"PASS",portal,readiness:me.data.readiness[role],calls});
    } catch(error) {results.push({role,status:"FAIL",error:error.message,calls});}
    console.log(`${brand} ${role}: ${results.at(-1).status}`);
  }
} finally {server.kill();}
const folder=resolve("test-results",`foundation-api-${brand}${process.argv[3]?"-"+process.argv[3]:""}`);mkdirSync(folder,{recursive:true});
writeFileSync(resolve(folder,"results.json"),JSON.stringify({brand,environment:"isolated local SQLite; real HTTP, no mocked API",results},null,2));
assert.equal(results.filter(result=>result.status==="PASS").length,selectedRoles.length,"All selected role API journeys must pass");
