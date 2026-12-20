import {useEffect,useRef,useState} from "react";
import type {usePipeline} from "./usePipeline";
import type {useSource} from "./useSource";
import type {Prefs} from "./preferences";
import {translator} from "./preferences";

type Props={peek:boolean;pair:boolean;p:Prefs;pipe:ReturnType<typeof usePipeline>;src:ReturnType<typeof useSource>;toggle:()=>void;
  ended:()=>void;hideable:boolean;exporting:boolean};
export function Viewfinder({peek,pair,p,pipe,src,toggle,ended,hideable,exporting}:Props){
  const {zoom,setZoom,videoRef,live,clip,still,facing}=src;
  const {raw,metrics,originalRef,canvasRef}=pipe;
  const [compare,setCompare]=useState(50);
  const [point,setPoint]=useState<number[]>();
  const touches=useRef(new Map<number,number[]>());
  const pinch=useRef(0);
  const focusTimer=useRef(0);
  const tapped=useRef(0);
  const t=translator(p.urdu);
  const split=p.comparison ? 50+(compare-50)/zoom:50-50/zoom;
  const mirror=!still&&!clip&&facing==="user";
  const clipPath=mirror?"inset(0 "+split+"% 0 0)":"inset(0 0 0 "+split+"%)";
  const crop=pair&&!peek?"inset("+ (50-50/zoom)+"%)":"none";
  const style={transform:"scale("+ (mirror?-zoom:zoom)+","+zoom+")"};
  const visible=live && !raw && !!metrics;
  const viewport=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=viewport.current!;
    const coords=touches.current;
    let moved=false;
    const distance=()=>{
      const [a,b]=[...coords.values()];
      return Math.hypot(b[0]-a[0],b[1]-a[1]);
    };
    function down(e:PointerEvent){
      if(e.target!==el || !live)return;
      el.setPointerCapture(e.pointerId);
      coords.set(e.pointerId,[e.clientX,e.clientY]);
      if(coords.size===1)moved=false;
      if(coords.size===2){pinch.current=distance()/zoom;moved=true}
    }
    function move(e:PointerEvent){
      const old=coords.get(e.pointerId);
      if(!old)return;
      if(coords.size===2){
        coords.set(e.pointerId,[e.clientX,e.clientY]);
        if(pinch.current>0)setZoom(Math.min(4,Math.max(1,distance()/pinch.current)));
      }else if(Math.hypot(e.clientX-old[0],e.clientY-old[1])>8)moved=true;
    }
    function up(e:PointerEvent){
      if(!coords.delete(e.pointerId) || moved || e.type==="pointercancel")return;
      const now=performance.now();
      if(hideable && tapped.current && now-tapped.current<320){toggle();tapped.current=0;return}
      tapped.current=now;
      const constraints=navigator.mediaDevices?.getSupportedConstraints?.() as {pointsOfInterest?:boolean}|undefined;
      if(pair || !src.track || !constraints?.pointsOfInterest || !src.caps?.focusMode?.includes("single-shot"))return;
      const box=el.getBoundingClientRect(),video=videoRef.current!;
      const x=e.clientX-box.left,y=e.clientY-box.top;
      const fit=Math.min(box.width/video.videoWidth,box.height/video.videoHeight)*zoom;
      const u=.5+(mirror?-1:1)*(x-box.width/2)/(fit*video.videoWidth);
      const v=.5+(y-box.height/2)/(fit*video.videoHeight);
      if(!(u>=0 && u<=1 && v>=0 && v<=1))return;
      setPoint([x,y]);clearTimeout(focusTimer.current);
      focusTimer.current=window.setTimeout(()=>setPoint(undefined),900);
      void src.apply({pointsOfInterest:[{x:u,y:v}],focusMode:"single-shot"});
    }
    el.addEventListener("pointerdown",down);
    el.addEventListener("pointermove",move);
    el.addEventListener("pointerup",up);
    el.addEventListener("pointercancel",up);
    return ()=>{el.removeEventListener("pointerdown",down);el.removeEventListener("pointermove",move);
      el.removeEventListener("pointerup",up);el.removeEventListener("pointercancel",up)};
  },[live,zoom,pair,src,toggle,hideable,setZoom,mirror,videoRef]);
  useEffect(()=>()=>clearTimeout(focusTimer.current),[]);
  return <div ref={viewport} className={"finder"+(pair&&!peek&&visible?" side-by-side":"")} dir="ltr">
    <video ref={videoRef} className="camera-video" playsInline muted loop={clip&&!exporting}
      onPlay={()=>src.setPaused(false)} onPause={()=>src.setPaused(true)}
      onTimeUpdate={e=>{if(clip)src.setTime(e.currentTarget.currentTime)}}
      onDurationChange={e=>{if(clip)src.setDuration(e.currentTarget.duration)}}
      onSeeking={pipe.invalidate} onSeeked={pipe.invalidate} onEnded={ended}
      onError={()=>{if(live && clip){src.stopCamera();src.setStatus("error");src.setCameraError(t("Playback stopped. Try another file.","پلے بیک رک گیا۔ دوسری فائل آزمائیں۔"))}}}
      style={{...style,visibility:live&&!still&&!visible?"visible":"hidden"}} aria-label={t("Video source","ویڈیو")}/>
    <img className="still-source" ref={src.imageRef} alt={t("Imported photo","درآمد شدہ تصویر")} style={{...style,visibility:live&&still&&!visible?"visible":"hidden"}}/>
    <canvas ref={originalRef} className="paired" style={{...style,clipPath:crop,visibility:visible&&(p.comparison||peek||pair)?"visible":"hidden"}}/>
    <canvas ref={canvasRef} className="enhanced-canvas" aria-label={t("Enhanced view","بہتر منظر")}
      style={{...style,clipPath:p.comparison&&!pair?clipPath:crop,visibility:visible&&!peek?"visible":"hidden"}}/>
    <canvas ref={pipe.highRef} className="capture-canvas" hidden/><canvas ref={pipe.captureRef} className="map-canvas" hidden/>
    {live&&p.grid&&<div className="grid-overlay"/>}
    {point && <i className="focus-ring" style={{left:point[0],top:point[1]}}/>}
    {visible&&!peek&&p.comparison&&!pair&&<>
      <div className="divider" style={{left:compare+"%"}}><span>‹ ›</span></div>
      <input className="compare-range" type="range" aria-label={t("Comparison position","موازنے کی جگہ")} min="1" max="99" value={compare} onChange={e=>setCompare(+e.target.value)}/>
    </>}
    {visible&&!peek&&(pair||p.comparison)&&<>
      <div className="split-labels"><b>{t("Original","اصل")}</b><b>{pipe.backend==="aodnet"?t("AI enhanced","اے آئی سے بہتر"):t("Enhanced","بہتر")}</b></div>
    </>}
  </div>
}
