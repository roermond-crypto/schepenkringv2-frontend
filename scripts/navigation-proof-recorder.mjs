import {spawn} from "node:child_process";
import {existsSync,statSync} from "node:fs";
import {resolve} from "node:path";

// Record actual browser screenshots with the installed VP8 encoder, without changing application data.
export async function recordLocalProof(page, output) {
  const encoder=resolve(".navigation-real-test-results/browsers/ffmpeg-1013/ffmpeg-win64.exe");
  const child=spawn(encoder,["-y","-loglevel","error","-f","image2pipe","-framerate","2","-vcodec","mjpeg","-i","pipe:0","-an","-c:v","libvpx","-b:v","1000k","-deadline","realtime","-threads","2",output],{stdio:["pipe","ignore","pipe"]});
  let diagnostics="",lastFrame=await page.screenshot({type:"jpeg",quality:80}),frames=0,changes=0,capturing=false,stopped=false;
  child.stderr.on("data",chunk=>diagnostics+=chunk.toString());
  child.stdin.on("error",()=>{});
  const closed=new Promise((resolve,reject)=>{child.on("error",reject);child.on("close",code=>code===0?resolve():reject(new Error("Proof encoder failed: "+diagnostics)));});
  closed.catch(()=>{});
  const capture=setInterval(async()=>{
    if(capturing||stopped)return;
    capturing=true;
    try {const frame=await page.screenshot({type:"jpeg",quality:80,timeout:5000});if(!lastFrame.equals(frame))changes++;lastFrame=frame;} catch {} finally {capturing=false;}
  },700);
  const write=setInterval(()=>{if(!child.stdin.destroyed&&!child.stdin.writableNeedDrain){child.stdin.write(lastFrame);frames++;}},500);
  return async()=>{
    stopped=true;clearInterval(capture);clearInterval(write);
    const final=await page.screenshot({type:"jpeg",quality:80});if(!lastFrame.equals(final))changes++;
    if(!child.stdin.destroyed){child.stdin.write(final);frames++;}
    child.stdin.end();await closed;
    if(frames<5||changes<3||!existsSync(output)||statSync(output).size<1000)throw new Error("The local proof recording lacks enough real UI frames.");
    return output;
  };
}
