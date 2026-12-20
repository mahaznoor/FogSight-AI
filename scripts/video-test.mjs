import { button, state } from "./controls.mjs";
import {chromium} from "../artifacts/node_modules/playwright-core/index.mjs";
import {preview} from "vite";
import {readdirSync} from "node:fs";
import assert from "node:assert/strict";

const server = await preview({preview:{host:"127.0.0.1",port:4203,strictPort:true}});
const browser = await chromium.launch({channel:"msedge",args:["--disable-gpu"]});
try {
  const page = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});
  page.on("pageerror",e=>console.error(e));
  await page.route("**/pairs.bin",r=>r.fulfill({path:"artifacts/pairs.bin"}));
  await page.goto("http://127.0.0.1:4203");
  // Make a local WebM test fixture from real hazy stills, never from camera input.
  await page.evaluate(async()=>{
    const src=new Uint8ClampedArray(await(await fetch("/pairs.bin")).arrayBuffer());
    const c=document.createElement("canvas");
    c.width=640;c.height=360;
    const ctx=c.getContext("2d");
    const stream=c.captureStream(15);
    const recorder=new MediaRecorder(stream,{mimeType:"video/webm"});
    const done=new Promise(resolve=>recorder.ondataavailable=e=>resolve(e.data));
    recorder.start();
    const n=640*360*4;
    for(let i=0;i<40;i++){
      const p=Math.floor(i/4)*2*n;
      ctx.putImageData(new ImageData(src.slice(p,p+n),640,360),0,0);
      await new Promise(resolve=>setTimeout(resolve,75));
    }
    recorder.stop();
    const file = new File([await done],"fog.webm",{type:"video/webm"});
    stream.getTracks().forEach(t=>t.stop());
    const transfer=new DataTransfer();
    transfer.items.add(file);
    const input=document.querySelector("input[type=file]");
    input.files=transfer.files;
    input.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await state(page).waitFor();
  await button(page,"Pause").click();
  await page.waitForTimeout(1500);
  assert(await page.evaluate(()=>{

    const orig=document.querySelector(".paired");
    const out=document.querySelector(".enhanced-canvas");
    const map=document.querySelector(".map-canvas");
    const src=map.width===out.width ? map : document.querySelector(".capture-canvas");
    return document.querySelector("video").paused && orig.width===out.width &&
      orig.height===out.height && orig.toDataURL()===src.toDataURL();
  }));
  await button(page,"Play").click();
  await button(page,"Restart playback").click();
  await button(page,"Close media").click();
  assert(await page.locator("video").evaluate(v=>!v.src && !v.srcObject));
  for (const file of readdirSync("comparisons").filter(f=>f.endsWith(".webm"))){
    await page.locator("input[type=file]").first().setInputFiles("comparisons/"+file);

    await page.waitForFunction(()=>document.querySelector("video").currentTime>0.3);
    assert(await page.locator("video").evaluate(v=>v.videoWidth===1280 && v.videoHeight===418));
    await button(page,"Close media").click();
    console.log("Decoded",file);
  }
  console.log("Imported WebM, inferred, paused, verified paired pixels, resumed, restarted and stopped");
}finally{await browser.close(); server.httpServer.close()}
