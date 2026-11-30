import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import ts from "typescript";

const code=ts.transpileModule(readFileSync(new URL("../app/api-client.ts",import.meta.url),"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const authenticationCode=ts.transpileModule(readFileSync(new URL("../app/authentication.ts",import.meta.url),"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const authentication = {};
runInNewContext(authenticationCode, {exports: authentication, URL, URLSearchParams});
function client(fetch) {
  const exports={};
  runInNewContext(code,{exports,require: () => authentication,fetch,Headers,Response,URL,FormData,AbortController,DOMException,document:{cookie:"XSRF-TOKEN=fixture"}});
  return exports;
}
test("concurrent foundation reads share one request and independently decode the response",async()=>{
  let reads=0;
  let finish;
  const apiClient=client(()=>{reads++;return new Promise(resolve=>{finish=resolve;});});
  const first=apiClient.api("/me");const second=apiClient.api("/me");
  assert.equal(reads,1);
  finish(Response.json({data:{id:"fixture"}}));
  assert.equal((await first).data.id,"fixture");
  assert.equal((await second).data.id,"fixture");
});

test("authentication redirects reject external, recursive and secret-bearing destinations", () => {
  for (const value of ["https://evil.test", "//evil.test", "/\\evil.test", "/login/mfa", "/en/auth", "/m", "/%2f%2fevil.test", "/api/v1/me", "/nl/../login/mfa", "/en/dashboard?token=secret"]) {
    assert.equal(authentication.safeAuthReturn(value), "/nl/dashboard", value);
  }
  const scoped = "/en/dashboard/sales?organization_id=fixture&section=bids";
  assert.equal(authentication.safeAuthReturn(scoped), scoped);
  const url = new URL(authentication.mfaHref(scoped, true), "https://local.invalid");
  assert.equal(url.pathname, "/login/mfa");
  assert.equal(url.searchParams.get("purpose"), "sensitive");
  assert.equal(url.searchParams.get("return_to"), scoped);
});

test("backend MFA redirects preserve scope and freshness without redirecting the central page again", () => {
  const redirects = [];
  const window = { location: { pathname: "/en/dashboard/sales", search: "?section=bids", replace: value => redirects.push(value) } };
  const exports = {};
  runInNewContext(authenticationCode, { exports, URL, URLSearchParams, window });
  exports.redirectForMfa({ fresh_required: false });
  const navigation = new URL(redirects[0], "https://local.invalid");
  assert.equal(navigation.searchParams.get("return_to"), "/en/dashboard/sales?section=bids");
  assert.equal(navigation.searchParams.has("purpose"), false);
  exports.redirectForMfa({ fresh_required: true });
  assert.equal(new URL(redirects[1], "https://local.invalid").searchParams.get("purpose"), "sensitive");
  window.location.pathname = "/login/mfa";
  exports.redirectForMfa({ fresh_required: true });
  assert.equal(redirects.length, 2);
});
test("a caller can cancel its private session read",{timeout:2000},async()=>{
  const controller=new AbortController();
  const apiClient=client((url,init)=>{
    return new Promise((resolve,reject)=>init.signal?.addEventListener("abort",()=>reject(new DOMException("Cancelled","AbortError")),{once:true}));
  });
  const pending=apiClient.api("/me",{signal:controller.signal});
  const rejected=assert.rejects(pending,{name:"AbortError"});
  controller.abort();
  await rejected;
});
test("a login never reuses an identity read started before authentication",async()=>{
  const reads=[];
  const apiClient=client(url=>{
    if(url==="/api/v1/me") return new Promise(resolve=>reads.push(resolve));
    if(url==="/api/v1/auth/login") return Promise.resolve(new Response(null,{status:204}));
    throw new Error("Unexpected request");
  });
  const before=apiClient.api("/me");
  await apiClient.api("/auth/login",{method:"POST",body:{email:"fixture@example.test",password:"fixture"}});
  const after=apiClient.api("/me");
  assert.equal(reads.length,2);
  reads[0](Response.json({data:{id:"before"}}));reads[1](Response.json({data:{id:"after"}}));
  assert.equal((await before).data.id,"before");assert.equal((await after).data.id,"after");
});
