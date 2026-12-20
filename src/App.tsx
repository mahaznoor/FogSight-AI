import {useEffect,useRef,useState} from "react";
import {AlertTriangle,Expand,Maximize2,Minimize2,Settings2,SwitchCamera,Undo2,WifiOff,X} from "lucide-react";
import {Welcome} from "./Welcome";
import {useSource} from "./useSource";
import {usePipeline} from "./usePipeline";
import {useMedia} from "./media/useMedia";
import {automatic,usePreferences,translator,type Change,type Prefs} from "./preferences";
import {usePwa} from "./pwa";
import {Settings} from "./Settings";
import {Viewfinder} from "./Viewfinder";
import {Controls,Tour} from "./Controls";

function App(){
  const {p,change:patch}=usePreferences();
  const [studio,setStudio]=useState(location.search.includes("studio=1"));
  const [peek,setPeek]=useState(false);
  const [pair,setPair]=useState(false);
  const [history,setHistory]=useState<Partial<Prefs>[]>([]);
  const change:Change=values=>{
    if(src.still||src.clip){
      const keys=["mode","intensity","tuning","method","ai"] as const;
      if(keys.some(k=>k in values)) setHistory(h=>[...h.slice(-29),Object.fromEntries(keys.map(k=>[k,p[k]]))]);
    }
    patch(values.mode==="auto"?{...automatic,...values}:values);
    if(values.comparison!==undefined||values.mode==="auto")setPair(false);
    if(values.mode||values.intensity===0)setPeek(false);
  };
  const t=translator(p.urdu);
  const app=usePwa();
  const src=useSource(p.cameraSize,p.urdu);
  const {live,still,clip,videoRef,cameraStatus,cameraError,setCameraError}=src;
  const media=useMedia({...p,zoom:src.zoom,layout:peek||p.mode==="original" || p.intensity===0?"original":p.layout});
  const pipe=usePipeline(p,src,media);
  const {raw,backend,modelStatus,metrics}=pipe;
  const [sheet,setSheet]=useState<"settings"|"tour"|null>(null);
  const [record,setRecord]=useState(false);
  const [minimal,setMinimal]=useState(false);
  const [fullscreen,setFullscreen]=useState(false);
  const [exporting,setExporting]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const exportingRef=useRef(false);
  const starting=cameraStatus==="starting";
  const close=()=>setSheet(null);
  const importFile=()=>input.current?.click();
  const stop=()=>{
    if(media.recording)media.stop();
    else if(media.busy)media.cancel();
    setSheet(null);setHistory([]);setPeek(false);setPair(false);setMinimal(false);setExporting(false);
    exportingRef.current=false;
  };
  src.onStop.current=stop;
  const start=()=>{
    patch({...automatic,forceWasm:false,resolution:0,layout:"enhanced"});
    setRecord(false);setStudio(false);
    void src.startCamera("environment");
  };
  const load=(file?:File)=>{
    if(!file||media.busy)return;
    setStudio(true);setRecord(false);
    patch({...automatic,comparison:true,layout:"enhanced"});
    void src.openClip(file);
  };
  useEffect(()=>{
    if(new URLSearchParams(location.search).has("camera")){
      const id=setTimeout(start,0);
      return ()=>clearTimeout(id);
    }
  },[]);
  useEffect(()=>{
    if(!starting)return;
    const timer=setTimeout(()=>{
      src.stopCamera();src.setStatus("error");
      setCameraError(t("Opening timed out. Check permissions or try another file.","وقت ختم ہوا۔ اجازت چیک کریں یا دوسری فائل آزمائیں۔"));
    },30000);
    return ()=>clearTimeout(timer);
  },[starting]);
  useEffect(()=>{
    const changeFull=()=>setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange",changeFull);
    return ()=>document.removeEventListener("fullscreenchange",changeFull);
  },[]);
  useEffect(()=>{
    const orient=screen.orientation as ScreenOrientation & {lock?:(s:string)=>Promise<void>};
    if(!fullscreen || !orient?.lock || p.orientation==="any")return;
    void orient.lock(p.orientation).catch(()=>setCameraError(t("Orientation unavailable.","سمت بدلنا دستیاب نہیں۔")));
    return ()=>orient.unlock?.();
  },[fullscreen,p.orientation]);
  useEffect(()=>{
    if(!live || !p.wake || !navigator.wakeLock)return;
    let active=true;
    let lock:WakeLockSentinel|undefined;
    void navigator.wakeLock.request("screen").then(token=>{
      if(!active)void token.release();else lock=token;
    }).catch(()=>setCameraError(t("Wake lock unavailable.","اسکرین روشن رکھنا دستیاب نہیں۔")));
    return ()=>{active=false;void lock?.release()};
  },[live,p.wake]);
  useEffect(()=>{
    if(!media.recording && exportingRef.current){
      videoRef.current?.pause();
      exportingRef.current=false;
      setExporting(false);
    }
  },[media.recording,videoRef]);
  useEffect(()=>{
    if(media.open && clip)videoRef.current?.pause();
  },[media.open,clip,videoRef]);
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.key==="Escape")setMinimal(false);
    };
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[]);
  const seek=(value:number)=>{
    const v=videoRef.current!;
    pipe.invalidate();
    try{v.currentTime=Math.max(0,Math.min(value,src.duration || value));src.setTime(v.currentTime)}
    catch{setCameraError(t("Seeking unavailable.","وقت بدلنا دستیاب نہیں۔"))}
  };
  const shutter=()=>{
    if(record&&!still&&media.supported)media.start();else media.photo(()=>{pipe.refresh.current=true});
    pipe.refresh.current=true;
  };
  const exportClip=async()=>{
    const v=videoRef.current!;
    v.pause();
    seek(0);
    if(!media.start(v))return;
    exportingRef.current=true;
    setExporting(true);
    try{await v.play()}catch{media.cancel();setCameraError(t("Cannot export this video.","ویڈیو برآمد نہیں ہو سکتی۔"))}
  };
  const ended=()=>{if(exportingRef.current)media.stop()};
  const toggleFull=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{setCameraError(t("Fullscreen unavailable.","فل اسکرین دستیاب نہیں۔"))}
  };
  const failed=p.ai&&!raw&&p.mode!=="lane"&&(modelStatus==="error"||modelStatus==="unavailable");
  const state=peek||raw?t("Original view","اصل منظر"):!metrics?t("Preparing enhancement","بہتری کی تیاری"):!p.ai||p.mode==="lane"||failed?
    t("Standard enhancement active","عام بہتری فعال"):backend==="aodnet"?t("AI enhancement active","اے آئی بہتری فعال"):t("Preparing enhancement","بہتری کی تیاری");
  const scene={night:t("Night","رات"),clear:t("Clear","صاف"),light:t("Light haze","ہلکی دھند"),moderate:t("Moderate haze","درمیانی دھند"),dense:t("Dense haze","گہری دھند"),uncertain:""}[pipe.scene];
  const preparing=!raw&&!peek&&p.ai&&p.mode!=="lane"&&!failed&&backend!=="aodnet";
  const ready=raw||!!metrics;
  const brand=<div className="brand" dir="ltr"><img src="/icons/icon.svg" alt=""/><strong>FogSight <em>AI</em></strong></div>;
  const gallery=()=>{if(clip)videoRef.current?.pause();media.gallery()};
  const errorText=cameraError;
  const editing=clip||still;
  return <main onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!sheet&&!media.open)load(e.dataTransfer.files[0])}} className={"studio "+(live?"live":"idle")+(minimal?" minimal":"")}>
    <input type="file" aria-label={t("Choose local file","فائل منتخب کریں")} ref={input} hidden accept="video/*,image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/bmp"
      onChange={e=>{const file=e.target.files?.[0];e.target.value="";load(file)}}/>
    <Viewfinder peek={peek} pair={pair} p={p} src={src} pipe={pipe} ended={ended} exporting={exporting} hideable={!media.busy} toggle={()=>setMinimal(v=>!v)}/>
    {live&&!minimal && <header className="top">
      {brand}
      {editing&&<b className="editing">{t("AI Studio","اے آئی اسٹوڈیو")}</b>}
      <div className="tools">
        {editing?<button aria-label={t("Undo","واپس")} disabled={!history.length||media.busy} onClick={()=>{patch(history.at(-1)!);setHistory(history.slice(0,-1))}}><Undo2/></button>:
          src.lenses.length>1&&<button aria-label={t("Switch camera","کیمرہ بدلیں")} disabled={media.busy} onClick={()=>void src.startCamera(src.facing==="user"?"environment":"user")}><SwitchCamera/></button>}
        {document.fullscreenEnabled&&<button aria-label={fullscreen?t("Exit fullscreen","فل اسکرین بند کریں"):t("Fullscreen","فل اسکرین")} onClick={toggleFull}>{fullscreen?<Minimize2/>:<Maximize2/>}</button>}
        <button aria-label={t("Settings","ترتیبات")} disabled={media.busy} onClick={()=>setSheet("settings")}><Settings2/></button>
      </div>
    </header>}
    {!live?<Welcome studio={studio} openStudio={value=>{src.stopCamera();setStudio(value)}} urdu={p.urdu}
      gallery={gallery} start={start} starting={starting} cancel={src.stopCamera} settings={()=>setSheet("settings")}
      importFile={importFile} tour={()=>setSheet("tour")} online={app.online} ready={app.ready}
      error={cameraStatus==="error"?errorText:""} update={app.updateAvailable&&!media.busy&&!media.open&&!starting?app.update:undefined}/>:<>
      {minimal?<button className="reveal" aria-label={t("Show controls","کنٹرول دکھائیں")} onClick={()=>setMinimal(false)}><Expand/></button>:<>
        <aside className="status-row">
          <div className="processor-state">{preparing?<img className="pulse" width="20" src="/icons/icon.svg" alt=""/>:<i className={!peek&&!raw&&backend==="aodnet"?"active":""}/>}<span>{state}</span></div>
          {!peek&&!raw&&metrics&&scene&&p.mode==="auto"&&<span>{scene}</span>}
          {(!app.online)&&<WifiOff size={14}/>}
        </aside>
        {failed&&!media.busy&&<button className="recover" onClick={pipe.retry}>{t("AI unavailable · Retry","اے آئی دستیاب نہیں · دوبارہ کوشش")}</button>}
        <Controls peek={peek} setPeek={setPeek} pair={pair} setPair={setPair} src={src} media={media} p={p} change={change} record={record} setRecord={setRecord} seek={seek} shutter={shutter} exportClip={()=>void exportClip()} importFile={importFile} ready={ready}/>
      </>}
      {(!raw&&pipe.low||cameraError)&&<div className="warning" role="status">{errorText||t("Too little detail · Unreliable view","تفصیل ناکافی ہے۔ منظر قابل بھروسا نہیں")}{cameraError&&<button aria-label={t("Dismiss","بند کریں")} onClick={()=>setCameraError("")}><X/></button>}</div>}
    </>}
    <footer className="safety-strip"><AlertTriangle/>{t("Parked use only. Not a driving aid.","صرف کھڑی گاڑی میں استعمال کریں۔ ڈرائیونگ کے لیے نہیں۔")}</footer>
    <div className="sr-only" aria-live="polite">{live?state:""}</div>
    {sheet==="settings"&&<Settings p={p} change={change} src={src} pipe={pipe} media={media} app={app} close={close} tour={()=>setSheet("tour")}/>}
    {sheet==="tour"&&<Tour urdu={p.urdu} close={close}/>}
    {media.overlay}
  </main>
}
export default App;
