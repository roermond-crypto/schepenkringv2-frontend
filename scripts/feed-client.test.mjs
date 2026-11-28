import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import ts from "typescript";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import {renderToStaticMarkup} from "react-dom/server";

const transpile = path => ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX}}).outputText;
const requests = [];
const feeds = {};
runInNewContext(transpile("../app/feed-api.ts"), {exports: feeds, require: () => ({mutation: async (...args) => {requests.push(args);return {data: {}};}}), crypto, URL});
const row = {connection_id: "connection-1", partner: "boat24", format: "nautix", schema_version: "1.4", status: "configured", enabled: false, category: "motor yacht", sale_class: "used", connection_version: 7};

test("only live configured listings with mappings can be enabled", () => {
  assert.equal(feeds.canEnableFeed(row, "published"), true);
  for (const status of ["draft", "submitted", "approved", "sold", "archived", "paused"]) assert.equal(feeds.canEnableFeed(row, status), false);
  for (const change of [{status: "disabled"}, {category: null}, {sale_class: null}]) assert.equal(feeds.canEnableFeed({...row, ...change}, "published"), false);
});

test("selection updates target only the chosen listing and connection and carry concurrency version", async () => {
  await feeds.saveFeedSelection("listing-1", row, false, "motor yacht");
  const [path, method, body] = requests.at(-1);
  assert.equal(path, "/listings/listing-1/feed-selections/connection-1");
  assert.equal(method, "PUT");
  assert.deepEqual(JSON.parse(JSON.stringify(body)), {enabled: false, category: "motor yacht", sale_class: "used", connection_version: 7});
});

test("preparation retries use a fresh request key and never call promotion", async () => {
  await feeds.buildFeed({id: "connection-1", version: 8});
  const first = requests.at(-1);
  await feeds.buildFeed({id: "connection-1", version: 8});
  const second = requests.at(-1);
  assert.equal(first[0], "/feed-connections/connection-1/builds");
  assert.equal(first[2].connection_version, 8);
  assert.notEqual(first[2].request_key, second[2].request_key);
});

function renderSelection(selection, status = "published") {
  const component = {};
  const modules = {
    "react": React, "react/jsx-runtime": jsxRuntime,
    "next/link": {default: ({children, ...props}) => React.createElement("a", props, children)},
    "next/navigation": {useSearchParams: () => new URLSearchParams(), useRouter: () => ({replace() {}})},
    "./resource-page": {useResourcePage: () => ({href: () => "/en/dashboard/admin/ops/integrations/feeds"}), ResourcePage: ({children}) => children},
    "./unsaved-changes": {useUnsavedChanges() {}},
    "../api-client": {ApiError: class extends Error {}}, "../feed-api": feeds,
    "./api-state": {useApi: () => ({result: {data: [selection]}, reload() {}}), ApiState: ({children}) => children},
    "./session-workspace": {useSession: () => ({account: {capabilities: ["yachts.update"]}})},
    "./yacht-actions": {pretty: value => value.replaceAll("_", " "), useYachtAction: () => ({busy: false}), YachtActionState: () => null},
    "../feeds.css": {},
    "./feed-operations": {FeedBuildInspector: () => null, FeedErrorWorkspace: () => null, FeedEvidenceWorkspace: () => null},
    "./feed-delivery": {ConnectionDelivery: () => null},
    "./feed-media": {FeedMediaControls: () => null},
  };
  runInNewContext(transpile("../app/components/yacht-feeds.tsx"), {exports: component, require: key => {if (!(key in modules)) throw new Error(key);return modules[key];}, URLSearchParams});
  return renderToStaticMarkup(React.createElement(component.ListingFeeds, {listingId: "listing-1", locale: "en", status, editable: true}));
}

test("table distinguishes selection from publication and does not invent categories", () => {
  const html = renderSelection({...row, enabled: true});
  assert.match(html, /Not externally verified/);
  assert.match(html, /Allowed categories unavailable from API/);
  assert.match(html, /Sync result unavailable from API/);
  assert.match(html, /role="switch"[^>]*checked/);
  assert.doesNotMatch(html, />Published</);
});

test("unconfigured and sold listings cannot enable destinations", () => {
  assert.match(renderSelection({...row, status: "disabled"}), /Not connected — Configure in Feed Management/);
  for (const html of [renderSelection({...row, status: "disabled"}), renderSelection(row, "sold")]) assert.match(html, /role="switch"[^>]*disabled/);
  // Existing selections must remain removable even after a yacht is sold.
  assert.doesNotMatch(renderSelection({...row, enabled: true}, "sold"), /role="switch"[^>]*disabled/);
});

test("mapping can be initialized without API category options or a prior sale class", async () => {
  const html = renderSelection({...row, category: null, sale_class: null});
  assert.match(html, /name="category"/);
  assert.match(html, /name="sale_class"/);
  await feeds.saveFeedSelection("listing-1", {...row, sale_class: null}, false, "verified-category", "verified-sale-class");
  assert.equal(requests.at(-1)[2].sale_class, "verified-sale-class");
  assert.equal(requests.at(-1)[2].enabled, false);
});

test("error review preserves destination scope, concurrency and verification", async () => {
  await feeds.reviewFeedError("hiswa", {id: "error-1", version: 3}, "resolved", "SOURCE_CORRECTED", "new-build");
  const [path, method, body] = requests.at(-1);
  assert.equal(path, "/feed-connections/hiswa/errors/error-1");
  assert.equal(method, "PATCH");
  assert.equal(body.expected_version, 3);
  assert.equal(body.verification_build_id, "new-build");
  await feeds.reviewFeedError("hiswa", {id: "error-1", version: 4}, "open", "REOPENED", "old-build");
  assert.equal("verification_build_id" in requests.at(-1)[2], false);
});

test("external proof links require clean HTTPS without embedded credentials", () => {
  assert.equal(feeds.externalProofUrl("https://boat24.com/listing/123"), "https://boat24.com/listing/123");
  for (const value of ["javascript:alert(1)", "http://boat24.com", "https://user:secret@boat24.com", "https://boat24.com/?token=secret", "https://boat24.com/#proof", "invalid"]) assert.equal(feeds.externalProofUrl(value), null);
});

test("blocked builds without XML never offer a download or imply validation succeeded", () => {
  const component = {};
  const modules = {
    "react": React, "react/jsx-runtime": jsxRuntime,
    "../api-client": {}, "../feed-api": feeds,
    "./api-state": {ApiState: ({children}) => children},
    "./session-workspace": {},
    "./yacht-actions": {useYachtAction: () => ({busy: false}), YachtActionState: () => null},
  };
  runInNewContext(transpile("../app/components/feed-operations.tsx"), {exports: component, require: key => {if (!(key in modules)) throw new Error(key);return modules[key];}});
  const html = renderToStaticMarkup(React.createElement(component.FeedBuildInspector, {connectionId: "hiswa", locale: "en", report: {id: "blocked-build", xml: null, report: {validation: {valid: false}, blockers: ["SPEC_REQUIRED"]}}}));
  assert.match(html, /Invalid/);
  assert.match(html, /SPEC_REQUIRED/);
  assert.doesNotMatch(html, /Download XML snapshot/);
});
