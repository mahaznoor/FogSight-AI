import { chromium } from "../artifacts/node_modules/playwright-core/index.mjs";
import { preview } from "vite";
import ts from "typescript";
import { readFileSync,readdirSync } from "node:fs";
const browser=await chromium.launch({channel:"msedge",args:["--disable-gpu"]});
try {
  for(const dir of process.argv.slice(2)){
    const server=await preview({build:{outDir:dir},preview:{host:"127.0.0.1",port:4221,strictPort:true}});
    const page=await browser.newPage({serviceWorkers:"block"});
    await page.route("**/pairs.bin",r=>r.fulfill({path:process.env.PAIR_FILE || "artifacts/pairs.bin"}));
    await page.route("**/presenter.js",r=>r.fulfill({contentType:"application/javascript",body:ts.transpileModule(
      readFileSync("src/lib/webglPresenter.ts","utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}
    ).outputText}));
    await page.goto("http://127.0.0.1:4221");
    const workerFile=readdirSync(dir+"/assets").find(f=>f.startsWith("vision.worker"));
    console.log(dir,await page.evaluate(async ([file,dir])=>{
      const pairs=new Uint8Array(await (await fetch("/pairs.bin")).arrayBuffer());
      const size=640*360*4;
      if(pairs.length!==size*20)throw Error("Expected ten full pairs");
      function score(src,ref){
        let mse=0, chroma=0,grad=0;
        for(let i=0;i<size;i+=4){
          for(let c=0;c<3;c++) mse+=(src[i+c]-ref[i+c])**2;
          for(const c of [0,2]) chroma+=Math.abs(src[i+c]-src[i+1]-ref[i+c]+ref[i+1]);
          if(i%2560)grad+=Math.abs(src[i+1]-src[i-3]-ref[i+1]+ref[i-3]);
        }
        return [10*Math.log10(255**2/(mse/(size*0.75))),chroma/(size/2),grad/(639*360)];
      }
      const results={};
      const {WebGlPresenter}=await import("/presenter.js");
      function canvas(w,h) {
        const c=document.createElement("canvas");
        c.width=w;c.height=h;
        return c;
      }
      const full=canvas(640,360), small=canvas(320,180), screen=canvas(640,360), readback=canvas(640,360);
      const presenter=new WebGlPresenter(screen);
      const stripes=new Uint8ClampedArray(size);
      for(let i=0;i<size;i+=4) {
        const value=(i&4)?160:96;
        stripes.set([value,value,value,255],i);
      }
      full.getContext("2d").putImageData(new ImageData(stripes,640,360),0,0);
      const neutral=new Uint8ClampedArray(320*180*4).fill(128);
      for(const method of [1,2]) {
        presenter.render(neutral,320,180,full,method);
        const ctx=readback.getContext("2d");
        ctx.drawImage(screen,0,0);
        const restored=ctx.getImageData(0,0,640,360).data;
        if(restored.some((x,i)=>Math.abs(x-stripes[i])>1))throw Error("Lost fine detail on neutral correction");
      }
      for(const test of ["input","classical","aodnet","scaled320",...(dir==="dist"?["guided320","bilateral320","guided256"]:[])]){
        const engine=test.endsWith("320") || test.endsWith("256") ? "aodnet" : test;
        const restoration=test.startsWith("guided")?1:test.startsWith("bilateral")?2:0;
        const width=test.endsWith("256")?256:test.endsWith("320")?320:640,height=width*9/16;
        small.width=width;small.height=height;
        const sum=[0,0,0];
        const worker=new Worker("/assets/"+file,{type:"module"});
        for(let i=0;i<10;i++){
          const src=pairs.slice(2*i*size,(2*i+1)*size);
          const ref=pairs.subarray((2*i+1)*size,(2*i+2)*size);
          full.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(src),640,360),0,0);
          small.getContext("2d").drawImage(full,0,0,width,height);
          const pixels=small.getContext("2d").getImageData(0,0,width,height).data;
          let out=src;
          if(engine!=="input"){

            out=await new Promise((resolve,reject)=>{
              const send=()=>worker.postMessage({type:"frame",width,height,restoration,mode:"auto",intensity:68,data:pixels.buffer});
              worker.onerror=()=>reject(Error("worker error"));
              worker.onmessage=({data:d})=>{
                if(d.type==="frame" && d.backend===engine)resolve(new Uint8Array(d.data));
                else if(d.type==="frame")setTimeout(send,100);
                else if(d.status!=="loading" && d.status!=="ready")reject(Error(d.detail));
              };
              if(i===0 && engine==="aodnet")worker.postMessage({type:"load-model",modelUrl:"/models/aodnet.onnx"});
              send();
            });

          }
          if(width!==640) {
            presenter.render(new Uint8ClampedArray(out),width,height,restoration?full:undefined,restoration);
            const ctx=readback.getContext("2d");
            ctx.drawImage(screen,0,0,640,360);
            out=ctx.getImageData(0,0,640,360).data;
          }
          score(out,ref).forEach((v,k)=>sum[k]+=v/10);
        }
        worker.terminate();
        results[test]=sum;
      }
      return results;
    },[workerFile,dir]));
    await page.close();
    await new Promise(resolve=>server.httpServer.close(resolve));
  }
}finally{await browser.close()}
