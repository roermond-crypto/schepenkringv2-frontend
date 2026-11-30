import {spawn,execFileSync} from "node:child_process";
import {readFileSync,openSync} from "node:fs";
import {resolve} from "node:path";
const settings=JSON.parse(readFileSync(".task03-real-test-results/runtime.json","utf8"));
const children=[];
function start(args,label,extra={}){
  const fd=openSync(resolve(settings.root,label+".log"),"a");
  const proc=spawn("php",args,{cwd:settings.backend,env:{...settings.env,...extra},stdio:["ignore",fd,fd]});
  children.push(proc);
  proc.on("error",error=>{console.error(label,error.message);process.exitCode=1;});
  return proc;
}
start(["-S","127.0.0.1:4412","-t","public","tests/Fixtures/cms-browser-runtime.php"],"http");
start(["tests/Fixtures/cms-browser-runtime.php","queue:work","database","--sleep=1","--tries=1","--timeout=40","--no-interaction"],"worker",{TASK03_KNOWN_IMAGE_SCANNER:"1"});
function stop(){for(const child of children)child.kill();process.exit();}
process.on("SIGINT",stop);process.on("SIGTERM",stop);
console.log("Real isolated Laravel HTTP and database queue worker started. Only the scanner is an exact-known-image test double.");

