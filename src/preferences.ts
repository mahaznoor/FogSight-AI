import { useEffect, useState } from "react";
import type { CameraMode,Tuning } from "./types";

export const modes = {
  auto:["Auto","خودکار"],light:["Light fog","ہلکی دھند"],dense:["Dense fog","گہری دھند"],
  night:["Night","رات"],glare:["Glare","چکاچوند"],lane:["Lane contrast","لکیروں کا تضاد"],
  lowlight:["Low light","کم روشنی"],natural:["Natural","قدرتی"],original:["Original","اصل"]
} satisfies Record<CameraMode,string[]>;
export const defaults = {
  urdu:false,ai:true,forceWasm:false,method:1,intensity:68,resolution:0,cameraSize:1280,
  grid:false,comparison:false,stats:false,wake:false,orientation:"any",sound:false,haptic:false,
  profile:"auto",mode:"auto" as CameraMode, layout:"enhanced" as "original"|"enhanced"|"comparison",
  format:"image/jpeg" as "image/jpeg"|"image/png",quality:.92,videoFormat:"",
  tuning:{fog:0,noise:0,sharpness:0,contrast:0,brightness:0,saturation:0,temperature:0,highlights:0,shadows:0} as Tuning
};
export type Prefs=typeof defaults;
export type Change=(values:Partial<Prefs>)=>void;
const key="fogsight.preferences.4";
function initial():Prefs{
  try{
    const saved=JSON.parse(localStorage.getItem(key) || "{}");
    const p={...defaults};
    for(const k of Object.keys(defaults) as (keyof Prefs)[]){
      if(k!=="tuning" && typeof saved[k]===typeof defaults[k])Object.assign(p,{[k]:saved[k]});
    }
    if(!Object.hasOwn(modes,p.mode))p.mode="auto";
    p.tuning={...defaults.tuning,...saved.tuning};
    return p;
  }catch{return defaults}
}
export function usePreferences(){
  const [p,set]=useState(initial);
  useEffect(()=>{
    document.documentElement.lang=p.urdu?"ur":"en";
    document.documentElement.dir=p.urdu?"rtl":"ltr";
    const timer=setTimeout(()=>{try{localStorage.setItem(key,JSON.stringify(p))}catch{/* private session */}},150);
    return ()=>clearTimeout(timer);
  },[p]);
  const change:Change=patch=>set(v=>({...v,...patch}));
  return {p,change};
}
export type Translate=(en:string,ur:string)=>string;
export const translator=(urdu:boolean):Translate=>(en,ur)=>urdu?ur:en;
export function clock(seconds:number){
  const n=Number.isFinite(seconds)?Math.floor(seconds):0;
  return Math.floor(n/60).toString().padStart(2,"0")+":"+(n%60).toString().padStart(2,"0");
}

export const automatic:Partial<Prefs>={
  mode:"auto",ai:true,intensity:defaults.intensity,method:1,tuning:defaults.tuning,
  comparison:false
};
