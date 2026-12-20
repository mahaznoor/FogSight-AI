// Production smoke check. Only virtual camera media enters this fresh browser context.
import { chromium } from "../artifacts/node_modules/playwright-core/index.mjs";
import { preview } from "vite";
import assert from "node:assert/strict";

const server=await preview({preview:{host:"127.0.0.1",port:4291,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({channel:"msedge",headless:true,args:[
    "--use-fake-device-for-media-stream=fps=30","--use-fake-ui-for-media-stream"
  ]});
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  const button=name=>page.getByRole("button",{name,exact:true});
  const media=page.getByRole("dialog",{name:"Media"});
  const status=page.locator(".processor-state");
  const active=()=>status.filter({hasText:/AI enhancement active/i}).waitFor();
  await page.goto("http://127.0.0.1:4291");
  await page.evaluate(()=>localStorage.setItem("fogsight.preferences.4",JSON.stringify({mode:"night",intensity:1,ai:false,method:0})));
  await page.reload();
  await button("Start Camera").click();
  await active();
  await page.locator(".enhanced-canvas").waitFor();
  const prefs=await page.evaluate(()=>JSON.parse(localStorage.getItem("fogsight.preferences.4")));
  assert.equal(prefs.mode,"auto");
  assert.equal(prefs.intensity,68);
  assert.equal(prefs.method,1);
  const camera=await page.evaluateHandle(()=>document.querySelector("video").srcObject);
  assert.equal(await camera.evaluate(s=>s.getAudioTracks().length),0);
  await button("Original").click();
  await status.filter({hasText:/Original view/i}).waitFor();
  await button("Enhanced").click();
  await button("Compare").click();
  await page.locator(".paired").waitFor();
  await button("Adjust").click();
  for(const name of ["Natural","Low light","Auto"]) {
    const mode=page.getByRole("tab",{name,exact:true});
    await mode.click();
    await page.locator('[role="tab"][aria-selected="true"]').filter({hasText:name}).waitFor();
  }

  await button("Done").click();
  await button("Take photo").click();
  const photo=media.getByRole("img",{name:"Captured photo"});
  await photo.waitFor();
  const captured=await photo.evaluate(async img=>{
    await img.decode();
    const blob=await (await fetch(img.src)).blob();
    return {width:img.naturalWidth,height:img.naturalHeight,bytes:blob.size,type:blob.type};
  });
  assert(captured.width>0 && captured.height>0 && captured.bytes>0 && captured.type==="image/jpeg");
  await photo.evaluate(async img=>{
    const blob=await (await fetch(img.src)).blob();
    window.fixture=new File([blob],"capture.jpg",{type:blob.type});
  });
  await button("Save to gallery").click();
  await media.getByText("Saved",{exact:true}).waitFor();
  await button("Close").click();
  await button("Gallery").click();
  await media.getByRole("checkbox").check();
  page.once("dialog",d=>d.accept());
  await media.getByRole("button",{name:/^Delete/}).click();
  await media.getByRole("checkbox").waitFor({state:"detached"});
  await button("Close").click();
  console.log("Camera, modes, photo, gallery save and delete",captured);

  await button("Video").click();
  await button("Start recording").click();
  await page.waitForTimeout(800);
  await button("Pause recording").click();
  await button("Resume recording").click();
  await page.waitForTimeout(700);
  await button("Stop recording").click();
  const video=media.locator("video");
  await video.waitFor();
  const recording=await video.evaluate(async el=>{
    const blob=await (await fetch(el.src)).blob();
    return {type:blob.type.split(";")[0],bytes:blob.size};
  });
  assert(recording.bytes>0 && ["video/mp4","video/webm"].includes(recording.type));
  const file=await media.locator("a[download]").getAttribute("download");
  assert(file.endsWith(recording.type==="video/mp4"?".mp4":".webm"));
  await button("Discard").click();
  await button("Stop camera").click();
  assert(await camera.evaluate(s=>s.getTracks().every(t=>t.readyState==="ended")));
  console.log("Pause, resume, recording preview, discard and camera release",recording);

  await page.locator("input[type=file]").first().evaluate(input=>{
    const transfer=new DataTransfer();
    transfer.items.add(window.fixture);
    input.files=transfer.files;
    input.dispatchEvent(new Event("change",{bubbles:true}));
    delete window.fixture;
  });
  await active();
  await page.locator(".enhanced-canvas").waitFor();

  console.log("Imported photo AI preview");
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await page.setViewportSize({width:844,height:390});
  await context.setOffline(true);
  await page.reload({waitUntil:"domcontentloaded"});
  await button("Start Camera").click();
  await active();
  await page.screenshot({path:"artifacts/product-landscape.png"});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:"artifacts/product-portrait.png"});
  assert.deepEqual(errors,[]);
  console.log("Offline reload and AI camera preview");
  await button("Stop camera").click();
  await button("AI Studio").click();
  await page.locator("input[type=file]").first().setInputFiles("comparisons/day-Auto.webm");
  await active();
  await button("Video").click();
  await button("Export video").click();
  await media.locator("video").waitFor();
  await page.waitForFunction(()=>document.querySelector("dialog video")?.videoWidth>0);
  console.log("Imported WebM export decoded",await media.locator("video").evaluate(v=>[v.videoWidth,v.videoHeight]));
  await button("Discard").click();
} finally {
  await browser?.close();
  server.httpServer.close();
}
