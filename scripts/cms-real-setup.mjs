import {mkdirSync,writeFileSync,readFileSync,existsSync} from "node:fs";
import {resolve,relative} from "node:path";
import {randomBytes,createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
const front=process.cwd(), backend=resolve(front,"../nauticsecure2-backend");
const runId="task03-real-"+Date.now();
const root=resolve(front,".task03-real-test-results",runId);
mkdirSync(root,{recursive:true});
for(const sub of ["storage/app/private","storage/framework/cache","storage/framework/views","storage/framework/sessions","storage/logs","bootstrap"])mkdirSync(resolve(root,sub),{recursive:true});
const database=resolve(root,"database.sqlite");writeFileSync(database,"");
const env={
  ...process.env,APP_ENV:"local",APP_DEBUG:"false",APP_KEY:"base64:"+randomBytes(32).toString("base64"),
  APP_URL:"http://127.0.0.1:4413",FRONTEND_URL:"http://127.0.0.1:4413",DEPLOYMENT_ID:runId,PLATFORM_BRAND:"nauticsecure",
  DB_CONNECTION:"sqlite",DB_DATABASE:database,DB_URL:"",DB_CACHE_CONNECTION:"sqlite",SESSION_CONNECTION:"sqlite",SESSION_DRIVER:"database",
  SESSION_COOKIE:runId+"-session",SESSION_DOMAIN:"null",SESSION_SECURE_COOKIE:"false",SESSION_ENCRYPT:"true",
  CACHE_STORE:"database",CACHE_PREFIX:runId,QUEUE_CONNECTION:"database",CMS_QUEUE_CONNECTION:"database",DB_QUEUE:runId+"-default",DB_QUEUE_CONNECTION:"sqlite",
  MAIL_MAILER:"array",FILESYSTEM_DISK:"local",CMS_MEDIA_DISK:"local",PRIVATE_STORAGE_PATH:resolve(root,"storage/app/private"),PRIVATE_STORAGE_SERVE:"false",
  LARAVEL_STORAGE_PATH:resolve(root,"storage"),APP_CONFIG_CACHE:resolve(root,"bootstrap/config.php"),APP_ROUTES_CACHE:resolve(root,"bootstrap/routes.php"),
  APP_SERVICES_CACHE:resolve(root,"bootstrap/services.php"),APP_PACKAGES_CACHE:resolve(root,"bootstrap/packages.php"),APP_EVENTS_CACHE:resolve(root,"bootstrap/events.php"),
  VIEW_COMPILED_PATH:resolve(root,"storage/framework/views"),LOG_CHANNEL:"single",BCRYPT_ROUNDS:"4",
  MALWARE_SCANNER:"unconfigured",IDENTITY_LOCAL_ADMIN_MFA_BYPASS_EMAIL:"",TASK03_QA_ROOT:root,TASK03_KNOWN_IMAGE_SCANNER:"0",
  HOSTINGER_ENABLED:"false",DOCUSIGN_ENABLED:"false",MOLLIE_ENABLED:"false",GOOGLE_PLACES_ENABLED:"false",AI_ENABLED:"false",
  QUALITY_COVERAGE_FILE:"",API_TELEMETRY_ENABLED:"false",
};
const hashes=["public/brand/home-hero.png","public/brand/buyer-hero.png","public/brand/nauticsecure-logo.png"].map(file=>createHash("sha256").update(readFileSync(resolve(front,file))).digest("hex"));
writeFileSync(resolve(root,"allowed-image-hashes.json"),JSON.stringify(hashes));
mkdirSync(resolve(front,".task03-real-test-results"),{recursive:true});
writeFileSync(resolve(front,".task03-real-test-results/runtime.json"),JSON.stringify({root,backend,env},null,2));
for(const key of ["APP_CONFIG_CACHE","APP_ROUTES_CACHE","APP_SERVICES_CACHE","APP_PACKAGES_CACHE","APP_EVENTS_CACHE"])env[key]=relative(backend,env[key]);
writeFileSync(resolve(front,".task03-real-test-results/runtime.json"),JSON.stringify({root,backend,env},null,2));
const output=execFileSync("php",["tests/Fixtures/cms-browser-runtime.php","setup"],{cwd:backend,env,encoding:"utf8",timeout:180000});
if(!existsSync(resolve(root,"accounts.json")))throw new Error("Disposable database setup did not complete: "+output);
console.log(output.trim());
console.log("Disposable run: "+runId);

