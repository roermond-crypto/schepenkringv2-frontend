import {mkdirSync,writeFileSync} from "node:fs";
import {resolve,relative} from "node:path";
import {randomBytes} from "node:crypto";
import {execFileSync} from "node:child_process";
import {backendDir,runtimeEntry} from "./backend-location.mjs";

const brand=process.argv[2]??"nauticsecure";
if(!["nauticsecure","schepenkring"].includes(brand))throw new Error("Unknown test brand");
const backend=backendDir;
const port=brand==="nauticsecure"?4423:4425;
const runId="task03-real-navigation-"+brand+"-"+Date.now();
const root=resolve(".navigation-real-test-results",brand,runId);
for(const sub of ["storage/app/private","storage/framework/cache","storage/framework/views","storage/framework/sessions","storage/logs","bootstrap"])mkdirSync(resolve(root,sub),{recursive:true});
const database=resolve(root,"database.sqlite");writeFileSync(database,"");
const env={APP_ENV:"local",APP_DEBUG:"false",APP_KEY:"base64:"+randomBytes(32).toString("base64"),APP_URL:`http://127.0.0.1:${port}`,FRONTEND_URL:`http://127.0.0.1:${port}`,DEPLOYMENT_ID:runId,PLATFORM_BRAND:brand,
DB_CONNECTION:"sqlite",DB_DATABASE:database,DB_URL:"",DB_CACHE_CONNECTION:"sqlite",SESSION_CONNECTION:"sqlite",SESSION_DRIVER:"database",SESSION_COOKIE:runId+"-session",SESSION_DOMAIN:"null",SESSION_SECURE_COOKIE:"false",SESSION_ENCRYPT:"true",
CACHE_STORE:"database",CACHE_PREFIX:runId,QUEUE_CONNECTION:"database",CMS_QUEUE_CONNECTION:"database",DB_QUEUE:runId+"-default",DB_QUEUE_CONNECTION:"sqlite",MAIL_MAILER:"array",FILESYSTEM_DISK:"local",CMS_MEDIA_DISK:"local",PRIVATE_STORAGE_PATH:resolve(root,"storage/app/private"),PRIVATE_STORAGE_SERVE:"false",LARAVEL_STORAGE_PATH:resolve(root,"storage"),VIEW_COMPILED_PATH:resolve(root,"storage/framework/views"),LOG_CHANNEL:"single",BCRYPT_ROUNDS:"4",MALWARE_SCANNER:"unconfigured",IDENTITY_LOCAL_ADMIN_MFA_BYPASS_EMAIL:"",TASK03_QA_ROOT:root,TASK03_KNOWN_IMAGE_SCANNER:"0",HOSTINGER_ENABLED:"false",DOCUSIGN_ENABLED:"false",MOLLIE_ENABLED:"false",GOOGLE_PLACES_ENABLED:"false",AI_ENABLED:"false",QUALITY_COVERAGE_FILE:"",API_TELEMETRY_ENABLED:"false"};
for(const [key,file] of Object.entries({APP_CONFIG_CACHE:"config.php",APP_ROUTES_CACHE:"routes.php",APP_SERVICES_CACHE:"services.php",APP_PACKAGES_CACHE:"packages.php",APP_EVENTS_CACHE:"events.php"}))env[key]=relative(backend,resolve(root,"bootstrap",file));
const runtime={root,backend,entry:runtimeEntry,env,port,backendPort:port-1,brand};
const args=[runtimeEntry];
function run(extra){return execFileSync("php",[...args,...extra],{cwd:backend,env:{...process.env,...env},encoding:"utf8",timeout:180000});}
console.log(run(["setup"]).trim());
run(["db:seed","--class=Database\\Seeders\\CalendarPermissionSeeder","--force","--no-interaction"]);
run(["tinker","--execute",'file_put_contents(getenv("TASK03_QA_ROOT")."/fixtures.json", json_encode(["location" => App\\Models\\Location::factory()->create(["name" => "Local navigation QA marina"])->id]));']);
writeFileSync(resolve(".navigation-real-test-results",brand,"runtime.json"),JSON.stringify(runtime,null,2));
console.log(`Created isolated ${brand} test database and real MFA accounts.`);
