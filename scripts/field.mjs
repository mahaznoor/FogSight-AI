import { state, openSettings, closeSettings } from "./controls.mjs";
// Only run on the two licensed test files listed in PHASE3_REPORT.md.
import {chromium} from "../artifacts/node_modules/playwright-core/index.mjs";
import {preview} from "vite";
import {writeFileSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
mkdirSync("comparisons",{recursive:true});
const server=await preview({preview:{host:"127.0.0.1",port:4250,strictPort:true}});
const browser=await chromium.launch({channel:"msedge"});
try {
  for (const [name,mode,offset] of [["day","Auto",1],["road","Night",15],["road","Glare",35],["road","Glare",60]]) {
    const page=await browser.newPage({serviceWorkers:"block",viewport:{width:412,height:915}});
    page.on("pageerror",e=>console.error(String(e)));
    await page.addInitScript(()=>{
      const original=WebGL2RenderingContext.prototype.drawArrays;
      WebGL2RenderingContext.prototype.drawArrays=function(...args) {
        const result=original.apply(this,args);
        if(window.collect && this.canvas.classList.contains("enhanced-canvas"))window.collect(this.canvas);
        return result;
      };
    });
    await page.goto("http://127.0.0.1:4250");
    await page.locator("input[type=file]").first().setInputFiles("artifacts/"+name+".webm");
    await state(page).waitFor();
    await page.getByRole("button",{name:"Adjust",exact:true}).click();
    await page.getByRole("tab",{name:mode,exact:true}).click();
    await openSettings(page);
    await page.getByLabel("Processing resolution").selectOption("320");
    await closeSettings(page);
    await page.evaluate(t=>{document.querySelector("video").currentTime=t},offset);
    await page.waitForTimeout(850);
    const res=await page.evaluate(async ({mode,name})=>{
      const c=document.createElement("canvas");
      c.width=1280; c.height=418;
      const ctx=c.getContext("2d",{willReadFrequently:true});
      const stream=c.captureStream(20);
      const recorder=new MediaRecorder(stream,{mimeType:"video/webm",videoBitsPerSecond:4000000});
      const done=new Promise(resolve=>recorder.ondataavailable=e=>resolve(e.data));
      let n=0,jpg="",samples=[];
      const video=document.querySelector("video");
      function stats(x) {
        const p=ctx.getImageData(x,30,640,360).data;
        let sum=0,ss=0,hi=0,black=0,edge=0;
        for(let i=0;i<p.length;i+=4){
          const y=(p[i]+2*p[i+1]+p[i+2])/4;
          sum+=y;ss+=y*y;hi+=y>=245;black+=y<8;
          if(i%2560)edge+=Math.abs(y-(p[i-4]+2*p[i-3]+p[i-2])/4);
        }
        const count=p.length/4;
        return [sum/count,Math.sqrt(ss/count-(sum/count)**2),100*hi/count,100*black/count,edge/count];
      }
      const start=video.currentTime;
      window.collect=out=>{
        const src=document.querySelector(".paired");
        if(src.width!==out.width || src.height!==out.height)throw Error("Pair size mismatch");
        ctx.fillStyle="#0c0d10";ctx.fillRect(0,0,c.width,c.height);
        ctx.drawImage(src,0,30,640,360);ctx.drawImage(out,640,30,640,360);
        ctx.font="bold 15px system-ui";ctx.fillStyle="#ffd08a";
        ctx.fillText("ORIGINAL",12,20);ctx.fillText("FOGSIGHT  /  "+mode.toUpperCase()+"  /  GUIDED HD",652,20);
        ctx.font="13px system-ui";ctx.fillStyle="#fff";
        ctx.fillText("Parked use only. Not a driving aid.   |   "+
          (name==="day"?"Alabama Extension / CC0":"On the Road - Foggy Ljubljana / Renato Lozinsek / CC BY 3.0 / Wikimedia Commons")+
          "   |   Cropped in time, muted, scaled and processed",12,409);
        if(n%12===0)samples.push([stats(0),stats(640)]);
        if(n===8)jpg=c.toDataURL("image/jpeg",0.92);
        n++;
      };
      recorder.start();
      await new Promise(r=>setTimeout(r,5000));
      window.collect=null;recorder.stop();
      const blob=await done;
      stream.getTracks().forEach(t=>t.stop());
      const webm=await new Promise(resolve=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.readAsDataURL(blob);
      });
      return {n,start,end:video.currentTime,samples,jpg,webm};
    },{mode,name});
    const {jpg,webm,...metrics}=res;
    assert(jpg && webm && metrics.samples.length>1);
    const base="comparisons/"+name+"-"+mode+(offset===60?"-60":"");
    for (const [ext,data] of [["jpg",jpg],["webm",webm]])writeFileSync(base+"."+ext,Buffer.from(data.split(",")[1],"base64"));
    writeFileSync(base+".json",JSON.stringify(metrics,null,2));
    console.log(base,metrics.n,metrics.start,metrics.end,await page.locator(".processor-state").innerText());
    await page.close();
  }
} finally {await browser.close();server.httpServer.close()}
