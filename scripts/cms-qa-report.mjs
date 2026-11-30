import {readFileSync,writeFileSync,readdirSync} from "node:fs";
const root="test-results/task03";
const results=JSON.parse(readFileSync(root+"/results.json","utf8"));
const tests=[];
function walk(suite){
  for(const spec of suite.specs??[])for(const test of spec.tests??[]){
    const result=test.results.at(-1);
    tests.push({name:spec.title,project:test.projectName,status:result?.status??test.status});
  }
  for(const child of suite.suites??[])walk(child);
}
for(const suite of results.suites??[])walk(suite);
const screenshots=readdirSync(root+"/screenshots").filter(x=>x.endsWith(".png")).sort().map(file=>{
  const png=readFileSync(root+"/screenshots/"+file);
  return {file,width:png.readUInt32BE(16),height:png.readUInt32BE(20)};
});
const escape=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
const pass=tests.filter(t=>t.status==="passed").length;
const html=[
'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Task 03 local browser QA — 19 November 2026</title>',
'<style>body{font:16px/1.6 system-ui,sans-serif;color:#123047;background:#f1f6f8;margin:0}main{max-width:1200px;padding:32px;margin:auto}h1,h2{line-height:1.2}p{max-width:80ch}table{border-collapse:collapse;width:100%;background:white}td,th{border:1px solid #b7cad4;text-align:left;padding:10px}a{color:#006f79}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:20px}article{background:white;border:1px solid #b7cad4;border-radius:10px;padding:15px}img{width:100%;height:260px;object-fit:contain;background:#e7eef2}small{display:block}code{overflow-wrap:anywhere}</style>',
'<main><h1>Task 03 — local browser QA</h1><p>19 November 2026 · Chrome · desktop 1440×900 and mobile 390×844 with touch enabled.</p>',
'<p><strong>'+pass+'/'+tests.length+' browser scenarios passed.</strong> Real Next.js components were exercised against an isolated, in-memory API fixture on 127.0.0.1. All non-loopback browser requests were blocked. Production and the working database/storage were untouched.</p>',
'<p>This verifies frontend behavior with controlled API responses. It does not certify a live Laravel session, real antivirus, background worker, storage/CDN delivery, hosted staging, or production design parity.</p>',
'<h2>Results</h2><table><thead><tr><th>Viewport</th><th>Scenario</th><th>Result</th></tr></thead><tbody>',
...tests.map(t=>'<tr><td>'+escape(t.project)+'</td><td>'+escape(t.name)+'</td><td>'+escape(t.status)+'</td></tr>'),
'</tbody></table><p><a href="results.json">Full machine-readable results</a>. Application source at QA start: <code>895e44e2d88f4a2ff30ac347853bcc4e6a3d52f4</code>. Screenshots show fixture copy and sample assets. Viewport images preserve their original dimensions.</p>',
'<h2>Screenshots</h2><div class="grid">',
...screenshots.map(s=>'<article><a href="screenshots/'+s.file+'"><img loading="lazy" src="screenshots/'+s.file+'" alt="'+escape(s.file.replace(".png","").replaceAll("-"," "))+'"></a><a href="screenshots/'+s.file+'">'+escape(s.file)+'</a><small>'+s.width+'×'+s.height+' pixels</small></article>'),
'</div><h2>Run again</h2><p>The QA app is a disposable copy in <code>.task03-test-results</code>. Refresh its app and public folders from the current checkout before rerunning. Its node_modules junction reuses the installed packages. Playwright starts the QA app and fixture. Windows process-tree cleanup stalled after all tests passed; only the verified QA listeners on ports 4402/4403 were stopped, after which Playwright exited successfully.</p>',
"<pre>$env:NODE_OPTIONS='--max-old-space-size=768 --max-semi-space-size=2'\nnpx.cmd playwright test --config=cms.playwright.config.ts\nnode scripts/cms-qa-report.mjs</pre>",
'<p>Next.js developer warnings about logo sizing and Fast Refresh appeared. No production branding or pixel-parity sign-off is implied. No uncaught browser page errors occurred in the public, lifecycle, and transform scenarios that assert this explicitly.</p></main></html>'
].join("\n");
writeFileSync(root+"/index.html",html);
writeFileSync(root+"/summary.json",JSON.stringify({date:"2026-11-19",pass,total:tests.length,tests,screenshots},null,2));
console.log(JSON.stringify({pass,total:tests.length,screenshots:screenshots.length}));

