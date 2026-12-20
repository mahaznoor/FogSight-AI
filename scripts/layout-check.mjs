import {chromium} from "../artifacts/node_modules/playwright-core/index.mjs";
import {preview} from "vite";
import assert from "node:assert/strict";
const server=await preview({preview:{host:"127.0.0.1",port:4294,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({channel:"msedge",args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
 const page=await browser.newPage({deviceScaleFactor:.65});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.setDefaultTimeout(10000);
 const url="http://127.0.0.1:4294";
 const sizes=[[360,640],[390,844],[412,915],[430,932],[768,1024],[1440,900],[844,390]];
 const inspect=async label=>{
   for(const [width,height] of sizes){
     await page.setViewportSize({width,height});
     await page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame)});
     const result=await page.evaluate(()=>{
       const root=document.querySelector(".welcome")||document.documentElement;
       return [root.scrollWidth-root.clientWidth,...Array.from(document.querySelectorAll(".destinations>*,.top button,.control-row button,.quick button,.gate-actions button")).filter(b=>{
         const r=b.getBoundingClientRect();
         return r.width&&(r.left<0||r.right>innerWidth+1||r.bottom>innerHeight);
       }).map(el=>el.ariaLabel||el.innerText)];
     });
     assert(result[0]<=1&&result.length===1,JSON.stringify({label,width,result}));
     await page.screenshot({path:"artifacts/"+label+width+".png"});
   }
 };
 const click=name=>page.getByRole("button",{name,exact:true}).click();
 await page.goto(url);
 await inspect("start");
 await click("AI Studio");await click("Live Vision");
 await click("Start Camera");
 await page.locator(".processor-state").filter({hasText:"AI enhancement active"}).waitFor();
 await inspect("live");
 await click("Adjust");await click("Side by side");await click("Done");
 await page.locator(".side-by-side").waitFor();
 await click("Stop camera");
 await page.evaluate(()=>localStorage.setItem("fogsight.preferences.4",JSON.stringify({urdu:true})));
 await page.reload();
 await page.locator("html[dir=rtl]").waitFor();
 await inspect("urdu");
 await page.goto(url+"/about");
 await page.locator("input[type=range]").first().press("ArrowRight");
 await inspect("about");
 await page.evaluate(()=>localStorage.clear());
 await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException("Denied","NotAllowedError")}});
 await page.goto(url);await click("Start Camera");
 await page.getByRole("alert").filter({hasText:"Allow camera access"}).waitFor();
 const fresh=await browser.newPage({serviceWorkers:"block"});
 fresh.setDefaultTimeout(15000);
 await fresh.route("**/models/aodnet.onnx",route=>route.fulfill({status:404,body:"missing"}));
 await fresh.goto(url+"/?camera=1");
 await fresh.locator(".processor-state").filter({hasText:"Standard enhancement active"}).waitFor();
 await fresh.unroute("**/models/aodnet.onnx");
 await fresh.locator(".recover").click();
 await fresh.locator(".processor-state").filter({hasText:"AI enhancement active"}).waitFor();
 console.log("Missing model fallback and successful retry");
 await fresh.close();
 assert.deepEqual(errors,[]);
 console.log("Checked seven viewports, studio navigation, paired view, RTL, about and denied camera recovery UI");
}finally{await browser?.close();server.httpServer.close()}
