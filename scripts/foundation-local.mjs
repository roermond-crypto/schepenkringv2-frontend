import {execFileSync, spawn} from "node:child_process";
import {readFileSync, writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {randomBytes} from "node:crypto";

const brand = process.argv[3] ?? "nauticsecure";
if (!["nauticsecure", "schepenkring"].includes(brand)) throw new Error("Unknown test brand");
if (process.argv[2] === "setup") {
  execFileSync(process.execPath, ["scripts/navigation-real-setup.mjs", brand], {stdio:"inherit"});
  const runtime = JSON.parse(readFileSync(resolve(".navigation-real-test-results", brand, "runtime.json"), "utf8"));
  runtime.env.MONITORING_TOKEN=randomBytes(32).toString("hex");
  writeFileSync(resolve(".navigation-real-test-results",brand,"runtime.json"),JSON.stringify(runtime,null,2));
  const code = String.raw`
    $location = App\Models\Location::factory()->create(['name' => 'Foundation QA harbour']);
    $accounts = [];
    foreach (['buyer','seller','location_staff','location_manager','broker','super_admin'] as $role) {
      $password = Illuminate\Support\Str::random(32);
      $user = App\Models\User::factory()->create(['name' => 'Foundation '.$role, 'email' => $role.'@foundation.example.test', 'password' => $password]);
      $scope = str_starts_with($role, 'location_') ? 'location' : 'platform';
      if ($scope === 'location') App\Models\Membership::factory()->for($user)->create(['organization_id' => $location->organization_id]);
      App\Models\RoleAssignment::factory()->for($user)->create(['role_id' => App\Models\Role::where('key',$role)->value('id'), 'scope_type' => $scope, 'scope_id' => $scope === 'location' ? $location->id : '']);
      $codes = array_map(fn() => Illuminate\Support\Str::random(24),range(1,20));
      Illuminate\Support\Facades\DB::table('mfa_factors')->insert(['id'=>(string) Illuminate\Support\Str::ulid(),'user_id'=>$user->id,'encrypted_secret'=>Illuminate\Support\Facades\Crypt::encryptString('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'),'encrypted_recovery_hashes'=>Illuminate\Support\Facades\Crypt::encryptString(json_encode(array_map(fn($code)=>Illuminate\Support\Facades\Hash::make($code),$codes))),'confirmed_at'=>now(),'created_at'=>now(),'updated_at'=>now()]);
      $accounts[$role] = ['email'=>$user->email,'password'=>$password,'recovery'=>$codes];
    }
    file_put_contents(getenv('TASK03_QA_ROOT').'/foundation-accounts.json',json_encode($accounts));
  `;
  execFileSync("php", [runtime.entry ?? "tests/Fixtures/cms-browser-runtime.php", "db:seed", "--class=Database\\Seeders\\IdentitySeeder", "--force", "--no-interaction"], {cwd:runtime.backend, env:{...process.env,...runtime.env}, stdio:"pipe"});
  execFileSync("php", [runtime.entry ?? "tests/Fixtures/cms-browser-runtime.php", "tinker", "--execute", code], {cwd:runtime.backend, env:{...process.env,...runtime.env}, stdio:"pipe"});
  console.log(`Created six disposable ${brand} role accounts; credentials stay in ignored local fixtures.`);
} else if (process.argv[2] === "isolate-secrets") {
  const path=resolve(".navigation-real-test-results",brand,"runtime.json");
  const runtime=JSON.parse(readFileSync(path,"utf8"));
  if (runtime.env.DB_CONNECTION!=="sqlite" || !runtime.env.DB_DATABASE.startsWith(runtime.root)) throw new Error("Unsafe test runtime");
  runtime.env.MONITORING_TOKEN=randomBytes(32).toString("hex");
  writeFileSync(path,JSON.stringify(runtime,null,2));
  console.log(`Rotated isolated ${brand} fixture monitoring secret.`);
} else if (process.argv[2] === "serve") {
  const runtime = JSON.parse(readFileSync(resolve(".navigation-real-test-results", brand, "runtime.json"), "utf8"));
  if (!runtime.env.DEPLOYMENT_ID.startsWith("task03-real-") || runtime.env.DB_CONNECTION !== "sqlite" || !runtime.env.DB_DATABASE.startsWith(runtime.root)) throw new Error("Unsafe test runtime");
  const backend = spawn(process.execPath, ["scripts/navigation-real-backend.mjs", brand], {stdio:"inherit"});
  const production=process.env.FOUNDATION_PRODUCTION==="1";
  const frontend = spawn(process.execPath, ["node_modules/next/dist/bin/next", production?"start":"dev", ...(!production?["--webpack"]:[]), "--hostname", "127.0.0.1", "--port", String(runtime.port)], {env:{...process.env, PLATFORM_BRAND:brand, NAUTICSECURE_API_ORIGIN:`http://127.0.0.1:${runtime.backendPort}`, NAUTICSECURE_NEXT_DIST:production?`.next-foundation-build-${brand}`:`.next-foundation-${brand}`}, stdio:"inherit"});
  function stop() { backend.kill(); frontend.kill(); }
  for (const signal of ["SIGINT","SIGTERM"]) process.on(signal, () => {stop();process.exit();});
  backend.on("exit", code => {stop(); process.exit(code ?? 1);});
  frontend.on("exit", code => {stop(); process.exit(code ?? 1);});
} else throw new Error("Use setup or serve");
