import {useEffect,useRef,useState} from "react";
import {Camera,ChevronFirst,ChevronLast,FolderOpen,Images,Pause,Play,RotateCcw,SlidersHorizontal,Eye,Columns2,SplitSquareHorizontal,Sparkles,X,Video,Sun,ArrowDownToLine} from "lucide-react";
import type {useSource} from "./useSource";
import type {useMedia} from "./media/useMedia";
import type {CameraMode} from "./types";
import {translator,modes,clock,type Prefs,type Change} from "./preferences";
import {Sheet} from "./Settings";

export function Modes({p,change}:{p:Prefs;change:Change}){
  const bar=useRef<HTMLDivElement>(null);
  const choices=Object.keys(modes) as CameraMode[];
  useEffect(()=>{
    bar.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({block:"nearest",inline:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  },[p.mode,p.urdu]);
  return <div className="modes" ref={bar} role="tablist" aria-label={p.urdu?"منظر":"Enhancement mode"} onKeyDown={e=>{
    if(!["ArrowLeft","ArrowRight"].includes(e.key))return;
    e.preventDefault();
    const index=(choices.indexOf(p.mode)+choices.length+((e.key==="ArrowRight")!==p.urdu?1:-1))%choices.length;
    change({mode:choices[index]});
    (bar.current!.children[index] as HTMLButtonElement).focus();
  }}>{choices.map(mode=><button key={mode} role="tab" aria-selected={p.mode===mode} tabIndex={p.mode===mode?0:-1} onClick={()=>change({mode})}>{modes[mode][+p.urdu]}</button>)}</div>
}

type Source=ReturnType<typeof useSource>;
type Media=ReturnType<typeof useMedia>;
type Props={peek:boolean;setPeek:(v:boolean)=>void;pair:boolean;setPair:(v:boolean)=>void;src:Source;media:Media;p:Prefs;change:Change;shutter:()=>void;record:boolean;
  setRecord:(v:boolean)=>void;importFile:()=>void;seek:(n:number)=>void;exportClip:()=>void;ready:boolean};
export function Controls({peek,setPeek,pair,setPair,src,media,p,change,shutter,record,setRecord,importFile,seek,exportClip,ready}:Props){
  const t=translator(p.urdu);
  const {time,duration,clip,still}=src;
  const [expanded,expand]=useState(false);
  const wasPeeking=useRef(false);
  const press=useRef(0);
  const bypass=p.mode==="original"||p.intensity===0;
  const finite=Number.isFinite(duration)&&duration>0;
  const video=record&&!still&&media.supported;
  const recording=media.recording;
  const pause=()=>{
    if(media.paused)media.resume();else media.pause();
    if(clip)void src.toggle();
  };
  const title=recording?t("Stop recording","ریکارڈنگ روکیں"):video?clip?t("Export video","ویڈیو برآمد کریں"):t("Start recording","ریکارڈنگ شروع کریں"):t("Take photo","تصویر لیں");
  return <div className="bottom-panel">
    {clip && !recording && <div className="transport" dir="ltr">
      <button aria-label={t("Restart playback","دوبارہ چلائیں")} onClick={()=>seek(0)}><RotateCcw/></button>
      {finite && src.paused && <button aria-label={t("Back 1/30 s","ایک قدم پیچھے")} onClick={()=>seek(time-1/30)}><ChevronFirst/></button>}
      <button aria-label={src.paused?t("Play","چلائیں"):t("Pause","روکیں")} onClick={()=>void src.toggle()}>{src.paused?<Play/>:<Pause/>}</button>
      {finite && src.paused && <button aria-label={t("Forward 1/30 s","ایک قدم آگے")} onClick={()=>seek(time+1/30)}><ChevronLast/></button>}
      <input aria-label={t("Seek","وقت")} disabled={!finite} type="range" step="any" min="0" max={finite?duration:1} value={finite?time:0} onChange={e=>seek(+e.target.value)}/>
      <small>{clock(time)}</small>
      <select aria-label={t("Playback speed","رفتار")} value={src.speed} onChange={e=>src.changeSpeed(+e.target.value)}>{[.25,.5,1,1.5,2].map(v=><option key={v} value={v}>{v}×</option>)}</select>
    </div>}
    {!recording&&<div className="quick">
      <button aria-label={peek?t("Enhanced","بہتر"):t("Original","اصل")} aria-pressed={peek||bypass} disabled={bypass||media.busy}
        onPointerDown={e=>{wasPeeking.current=peek;press.current=performance.now();e.currentTarget.setPointerCapture(e.pointerId);setPeek(true)}}
        onPointerUp={()=>{if(performance.now()-press.current>260)setPeek(false)}}
        onPointerCancel={()=>setPeek(false)}
        onClick={e=>{if(!e.detail||performance.now()-press.current<=260)setPeek(!e.detail?!peek:!wasPeeking.current)}}
        onContextMenu={e=>e.preventDefault()}>
        <Eye/>{peek?t("Enhanced","بہتر"):t("Original","اصل")}
      </button>
      <button aria-pressed={p.mode==="auto"&&p.ai&&!bypass&&!peek} onClick={()=>{setPeek(false);change({mode:"auto"});setPair(false)}}><Sparkles/>{t("Auto","خودکار")}</button>
      <button aria-label={t("Compare","موازنہ")} disabled={bypass} aria-pressed={p.comparison&&!pair&&!peek} onClick={()=>{setPeek(false);change({comparison:!p.comparison||pair})}}><Columns2/></button>
      <button aria-label={t("Adjust","ترمیم")} aria-expanded={expanded} onClick={()=>{setPeek(false);expand(!expanded)}}><SlidersHorizontal/></button>
    </div>}
    {!recording && expanded && <div className="adjustments">
      <div className="adjust">
        <div className="zooms" dir="ltr" aria-label={t("Digital zoom","ڈیجیٹل زوم")}>
          {[1,2,4].map(v=><button key={v} onClick={()=>src.setZoom(v)} aria-pressed={Math.abs(src.zoom-v)<.01} aria-label={t("Digital zoom ","ڈیجیٹل زوم ")+v+"×"}>{v}×</button>)}
        </div>
        {p.mode!=="original" && <label className="strength"><Sun/><input type="range" min={0} max={100} aria-label={t("Enhancement intensity","بہتری کی شدت")} value={p.intensity} onChange={e=>change({intensity:+e.target.value})}/><b>{p.intensity}%</b></label>}
      </div>
      <Modes p={p} change={v=>{setPeek(false);change(v)}}/>
      <div className="more-options">
        <button aria-pressed={pair} disabled={bypass} onClick={()=>{setPeek(false);change({comparison:false});setPair(!pair)}}><SplitSquareHorizontal/>{t("Side by side","ساتھ ساتھ")}</button>
        <button aria-label={t("Import media","درآمد کریں")} disabled={media.busy} onClick={importFile}><FolderOpen/></button>
        <button onClick={()=>expand(false)}>{t("Done","مکمل")}</button>
      </div>
    </div>}
    {!still && !recording && <div className="capture-types">
      <button aria-pressed={!video} onClick={()=>setRecord(false)}><Camera/>{t("Photo","تصویر")}</button>
      {media.supported && <button aria-pressed={video} onClick={()=>setRecord(true)}><Video/>{t("Video","ویڈیو")}</button>}
    </div>}
    {recording && <div className="record-time" dir="ltr"><i/>{clock(media.duration)} {media.encoded}{media.paused&&t(" Paused"," موقوف")}{clip&&finite&&<progress max={duration} value={time} aria-label={t("Export progress","برآمد کی پیش رفت")}/>}</div>}
    <div className={"control-row"+(recording?" recording":"")}>
      {recording?<button onClick={media.cancel} aria-label={t("Discard recording","ریکارڈنگ ضائع کریں")}><X/></button>:<>
        <button className="gallery" aria-label={t("Gallery","گیلری")} disabled={media.busy} onClick={media.gallery}>{media.thumbnail?<img src={media.thumbnail} alt=""/>:<Images/>}</button>

      </>}
      <button className={"shutter "+(video?"video ":"")+(recording?"stop":"")} disabled={!recording&&(!ready||media.busy)} aria-label={title}
        onClick={recording?media.stop:video&&clip?exportClip:shutter}>
        <span>{video&&clip&&!recording&&<ArrowDownToLine/>}</span>
      </button>
      {recording?<button aria-label={media.paused?t("Resume recording","دوبارہ شروع کریں"):t("Pause recording","عارضی وقفہ")} onClick={pause}>{media.paused?<Play/>:<Pause/>}</button>:<>
        <button disabled={peek||bypass} aria-label={t("Capture layout","کیپچر کا انداز")} className="layout" onClick={()=>change({layout:p.layout==="enhanced"?"original":p.layout==="original"?"comparison":"enhanced"})}>{!peek&&!bypass&&p.layout==="enhanced"?t("Enhanced","بہتر"):peek||bypass||p.layout==="original"?t("Original","اصل"):t("Pair","جوڑا")}</button>
        <button aria-label={clip||still?t("Close media","فائل بند کریں"):t("Stop camera","کیمرا بند کریں")} disabled={media.busy} onClick={src.stopCamera}><X/></button>
      </>}
    </div>
  </div>
}

export function Tour({urdu,close}:{urdu:boolean;close:()=>void}){
  const [step,set]=useState(0);
  const t=translator(urdu);
  const steps=[
    t("Enable the camera while parked or import a photo or video. Everything is processed on your device.","کھڑی گاڑی میں کیمرا کھولیں یا تصویر یا ویڈیو منتخب کریں۔ تمام کام اسی آلے پر ہوتا ہے۔"),
    t("Hold Original to peek. Open Adjust for modes and intensity. Pinch to zoom. Double tap to hide controls.","موڈ بدلیں، دو انگلیوں سے زوم کریں اور شدت بدلیں۔ موازنے سے ایک فریم کے دونوں منظر دیکھیں۔ کنٹرول چھپانے کے لیے دو بار چھوئیں۔"),
    t("Tap the label near the shutter to choose Enhanced, Original or Pair. Video exports from the start at playback speed. Save only what you want to keep.","شٹر کے قریب اصل، بہتر یا جوڑا منتخب کریں۔ ویڈیو ابتدا سے موجودہ رفتار پر برآمد ہوتی ہے۔ صرف مطلوبہ میڈیا محفوظ کریں۔")
  ];
  return <Sheet label={t("Quick tour","مختصر رہنمائی")+" · "+(step+1)+"/3"} close={close}>
    <p className="tour-copy">{steps[step]}</p>
    <button className="primary" onClick={()=>step<2?set(step+1):close()}>{step===2?t("Done","مکمل"):t("Next","اگلا")}</button>
  </Sheet>
}
