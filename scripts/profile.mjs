import { button, state, openSettings, closeSettings, disableAI } from "./controls.mjs";
import {chromium} from "../artifacts/node_modules/playwright-core/index.mjs";
import {preview} from "vite";
import {appendFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";

const label = process.argv[2] || "after";
const gpu = label.startsWith("gpu");
const soak = label === "soak" || label==="gpuSoak3";
const legacy=label==="gpuPhase2";
const before = label === "before";
const server = await preview({build:{outDir:before?"artifacts/before":legacy?"artifacts/phase2-build":"dist"},preview:{host:"127.0.0.1",port:4201,strictPort:true}});
const browser = await chromium.launch({channel:"msedge",args:["--use-fake-device-for-media-stream=fps=30","--use-fake-ui-for-media-stream",...(gpu?[]:["--disable-gpu"])]});
try {
  const page = await browser.newPage({serviceWorkers:"block",viewport:{width:390,height:844}});
  const cdp = await browser.newBrowserCDPSession();
  const memory = async()=>{
    const ids = (await cdp.send("SystemInfo.getProcessInfo")).processInfo.map(p=>p.id);
    return Number(execFileSync("powershell.exe",["-NoProfile","-Command","(Get-Process -Id "+ids.join(",")+" -ErrorAction SilentlyContinue | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB"]).toString().trim());
  };
  if(label==="gpuNHWC")await page.context().route("**/vision.worker-*.js",async route=>{
    const r=await route.fetch();
    const body=(await r.text()).replace(/executionProviders:\[(\w+)\]/,'executionProviders:[$1==="webgpu"?{name:"webgpu",preferredLayout:"NHWC"}:$1]');
    assert(body.includes("preferredLayout"));
    await route.fulfill({response:r,body});
  });
  if(before) await page.route("**/assets/index-*.js",async route=>{
    const r=await route.fetch();
    await route.fulfill({response:r,body:(await r.text()).replace("[640,480,360,240,176]","Array(5).fill(window.limit)")});
  });
  await page.addInitScript(()=>{
    window.limit=320;
    window.rows=[];
    let start, sent, capture;
    const proto=CanvasRenderingContext2D.prototype;
    const draw=proto.drawImage;
    proto.drawImage=function(...args){
      if(args[0] instanceof HTMLVideoElement && !start) start=performance.now();
      return draw.apply(this,args);
    };
    window.Worker=class extends Worker{
      postMessage(m,...args){
        if(m.type==="frame"){sent=performance.now();capture=sent-start}
        return super.postMessage(m,...args);
      }
      constructor(...args){
        super(...args);
        this.addEventListener("message",({data:d})=>{
          if(d.type!=="frame")return;
          const now=performance.now(), t=start, cap=capture; start=0;

          const row={now,width:d.width,engine:d.backend,provider:d.provider,reused:d.reused,worker:d.processingMs,infer:d.inferenceMs,capture:cap};

          window.rows.push(row);
          window.lastRow=row;
          row.total=now-t;
        });
      }
    };
    for(const [proto,name] of [[WebGL2RenderingContext.prototype,"drawArrays"],[CanvasRenderingContext2D.prototype,"putImageData"]]){
      const orig=proto[name];
      proto[name]=function(...args){
        const result=orig.apply(this,args);
        if(this.canvas.classList.contains("enhanced-canvas") && window.lastRow){
          const row=window.lastRow;
          row.present=performance.now()-row.now;
          row.total+=row.present;
          row.renderer=name; row.output=[this.canvas.width,this.canvas.height];
        }
        return result;
      };
    }
  });
  await page.goto("http://127.0.0.1:4201");
  await button(page,"Start Camera").click();
  await state(page).waitFor();
  console.log("Provider test",await page.locator(".processor-state").getAttribute("title"));
  const begin=Date.now();
  for(const engine of (soak||gpu)?["aodnet"]:["aodnet","classical"]){
    if(!soak)await openSettings(page);
    if(engine==="classical")await disableAI(page);
    if (legacy) await page.getByText("Force WASM").click();
    if (label==="gpuBilateral") await page.getByLabel("Restoration").selectOption("2");
    for(const width of soak?[0]:label==="gpuCached"?[256,320]:label==="gpuBilateral"?[320]:label.startsWith("gpuFinal")?[256,320,480,640,1280]:[320,480,640,1280]){
      if(before)await page.evaluate(w=>window.limit=w,width);
      else if(width)await page.getByLabel("Processing resolution").selectOption(String(width));
      if(width)await page.waitForFunction(([w,e])=>window.rows.at(-1)?.width===w && window.rows.at(-1)?.engine===e,[width,engine]);
      await page.waitForTimeout(2000);
      await page.evaluate(()=>window.rows=[]);
      do {
        await page.waitForTimeout(soak?30000:6000);
        const rows=await page.evaluate(()=>window.rows.splice(0));
        assert(rows.length>1 && rows.every(r=>r.engine===engine && (!width || width===r.width)),JSON.stringify(rows.slice(-2)));
        const avg=k=>+(rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(2);
        const report={label,engine,provider:rows[0].provider,output:rows[0].output,reuses:rows.filter(r=>r.reused).length,seconds:Math.round((Date.now()-begin)/1000),n:rows.length,widths:[...new Set(rows.map(r=>r.width))],
          fps:+((rows.length-1)*1000/(rows.at(-1).now-rows[0].now)).toFixed(2),worker:avg("worker"),infer:avg("infer"),capture:avg("capture"),present:avg("present"),total:avg("total"),renderer:rows[0].renderer,
          p95:+rows.map(r=>r.total).sort((a,b)=>a-b)[Math.floor(rows.length*.95)].toFixed(2),privateMiB:Math.round(await memory())};
        console.log(JSON.stringify(report));
        appendFileSync("artifacts/"+label+".jsonl",JSON.stringify(report)+"\n");
      }while(soak && Date.now()-begin<900000);
    }
    if(!soak)await closeSettings(page);
  }
}finally{await browser.close();server.httpServer.close()}
