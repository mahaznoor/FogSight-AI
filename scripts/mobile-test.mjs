import { button, state, openSettings, closeSettings } from "./controls.mjs";
import { chromium } from "../artifacts/node_modules/playwright-core/index.mjs";
import { preview } from "vite";
import assert from "node:assert/strict";
const server=await preview({preview:{host:"127.0.0.1",port:4280,strictPort:true}});
const browser=await chromium.launch({channel:"msedge",args:["--use-fake-device-for-media-stream=fps=30","--use-fake-ui-for-media-stream"]});
try {
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:412,height:915}});
  await page.goto("http://127.0.0.1:4280");
  await button(page,"Start Camera").click();
  await state(page).waitFor();
  for(const [width,height] of [[412,915],[915,412],[390,844],[844,390],[360,740],[740,360],[320,640]]){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(300);
    const outside=await page.evaluate(()=>{
      const rects=[".status-row",".tools",".control-row",".safety-strip",'[aria-label="Stop camera"]'].map(s=>[s,document.querySelector(s).getBoundingClientRect()]);
      const [,a]=rects[0], [,b]=rects[1];
      const errors=rects.filter(([,r])=>r.x<0 || r.y<0 || r.right>innerWidth+1 || r.bottom>innerHeight+1).map(([s])=>s);
      if(a.right>b.left && b.right>a.left && b.bottom>a.top && a.bottom>b.top)errors.push("status overlap");
      return errors;
    });
    console.log(width,height,outside);
    assert.deepEqual(outside,[]);
  }
  await openSettings(page);
  await page.getByLabel("Profile",{exact:true}).selectOption("eco");
  await closeSettings(page);
  await page.waitForFunction(()=>document.querySelector(".enhanced-canvas").width===640);
  await button(page,"Stop camera").click();
}finally{await browser.close();server.httpServer.close()}
