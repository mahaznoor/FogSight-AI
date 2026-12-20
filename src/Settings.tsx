import {useEffect,useRef,useState,type ReactNode} from "react";
import {Aperture,ChevronDown,Clapperboard,Gauge,HelpCircle,Settings2,SlidersHorizontal,X} from "lucide-react";
import {modes,automatic,defaults,translator,type Prefs,type Change} from "./preferences";
import type {useSource} from "./useSource";
import type {usePipeline} from "./usePipeline";
import type {usePwa} from "./pwa";
import {videoFormats,type useMedia} from "./media/useMedia";

type Props={p:Prefs;change:Change;src:ReturnType<typeof useSource>;pipe:ReturnType<typeof usePipeline>;app:ReturnType<typeof usePwa>;media:ReturnType<typeof useMedia>;close:()=>void;tour:()=>void};
export function Sheet({label,close,children}:{label:string;close:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const d=ref.current!;d.showModal();return()=>d.close()},[]);
  return <dialog className="sheet" ref={ref} aria-label={label} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="sheet-body"><header><h2>{label}</h2><button aria-label={document.documentElement.lang==="ur"?"بند کریں":"Close settings"} onClick={close}><X/></button></header>{children}</div>
  </dialog>
}

export function Range({label,value,set,min=0,max=100,step=1,unit=""}:{label:string;value:number;set:(v:number)=>void;min?:number;max?:number;step?:number;unit?:string}){
  return <label className="range"><span>{label}</span><output dir="ltr">{+value.toFixed(2)}{unit}</output>
    <input aria-label={label} dir="ltr" type="range" min={min} max={max} step={step} value={value} onChange={e=>set(+e.target.value)}/></label>
}
function Switch({label,on,toggle}:{label:string;on:boolean;toggle:()=>void}){
  return <button className="row" role="switch" aria-checked={on} onClick={toggle}>{label}<i/></button>
}
function Menu({name,value,on,choices}:{name:string;value:number|string;on:(v:string)=>void;choices:[number|string,string][]}){
  return <label className="row">{name}<select aria-label={name} value={value} onChange={e=>on(e.target.value)}>
    {choices.map(([v,title])=><option key={v} value={v}>{title}</option>)}</select></label>
}
export function Settings({p,change,src,pipe,app,media,close,tour}:Props){
  const t=translator(p.urdu);
  const {caps,track}=src;
  const hardware=track?.getSettings() as Record<string,number|string>|undefined;
  const [dims,setDims]=useState([innerWidth,innerHeight]);
  useEffect(()=>{const resize=()=>setDims([innerWidth,innerHeight]);window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize)},[]);
  const group=(Icon:typeof Gauge,label:string,body:ReactNode)=><details><summary><Icon size={19}/>{label}<ChevronDown size={17}/></summary><section>{body}</section></details>;
  const sw=(key:"ai"|"grid"|"comparison"|"sound"|"haptic"|"forceWasm"|"wake"|"stats",label:string)=><Switch label={label} on={p[key]} toggle={()=>change({[key]:!p[key]})}/>;
  const adjustments={
    fog:t("Fog reduction","دھند میں کمی"),noise:t("Noise reduction","شور میں کمی"),sharpness:t("Sharpness","تیزی"),
    contrast:t("Contrast","تضاد"),brightness:t("Brightness","چمک"),saturation:t("Saturation","رنگ کی شدت"),
    temperature:t("Colour temperature","رنگ کا درجہ حرارت"),highlights:t("Highlight suppression","تیز روشنی میں کمی"),shadows:t("Shadow recovery","سایوں کی تفصیل")
  };
  return <Sheet label={t("Settings","ترتیبات")} close={close}>
    {group(SlidersHorizontal,t("Enhancement","بہتری"),<>
      {sw("ai",t("AI enhancement","اے آئی بہتری"))}
      <Switch label={t("Automatic enhancement","خودکار بہتری")} on={p.mode==="auto"} toggle={()=>change({mode:p.mode==="auto"?"natural":"auto"})}/>
      <Menu name={t("Mode","موڈ")} value={p.mode} choices={Object.entries(modes).map(([k,v])=>[k,v[+p.urdu]])} on={mode=>change({mode:mode as Prefs["mode"]})}/>
      <button className="link" onClick={()=>{change({...automatic,resolution:0,forceWasm:false});pipe.retry()}}>{t("Reset to Automatic","خودکار بحالی")}</button>
      <Range label={t("Intensity","شدت")} value={p.intensity} set={intensity=>change({intensity})} unit="%"/>
      {(Object.keys(adjustments) as (keyof typeof adjustments)[]).map(k=><Range key={k} label={adjustments[k]} value={p.tuning[k]} min={["noise","highlights","shadows"].includes(k)?0:-100} set={v=>change({tuning:{...p.tuning,[k]:v}})}/>)}
      <button className="link" onClick={()=>change({tuning:defaults.tuning,intensity:68})}>{t("Reset adjustments","رنگ اور شدت بحال کریں")}</button>
    </>)}
    {group(Aperture,t("Camera","کیمرا"),<>
      {src.lenses.length>1 && <Menu name={t("Camera device","کیمرا منتخب کریں")} value={String(hardware?.deviceId??"")} choices={src.lenses.map((l,i)=>[l.deviceId,l.label||"Camera "+(i+1)])} on={v=>{close();void src.startCamera(src.facing,v)}}/>}
      <Menu name={t("Requested resolution","مطلوبہ ریزولوشن")} value={p.cameraSize} choices={[[640,"640 × 360"],[1280,"1280 × 720"],[1920,"1920 × 1080"]]} on={v=>{change({cameraSize:+v});if(track){close();void src.startCamera(src.facing,track.getSettings().deviceId,+v)}}}/>
      {track && <p>{t("Camera stream","کیمرا اسٹریم")} <bdi>{hardware?.width} × {hardware?.height}</bdi></p>}
      {(["exposureCompensation","focusDistance","zoom"] as const).map(key=>{
        const range=caps?.[key];
        if(!range || range.max<=range.min || (key==="focusDistance" && !caps?.focusMode?.includes("manual")))return null;
        return <label className="row" key={key}>{key==="zoom"?t("Device zoom","کیمرے کا زوم"):key==="focusDistance"?t("Manual focus","دستی فوکس"):t("Exposure","ایکسپوژر")}
          <input type="range" min={range.min} max={range.max} step={range.step||"any"} defaultValue={hardware?.[key]??range.min}
            onChange={e=>void src.apply({[key]:+e.target.value,...(key==="focusDistance"?{focusMode:"manual"}:{})})}/></label>
      })}
      {caps?.focusMode?.includes("continuous") && <button className="link" onClick={()=>void src.apply({focusMode:"continuous"})}>{t("Restore autofocus","خودکار فوکس بحال کریں")}</button>}
      {caps?.torch && <Switch on={src.torch} label={t("Flashlight","ٹارچ")} toggle={()=>void src.apply({torch:!src.torch})}/>}
      <Range label={t("Digital zoom","ڈیجیٹل زوم")} min={1} max={4} step={.1} value={src.zoom} set={src.setZoom} unit="×"/>
      {sw("grid",t("Grid","گرڈ"))}{sw("comparison",t("Compare","موازنہ"))}
      {screen.orientation && "lock" in screen.orientation && document.fullscreenEnabled && <>
        <Menu name={t("Fullscreen orientation","فل اسکرین کی سمت")} value={p.orientation} choices={[["any",t("Auto","خودکار")],["portrait",t("Portrait","عمودی")],["landscape",t("Landscape","افقی")]]} on={orientation=>change({orientation})}/>
      </>}
      {src.live && track && <button className="link" onClick={()=>{close();void src.startCamera(src.facing,track.getSettings().deviceId)}}>{t("Restart camera","کیمرا دوبارہ چلائیں")}</button>}
    </>)}
    {group(Clapperboard,t("Photos & video","تصاویر اور ویڈیو"),<>
      <Menu name={t("Capture","کیپچر")} value={p.layout} on={v=>change({layout:v as Prefs["layout"]})} choices={[["enhanced",t("Enhanced","بہتر")],["original",t("Original","اصل")],["comparison",t("Side by side","ساتھ ساتھ")]]}/>
      <Menu name={t("Photo format","تصویر کی قسم")} value={p.format} on={v=>change({format:v as Prefs["format"]})} choices={[["image/jpeg","JPEG"],["image/png","PNG"]]}/>
      {p.format==="image/jpeg" && <Range label={t("JPEG quality","تصویر کا معیار")} min={40} unit="%" value={Math.round(p.quality*100)} set={v=>change({quality:v/100})}/>}
      {media.supported && <Menu name={t("Video format","ویڈیو کی قسم")} value={videoFormats.includes(p.videoFormat)?p.videoFormat:videoFormats[0]} on={videoFormat=>change({videoFormat})} choices={videoFormats.map(v=>[v,v.split("/")[1].toUpperCase()])}/>}
      {media.settings}
      {"AudioContext" in window && sw("sound",t("Shutter sound","شٹر کی آواز"))}
      {"vibrate" in navigator && sw("haptic",t("Vibration","وائبریشن"))}
    </>)}
    {group(Gauge,t("Performance","کارکردگی"),<>
      <Menu name={t("Profile","پروفائل")} value={p.profile} choices={[["auto",t("Automatic","خودکار")],["balanced",t("Balanced","متوازن")],["performance",t("Performance","تیز")],["quality",t("Quality","معیار")],["eco",t("Battery saver","بیٹری کی بچت")]]} on={profile=>change({profile})}/>
      <Menu name={t("Processing resolution","پروسیسنگ ریزولوشن")} value={p.resolution} on={v=>change({resolution:+v})}
        choices={[[0,t("Auto","خودکار")],...[256,320,480,640,1280].map(w=>[w,w+" px"] as [number,string])]}/>
      {pipe.hasGL && <Menu name={t("Restoration","بحالی")} value={p.method} choices={[[1,t("Guided HD","گائیڈڈ ایچ ڈی")],[2,t("Bilateral HD","بائی لیٹرل ایچ ڈی")],[0,t("Standard","معیاری")]]} on={v=>change({method:+v})}/>}
      {p.ai && sw("forceWasm",t("Force WASM","صرف WASM"))}

      {"wakeLock" in navigator && sw("wake",t("Keep screen awake","اسکرین روشن رکھیں"))}
    </>)}
    {group(Gauge,t("Developer diagnostics","تکنیکی معلومات"),<>
      <p dir="ltr">{src.live&&!pipe.raw&&!src.still&&!src.paused&&pipe.fps?Math.round(pipe.fps)+" FPS · ":""}{pipe.metrics?Math.round(pipe.latency)+" ms":"—"}</p>
      <p dir="ltr">{pipe.modelStatus} · {pipe.modelDetail}</p>
      {track&&<p dir="ltr">{track.getSettings().width} × {track.getSettings().height} · {Object.keys(caps||{}).join(", ")}</p>}
      {navigator.hardwareConcurrency>0&&<p>{t("Logical processors","منطقی پروسیسر")} {navigator.hardwareConcurrency}</p>}
      <p>{t("Provider test","پرووائیڈر ٹیسٹ")} 320×180 · <bdi>{pipe.calibration||"—"}</bdi></p>
      <p>{t("Processing grid / output","پروسیسنگ / نتیجہ")} <bdi>{pipe.metrics||"—"}</bdi></p>
      <p>{t("Display","ڈسپلے")} <bdi>{dims.join(" × ")} CSS px · {pipe.hasGL?"WebGL2":"2D"}</bdi></p>
    </>)}
    {group(Settings2,t("Application","ایپ"),<>
      <Menu name={t("Language","زبان")} value={p.urdu?"ur":"en"} choices={[["en","English"],["ur","اردو"]]} on={v=>change({urdu:v==="ur"})}/>
      <p>{app.online?t("Online","آن لائن"):t("Offline","آف لائن")} · {app.ready?t("Offline AI ready","آف لائن اے آئی تیار ہے"):t("Offline AI cache unverified","آف لائن کیش کی تصدیق نہیں ہوئی")}</p>
      <button className="link" onClick={()=>{close();media.gallery()}}>{t("Manage gallery","گیلری کھولیں")} · {media.storage}</button>
      {app.canInstall?<button className="link" onClick={app.install}>{t("Install FogSight","فوگ سائٹ انسٹال کریں")}</button>:<p>{t("Android: choose Install app from the browser menu if offered. iPhone: Safari → Share → Add to Home Screen.","اینڈرائیڈ کے مینو میں انسٹال منتخب کریں۔ آئی فون پر سفاری میں شیئر سے ہوم اسکرین میں شامل کریں۔")}</p>}
      {app.updateAvailable && <button className="link" disabled={src.cameraStatus!=="idle" || media.open || media.busy} onClick={app.update}>{t("Update when camera is closed","کیمرا بند کر کے اپ ڈیٹ کریں")}</button>}
      <button className="link" onClick={()=>{if(confirm(t("Reset preferences? Saved media stays.","ترتیبات بحال کریں؟ محفوظ میڈیا باقی رہے گا۔"))){change(defaults);src.setZoom(1);close()}}}>{t("Reset preferences","ترتیبات بحال کریں")}</button>
    </>)}
    {group(HelpCircle,t("Help, privacy & about","مدد، رازداری اور تعارف"),<>
      <a href="/about" className="link">{t("About Technology","ٹیکنالوجی کا تعارف")}</a>
      <p>{t("How does it work? AOD-Net estimates corrections locally. HD modes apply them to original pixels. Classical processing remains available if AI fails.","اے او ڈی نیٹ اسی آلے پر بہتری کا اندازہ لگاتا ہے۔ ایچ ڈی میں اصل پکسل استعمال ہوتے ہیں۔ اے آئی نہ چلے تو روایتی طریقہ دستیاب ہے۔")}</p>
      <p>{t("Where are files saved? Only Save to gallery stores media in this browser. Download a copy before clearing site data. Microphone audio requires your permission.","صرف گیلری میں محفوظ کریں سے میڈیا اس براؤزر میں محفوظ ہوتا ہے۔ ڈیٹا صاف کرنے سے پہلے ڈاؤن لوڈ کریں۔ مائیکروفون کے لیے آپ کی اجازت ضروری ہے۔")}</p>
      <p>{t("Why is my view uncertain? Low contrast or clipped light can hide detail. Enhancement may introduce errors. Never rely on it for driving.","کم تضاد یا زیادہ روشنی تفصیل چھپا سکتی ہے۔ بہتری میں غلطیاں ممکن ہیں۔ ڈرائیونگ میں اس پر اعتماد نہ کریں۔")}</p>
      <button className="link" onClick={tour}>{t("Start quick tour","مختصر رہنمائی")}</button>
    </>)}
  </Sheet>
}
