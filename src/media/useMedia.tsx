import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,Maximize,Minimize,Check,Download,Film,RotateCcw,Share2,Trash2,X} from "lucide-react";
import {Session,feedback,videoFormats,type Options} from "./capture";
import {entries,readFile,save,remove,type Entry,type Capture} from "./library";
import "./media.css";

export {videoFormats};
const size=(bytes:number)=>bytes<1048576?Math.ceil(bytes/1024)+" KB":(bytes/1048576).toFixed(1)+" MB";

export function useMedia(options:Options){
  const [encoding,setEncoding]=useState({seconds:120,bitrate:5000000,microphone:false,soundtrack:true});
  const [delay,setDelay]=useState(0);
  const [countdown,setCountdown]=useState(0);
  const [encoded,setEncoded]=useState("");
  const [pending,setPending]=useState(false);
  const timer=useRef(0);
  const [filter,setFilter]=useState("all");
  const [expanded,setExpanded]=useState(false);
  const touch=useRef(0);
  const opts=useRef(options);
  opts.current=options;
  const session=useRef<Session|null>(null);
  const alive=useRef(true);
  const [preview,setPreview]=useState<Capture>();
  const [list,setList]=useState<Entry[]>([]);
  const [selected,setSelected]=useState<string[]>([]);
  const [library,setLibrary]=useState(false);
  const [recording,setRecording]=useState(false);
  const [busy,setBusy]=useState(false);
  const [paused,setPaused]=useState(false);
  const [duration,setDuration]=useState(0);
  const [message,setMessage]=useState("");
  const [saving,setSaving]=useState(false);
  const [url,setUrl]=useState("");
  const [estimate,setEstimate]=useState("");
  const dialog=useRef<HTMLDialogElement>(null);
  const t=(en:string,ur:string)=>options.urdu?ur:en;
  const open=library || !!preview;
  const storage=size(list.reduce((s,x)=>s+x.bytes,0));
  const saved=!!preview && list.some(x=>x.name===preview.name);
  const file=useMemo(()=>preview && typeof File!=="undefined" ? new File([preview.blob],preview.name,{type:preview.blob.type.split(";")[0]}) : undefined,[preview]);
  const supported=videoFormats.length>0;

  const settings=<div className="fs-record-options">
    <label>{t("Photo timer","تصویر کا ٹائمر")}
      <select value={delay} onChange={e=>setDelay(+e.target.value)}>
        <option value="0">{t("Off","بند")}</option>
        {[3,5,10].map(n=><option key={n} value={n}>{n}{t(" sec"," سیکنڈ")}</option>)}
      </select>
    </label>
    {supported ? <>
      <label>{t("Video quality","ویڈیو کا معیار")}
        <select value={encoding.bitrate} onChange={e=>setEncoding({...encoding,bitrate:+e.target.value})}>
          <option value="2000000">{t("Compact","کم حجم")} · 2 Mbps</option>
          <option value="5000000">{t("Standard","معیاری")} · 5 Mbps</option>
          <option value="8000000">{t("High","اعلیٰ")} · 8 Mbps</option>
        </select>
      </label>
      <label>{t("Stop after","ریکارڈنگ کی حد")}
        <select value={encoding.seconds} onChange={e=>setEncoding({...encoding,seconds:+e.target.value})}>
          {[15,30,60,120,300].map(n=><option key={n} value={n}>{n}{t(" sec"," سیکنڈ")}</option>)}
        </select>
      </label>
      {navigator.mediaDevices && <label>{t("Microphone for next recording","اگلی ریکارڈنگ کے لیے مائیک")}
        <input type="checkbox" checked={encoding.microphone} onChange={e=>setEncoding({...encoding,microphone:e.target.checked})}/>
      </label>}
      <label>{t("Include imported audio where supported","ممکن ہو تو ویڈیو کی آواز شامل کریں")}
        <input type="checkbox" checked={encoding.soundtrack} onChange={e=>setEncoding({...encoding,soundtrack:e.target.checked})}/>
      </label>
      <p>{t("Real-time export can skip frames or omit unsupported audio. Recording stops near 88 MiB. Use Compact for longer clips.","براہ راست برآمد میں کچھ فریم یا آواز رہ سکتی ہے۔ ریکارڈنگ تقریباً ۸۸ ایم بی پر رک جاتی ہے۔ لمبی ویڈیو کے لیے کم حجم منتخب کریں۔")}</p>
    </>:<p>{t("This browser cannot record canvas video. Try a different browser.","یہ براؤزر ویڈیو ریکارڈ نہیں کر سکتا۔ دوسرا براؤزر آزمائیں۔")}</p>}
  </div>;

  const refresh=useCallback(async()=>{
    const items=await entries();
    if(alive.current)setList(items);
    if(navigator.storage?.estimate){
      const {usage,quota}=await navigator.storage.estimate().catch(()=>({usage:0,quota:0}));
      if(alive.current && quota)setEstimate(size(usage??0)+" / "+size(quota));
    }
  },[]);
  useEffect(()=>{
    alive.current=true;
    void refresh().catch(()=>{});
    const interrupt=()=>{
      if(timer.current){
        clearInterval(timer.current);
        timer.current=0;
        setCountdown(0);
        setBusy(false);
      }
      session.current?.stop(true);
    };
    const visibility=()=>{if(document.hidden)interrupt()};
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pagehide",interrupt);
    return ()=>{
      alive.current=false;
      clearInterval(timer.current);
      session.current?.cancel();
      session.current=null;
      window.removeEventListener("pagehide",interrupt);
      document.removeEventListener("visibilitychange",visibility);
    };
  },[refresh]);
  useEffect(()=>{
    if(!recording)return;
    const id=setInterval(()=>{
      setDuration(session.current?.seconds??0);
      setPending(!!session.current?.awaitingPermission);
      setEncoded(size(session.current?.encodedBytes??0));
    },250);
    return ()=>clearInterval(id);
  },[recording]);
  useEffect(()=>{
    if(!preview){setUrl("");return}
    const objectUrl=URL.createObjectURL(preview.blob);
    setUrl(objectUrl);
    return ()=>URL.revokeObjectURL(objectUrl);
  },[preview]);
  useEffect(()=>{
    if(open && !dialog.current?.open)dialog.current?.showModal();
  },[open]);
  useEffect(()=>{
    if(!message || open)return;
    const id=setTimeout(()=>setMessage(""),6000);
    return ()=>clearTimeout(id);
  },[message,open]);

  function begin(video:boolean,source?:HTMLVideoElement) {
    if(session.current || open || (video && !supported))return false;
    if(video && !source && encoding.microphone)setEncoding(old=>({...old,microphone:false}));
    setMessage("");
    setDuration(0);
    setEncoded(size(0));
    setBusy(true);
    setRecording(video);
    if (!video)feedback(options);
    session.current=new Session(options,video,(result,reason)=>{
      session.current=null;
      if (!alive.current)return;
      setPending(false);
      setRecording(false);setPaused(false);setBusy(false);
      if(reason==="permission")setMessage(t("Microphone unavailable. Allow access or turn microphone off and retry.","مائیک کی اجازت دیں یا اسے بند کر کے دوبارہ کوشش کریں۔"));
      if(reason==="limit")setMessage(t("Recording interrupted or limit reached. Review the available clip.","ریکارڈنگ رک گئی یا حد پوری ہو گئی۔ دستیاب ویڈیو دیکھیں۔"));
      if(reason==="error")setMessage(t("Capture failed. Check memory, format and playback.","کیپچر ناکام۔ میموری، فارمیٹ اور پلے بیک چیک کریں۔"));
      if(result)setPreview(result);
    },encoding,source);
    return true;
  }
  function photo(refresh?:()=>void){
    if(busy||timer.current||open)return false;
    const take=()=>{if(begin(false))refresh?.()};
    if(!delay){take();return true}
    setBusy(true);
    let left=delay;
    setCountdown(left);
    timer.current=window.setInterval(()=>{
      setCountdown(--left);
      if(!left){
        clearInterval(timer.current);
        timer.current=0;
        take();
      }
    },1000);
    return true;
  }
  const frame=useCallback((a:CanvasImageSource,b:CanvasImageSource,w:number,h:number)=>{
    session.current?.draw(a,b,w,h,opts.current.zoom);
  },[]);
  const stop=useCallback(()=>session.current?.stop(),[]);
  const cancel=useCallback(()=>{
    clearInterval(timer.current);
    timer.current=0;
    setCountdown(0);
    session.current?.cancel();
    setBusy(false);
  },[]);
  const pause=useCallback(()=>{if(session.current?.pause())setPaused(true)},[]);
  const resume=useCallback(()=>{if(session.current?.resume())setPaused(false)},[]);
  function gallery(){
    if(busy||session.current||open)return;
    setFilter("all");
    setLibrary(true);setSelected([]);setMessage("");
    void refresh().catch(()=>setMessage(t("Gallery storage unavailable.","گیلری کی جگہ دستیاب نہیں۔")));
  }
  function close(){
    if(saving)return;
    setExpanded(false);setMessage("");setPreview(undefined);setSelected([]);
    if(!preview || !library)setLibrary(false);
  }
  async function storeAction(action:()=>Promise<unknown>){
    setSaving(true);setMessage("");
    try{
      await action();setSelected([]);await refresh();
    }catch{
      setMessage(t("Storage unavailable or full. Try downloading instead.","جگہ دستیاب نہیں یا بھر گئی ہے۔ ڈاؤن لوڈ کریں۔"));
    }finally{setSaving(false)}
  }
  function erase(names:string[]){
    if(confirm(t("Permanently delete "+names.length+" saved item(s)?","منتخب میڈیا مستقل طور پر حذف کریں؟"))){
      void storeAction(async()=>{await remove(names);setExpanded(false);setPreview(undefined)});
    }
  }
  function toggle(name:string){
    setSelected(old=>old.includes(name)?old.filter(x=>x!==name):[...old,name]);
  }
  const filters=[
    ["all",t("Recent","حالیہ")],["photo",t("Photos","تصاویر")],
    ["video",t("Videos","ویڈیوز")],["pair",t("Pairs","موازنہ")]
  ];
  const visible=useMemo(()=>list.filter(item=>filter==="all" ||
    (filter==="photo"&&!item.video)||(filter==="video"&&item.video)||
    (filter==="pair"&&item.comparison)),[filter,list]);
  const current=visible.findIndex(item=>item.name===preview?.name);
  function view(index:number){
    const item=visible[index];
    if(saving || !item)return;
    setSaving(true);
    setMessage("");
    void readFile(item.name).then(blob=>{
      if(!blob)throw Error();
      setPreview({...item,blob});
    }).catch(()=>setMessage(t("File unavailable. Reopen the gallery.","فائل دستیاب نہیں۔ گیلری دوبارہ کھولیں۔"))).finally(()=>setSaving(false));
  }
  const notice=message && <div className="fs-media-notice" role="alert">{message}</div>;
  const overlay=open?<dialog ref={dialog} className={"fs-media"+(expanded&&preview?" fs-expanded":"")} dir={options.urdu?"rtl":"ltr"}
    onCancel={e=>{e.preventDefault();close()}} aria-label={t("Media","میڈیا")}>
    <header><strong>{preview?(saved?t("Saved","محفوظ"):t("Unsaved preview","غیر محفوظ پیش منظر")):t("Local gallery","مقامی گیلری")}</strong>
      {preview && <button disabled={saving} onClick={()=>setExpanded(!expanded)} aria-label={expanded?t("Fit preview","چھوٹا منظر"):t("Fullscreen preview","پوری سکرین")}>{expanded?<Minimize/>:<Maximize/>}</button>}
      <button disabled={saving} onClick={close} aria-label={t("Close","بند کریں")}><X/></button></header>
    {notice}
    {preview ? <>
      <div className="fs-preview" onTouchStart={e=>touch.current=e.touches[0].clientX} onTouchEnd={e=>{
        const dx=e.changedTouches[0].clientX-touch.current;
        if(library&&Math.abs(dx)>65)view(current+(dx<0?1:-1)*(options.urdu?-1:1));
      }}>
      {url && (preview.video?<video key={url} src={url} controls playsInline/>:<img src={url} alt={t("Captured photo","تصویر")}/>)}
      </div>
      {library && visible.length>1 && <div className="fs-browse">
        <button disabled={saving||current<=0} aria-label={t("Previous","پچھلا")} onClick={()=>view(current-1)}><ChevronLeft/></button>
        <span>{current+1} / {visible.length}</span>
        <button disabled={saving||current>=visible.length-1} aria-label={t("Next","اگلا")} onClick={()=>view(current+1)}><ChevronRight/></button>
      </div>}
      <p dir="ltr">{preview.name}<br/>{preview.width} × {preview.height} · {size(preview.bytes)}{preview.video?" · "+(preview.audio?t("Audio track","آواز"):t("Silent","بغیر آواز")):""}</p>
      <footer>
        {!saved && <button className="main" disabled={saving} onClick={()=>void storeAction(()=>save(preview))}><Check/>{t("Save to gallery","گیلری میں محفوظ کریں")}</button>}
        {url && <a href={url} download={preview.name}><Download/>{t("Download","ڈاؤن لوڈ")}</a>}
        {file && navigator.canShare?.({files:[file]}) && <button onClick={()=>void navigator.share({files:[file]}).catch(error=>{
          if(error.name!=="AbortError")setMessage(t("Unable to share.","شیئر نہیں ہو سکا۔"))
        })}><Share2/>{t("Share","شیئر کریں")}</button>}
        {!saved && !preview.video && <button disabled={saving} onClick={close}><RotateCcw/>{t("Retake","دوبارہ لیں")}</button>}
        <button className="danger" disabled={saving} onClick={()=>saved?erase([preview.name]):close()}><Trash2/>{saved?t("Delete","حذف کریں"):t("Discard","منسوخ کریں")}</button>
      </footer>
    </>:<>
      <p>{t("Gallery","گیلری")} {storage} {estimate && " · "+t("Site storage","سائٹ کی جگہ")+" "+estimate}</p>
      <div className="fs-browse">
        {filters.map(([id,label])=><button key={id} disabled={saving} aria-pressed={filter===id} onClick={()=>{setFilter(id);setSelected([])}}>{label}</button>)}
      </div>
      {!!list.length&&!visible.length && <p>{t("No matching captures yet.","کوئی متعلقہ میڈیا موجود نہیں۔")}</p>}
      {!list.length && <p>{t("Only captures you save appear here. Clearing site data removes them.","یہاں صرف محفوظ کیا گیا میڈیا نظر آئے گا۔ سائٹ کا ڈیٹا صاف کرنے سے یہ ختم ہو جائے گا۔")}</p>}
      <div className="fs-media-grid">
        {visible.map((item,index)=><div key={item.name}>
          <button disabled={saving} aria-label={item.name} onClick={()=>view(index)}><img loading="lazy" src={item.thumbnail} alt=""/>{item.video && <Film/>}</button>
          <input type="checkbox" aria-label={t("Select ","منتخب کریں ")+item.name} checked={selected.includes(item.name)} onChange={()=>toggle(item.name)}/>
        </div>)}
      </div>
      {list.length>0 && <footer>
        <button disabled={saving||!selected.length} onClick={()=>erase(selected)}><Trash2/>{t("Delete","حذف کریں")} ({selected.length})</button>
        <button className="danger" disabled={saving} onClick={()=>erase(list.map(i=>i.name))}>{t("Clear gallery","گیلری صاف کریں")}</button>
      </footer>}
    </>}
    <small>{t("Parked use only. Not a driving aid.","صرف کھڑی گاڑی میں استعمال کریں۔ ڈرائیونگ کے لیے نہیں۔")}</small>
  </dialog>:countdown || pending?<button className="fs-media-notice" onClick={cancel} aria-live="polite">
    {pending?t("Waiting for microphone","مائیک کی اجازت کا انتظار"):countdown} · {t("Cancel","منسوخ کریں")}
  </button>:notice;
  return {frame,settings,encoded,start:(source?:HTMLVideoElement)=>begin(true,source),photo,stop,pause,resume,cancel,
    recording,paused,duration,gallery,thumbnail:list[0]?.thumbnail??"",overlay,supported,open,busy,storage};
}
