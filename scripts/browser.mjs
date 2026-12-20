import { button, state, openSettings, closeSettings, disableAI } from "./controls.mjs";
import { chromium } from "../artifacts/node_modules/playwright-core/index.mjs";
import { preview } from "vite";
import assert from "node:assert/strict";

const server = await preview({preview:{host:"127.0.0.1",port:4198,strictPort:true}});
const url = "http://127.0.0.1:4198";
const browser = await chromium.launch({channel:"msedge",headless:true,args:[
  "--use-fake-device-for-media-stream=fps=30","--use-fake-ui-for-media-stream","--disable-gpu"
]});
try {
  for (const scenario of ["normal","denied","missing","malformed"]) {
    const page = await browser.newPage({serviceWorkers:scenario==="normal"?"allow":"block",viewport:{width:360,height:740}});
    page.setDefaultTimeout(18000);
    page.on("pageerror", e=>console.log(String(e)));
    page.on("console", m=>{if(m.type()==="error") console.log(m.text().slice(0,180))});
    if (scenario === "denied") await page.addInitScript(()=>{
      navigator.mediaDevices.getUserMedia = async()=>{throw new DOMException("Permission denied","NotAllowedError")};
    });
    if (["missing","malformed"].includes(scenario)) await page.context().route("**/aodnet.onnx", r=>r.fulfill({
      status:scenario==="missing"?404:200,body:"invalid",contentType:"application/octet-stream"
    }));
    await page.addInitScript(()=>{
      window.samples = [];
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args);
          this.addEventListener("message",({data:d})=>{
            if (d.type==="frame") window.samples.push([performance.now(),d.backend,d.width,d.processingMs,d.inferenceMs]);
          });
        }
      };
    });
    async function measure(backend) {
      await page.waitForTimeout(4000);
      await page.evaluate(()=>window.samples=[]);
      await page.waitForTimeout(8000);
      const rows = await page.evaluate(()=>window.samples);
      assert(rows.length>1 && rows.every(r=>r[1]===backend));
      const avg = i=>rows.reduce((sum,r)=>sum+r[i],0)/rows.length;
      console.log({backend,frames:rows.length,widths:[...new Set(rows.map(r=>r[2]))],
        fps:1000*(rows.length-1)/(rows.at(-1)[0]-rows[0][0]),worker:avg(3),inference:avg(4)});
    }
    await page.goto(url);
    await button(page,"Start Camera").click();
    if (scenario==="denied") await page.getByText("Try camera again").waitFor();
    else {
      const status = page.locator(".processor-state");
      await status.waitFor();
      if (scenario==="normal") {
        console.log(await page.locator("video").evaluate(v=>[v.videoWidth,v.videoHeight,v.srcObject.getVideoTracks()[0].getSettings().frameRate]));
        await state(page).waitFor();
        await measure("aodnet");
        console.log(await status.innerText(),await page.locator(".enhanced-canvas").evaluate(c=>[c.width,c.height]));
        await openSettings(page,"Enhancement");
        await disableAI(page);
        await closeSettings(page);
        await measure("classical");
        console.log(await status.innerText(),await page.locator(".enhanced-canvas").evaluate(c=>[c.width,c.height]));
        await button(page,"Adjust").click();
        for (const name of ["Light fog","Dense fog","Glare","Lane contrast","Night"]) {
          await page.getByRole("tab",{name}).click();
          await page.waitForTimeout(600);
          await page.locator(".enhanced-canvas").waitFor();
        }
        await page.setViewportSize({width:740,height:360});
        await page.getByRole("tab",{name:"Original"}).click();
        assert.equal(await page.locator(".enhanced-canvas").isVisible(),false);
      } else {
        await state(page,/standard enhancement active/i).waitFor();
        await page.locator(".enhanced-canvas").waitFor();
      }
      await button(page,"Stop camera").click();
      assert(await page.locator("video").evaluate(v=>!v.srcObject));
      if (scenario==="normal") {
        await page.waitForTimeout(250);
        await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
        assert(await page.evaluate(async()=> (await (await caches.open("fogsight-onnx-wasm")).keys()).some(r=>r.url.endsWith(".wasm"))));
        // Start offline in Auto with AI enabled, rather than the persisted Original mode.
        await page.evaluate(()=>localStorage.removeItem("fogsight.preferences.4"));
        await page.context().setOffline(true);
        await page.reload();
        await button(page,"Start Camera").click();
        await page.waitForTimeout(5000);
        await state(page).waitFor();
        console.log("offline",await status.innerText());
      }
    }
    console.log(scenario,"done");
    await page.close();
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
