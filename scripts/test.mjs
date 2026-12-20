import assert from "node:assert/strict";
import {enhanceClassically,sceneStats,claheCpu} from "../src/processing/classical.ts";
const data = Uint8ClampedArray.from({length:240*135*4},(_,i)=>i%4===3?255:90+Math.floor(i/4)%130);
assert(sceneStats(new Uint8ClampedArray(4096)).low);
assert(!sceneStats(data).low);
const outputs = new Set();
for(const mode of ["auto","light","dense","night","glare","lane","lowlight","natural","original"]){
  const run = strength=>enhanceClassically(data,240,135,mode,strength,claheCpu,null);
  assert.deepEqual(run(0),data);
  const out = run(68);
  if(mode==="original") assert.deepEqual(out,data);
  outputs.add(Buffer.from(out).toString("base64"));
}
assert.equal(outputs.size,9);
console.log("Mode, bypass and scene checks passed");

const {lowLightCorrection}=await import("../src/processing/classical.ts");
const grey=new Uint8ClampedArray([0,0,0,255,64,64,64,255,255,255,255,255]);
const night=lowLightCorrection(grey,grey.slice(),68,true);
assert(night[0]===0 && night[4]>64 && night[8]<255);
assert(night[4]===night[5] && night[5]===night[6]);
const flat=new Uint8ClampedArray(100*100*4).fill(150);
assert(sceneStats(flat).low);
console.log("Shadow, highlight, neutral grey and low detail checks passed");

const {SceneController,adjust}=await import("../src/processing/controller.ts");
const controller=new SceneController();
assert.equal(controller.update(flat,100,sceneStats(flat)).scene,"uncertain");
assert(!controller.update(flat,100,sceneStats(flat)).moving);
controller.reset();
assert(controller.update(flat,100,sceneStats(flat)).moving);
const grade=data.slice();
adjust(grade,240,{brightness:100},0);
assert.deepEqual(grade,data);
adjust(grade,240,{brightness:50},1);
assert.equal(grade[0]-data[0],20);
console.log("Scene reset and image adjustment checks passed");

const dim=new Uint8ClampedArray(100*100*4);
for(let i=0;i<dim.length;i+=4)dim.set((i/4)%2?[16,16,16,255]:[72,72,72,255],i);
controller.reset();
const nightScene=controller.update(dim,100,sceneStats(dim));
assert.equal(nightScene.scene,"night");
assert(nightScene.shadows>0 && nightScene.strength>controller.update(flat,100,sceneStats(flat)).strength);
const {refineAiFrame:refine}=await import("../src/processing/classical.ts");
const corrected=refine(grey,new Uint8ClampedArray([0,0,0,255,78,72,25,255,230,228,220,255]),3,1,"auto",80,null,null);
assert(corrected[4]===corrected[5] && corrected[5]===corrected[6]);
console.log("Night scene, adaptive shadow response and chroma guard passed");
