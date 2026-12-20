import type {Capture} from "./library";

export interface Options {
  urdu:boolean;
  zoom:number;
  sound:boolean;
  haptic:boolean;
  format:"image/jpeg"|"image/png";
  quality:number;
  layout:"original"|"enhanced"|"comparison";
  videoFormat:string;
}

export const videoFormats = typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported==="function" &&
  typeof HTMLCanvasElement.prototype.captureStream === "function"
  ? ["video/webm","video/mp4"].filter(type => MediaRecorder.isTypeSupported(type)) : [];

export function feedback(options: Options) {
  if (options.haptic) navigator.vibrate?.(35);
  if (!options.sound || !window.AudioContext) return;
  try {
    const ctx = new AudioContext();
    const tone = ctx.createOscillator();
    const level = ctx.createGain();
    level.gain.setValueAtTime(0.15,ctx.currentTime);
    level.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.08);
    tone.frequency.value=1050;
    tone.connect(level).connect(ctx.destination);
    tone.start();
    tone.stop(ctx.currentTime+0.09);
    setTimeout(()=>void ctx.close(), 250);
  } catch { /* Optional feedback must never prevent capture. */ }
}

function capture(canvas:HTMLCanvasElement,blob:Blob,video:boolean):Capture {
  if (!blob.size) throw Error("Empty capture");
  const ext:Record<string,string>={"image/png":"png","image/jpeg":"jpg","video/webm":"webm","video/mp4":"mp4"};
  const suffix=ext[blob.type.split(";")[0]];
  if (!suffix) throw Error("Unsupported format");
  const thumb=document.createElement("canvas");
  thumb.width=thumb.height=144;
  const {width,height}=canvas;
  const scale=Math.max(144/width,144/height);
  thumb.getContext("2d")!.drawImage(canvas,(144-width*scale)/2,(144-height*scale)/2,width*scale,height*scale);
  const name="FogSight-"+new Date().toISOString().replace(/[:.]/g,"-")+"."+suffix;
  return {blob,width,height,name,bytes:blob.size,video,thumbnail:thumb.toDataURL("image/jpeg",0.8)};
}

export interface Encoding {
  seconds:number;
  bitrate:number;
  microphone:boolean;
  soundtrack:boolean;
}

type Failure="limit"|"error"|"permission";

export class Session {
  private audio?:MediaStreamTrack;
  private waiting=false;
  private source?:HTMLVideoElement;
  get encodedBytes(){return this.bytes}
  get awaitingPermission(){return this.waiting}

  private canvas=document.createElement("canvas");
  private recorder?:MediaRecorder;
  private stream?:MediaStream;
  private bytes=0;
  private chunks:Blob[]=[];
  private frames=0;
  private finished=false;
  private timer=0;
  private started=0;
  private elapsed=0;
  private limited=false;
  private ending=false;

  constructor(private options:Options, readonly video:boolean,
    private finish:(value?:Capture,reason?:Failure)=>void,
    private encoding:Encoding,source?:HTMLVideoElement) {
    this.source=source;
    if(video && !source && encoding.microphone){
      this.waiting=true;
      this.timer=window.setTimeout(()=>this.complete(undefined,"permission"),30000);
      void this.requestMicrophone();
      return;
    }
    this.timer=window.setTimeout(()=>this.fail(),8000);
  }

  private async requestMicrophone(){
    try {
      const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      if(this.finished){
        stream.getTracks().forEach(track=>track.stop());
        return;
      }
      this.audio=stream.getAudioTracks()[0];
      if(!this.audio)throw Error();
      clearTimeout(this.timer);
      this.waiting=false;
      this.timer=window.setTimeout(()=>this.fail(),8000);
    } catch { this.complete(undefined,"permission"); }
  }

  // Let the media element supply audio on the same playback clock.
  // Never consult microphone preferences when exporting imported media.
  private soundtrack(source:HTMLVideoElement){
    const element=source as HTMLVideoElement & {captureStream?:()=>MediaStream;mozCaptureStream?:()=>MediaStream};
    const capture=element.captureStream??element.mozCaptureStream;
    if(!capture)return;
    try{
      const stream=capture.call(element);
      const track=stream.getAudioTracks()[0];
      for(const other of stream.getTracks())if(other!==track)other.stop();
      return track;
    }catch{return}
  }

  get seconds() {
    return Math.floor((this.elapsed + (this.started ? performance.now()-this.started : 0))/1000);
  }
  private initVideo(){
    const type=videoFormats.includes(this.options.videoFormat)?this.options.videoFormat:videoFormats[0];
    if (!type) throw Error("No encoder");
    this.stream=this.canvas.captureStream(30);
    if(this.source && this.encoding.soundtrack)this.audio=this.soundtrack(this.source);
    if(this.audio)this.stream.addTrack(this.audio);
    const rec=this.recorder=new MediaRecorder(this.stream,{mimeType:type,videoBitsPerSecond:this.encoding.bitrate});
    rec.ondataavailable=e=>{
      if (this.finished || !e.data.size) return;
      this.bytes+=e.data.size;
      if(this.bytes>96*1024*1024) return this.fail();
      this.chunks.push(e.data);
      if(this.bytes>88*1024*1024) this.stop(true);
    };
    rec.onerror=()=>this.fail();
    rec.onstop=()=>{
      if (this.finished) return;
      if (!this.ending) this.limited=true;
      try {
        const blob=new Blob(this.chunks,{type:this.chunks[0]?.type || rec.mimeType});
        this.complete(capture(this.canvas,blob,true));
      } catch { this.fail(); }
    };
    rec.start(750);
    this.started=performance.now();
    this.timer=window.setInterval(()=>{
      if(this.seconds>=this.encoding.seconds) this.stop(true);
    },500);
  }
  draw(original:CanvasImageSource,enhanced:CanvasImageSource,w:number,h:number,zoom:number){
    if(this.waiting || this.finished || this.ending || this.recorder?.state==="paused") return;
    if(!this.video && this.frames) return;
    try {
      const {layout,quality,format}=this.options;
      const pair=layout==="comparison";
      const canvas=this.canvas;
      if(!this.frames){
        clearTimeout(this.timer);
        canvas.width=(pair?2:1)*w;
        canvas.height=h;
        if(this.video) this.initVideo();
      }
      // Lock the recording geometry. Letterbox orientation changes.
      const ctx=canvas.getContext("2d",{alpha:false})!;
      const slot=canvas.width/(pair?2:1);
      const scale=Math.min(slot/w,canvas.height/h);
      const sw=w/zoom,sh=h/zoom;
      ctx.fillStyle="#000";
      ctx.fillRect(0,0,canvas.width,canvas.height);
      const paint=(src:CanvasImageSource,x:number)=>ctx.drawImage(src,
        (w-sw)/2,(h-sh)/2,sw,sh,x+(slot-w*scale)/2,(canvas.height-h*scale)/2,w*scale,h*scale);
      paint(layout==="enhanced"?enhanced:original,0);
      if(pair) paint(enhanced,slot);
      this.frames++;
      if(!this.video){
        canvas.toBlob(blob=>{
          if (this.finished) return;
          try { if(blob) this.complete(capture(canvas,blob,false)); else this.fail(); }
          catch { this.fail(); }
        },format,quality);
      }
    } catch { this.fail(); }
  }
  pause(){
    if(this.recorder?.state!=="recording")return false;
    this.recorder.pause();
    this.elapsed+=performance.now()-this.started;
    this.started=0;
    return true;
  }
  resume(){
    if(this.recorder?.state!=="paused")return false;
    this.recorder.resume();
    this.started=performance.now();
    return true;
  }
  stop(limited=false){
    if(this.finished || this.ending || !this.video)return;
    if(!this.recorder)return this.cancel();
    this.ending=true;
    this.limited=limited;
    clearInterval(this.timer);
    this.timer=window.setTimeout(()=>this.fail(),8000);
    if(this.recorder.state!=="inactive")this.recorder.stop();
  }
  cancel(){this.complete();}
  private fail(){this.complete(undefined,"error");}
  private complete(value?:Capture,reason?:Failure){
    if(this.finished)return;
    this.finished=true;
    clearTimeout(this.timer);
    if(this.recorder && this.recorder.state!=="inactive")this.recorder.stop();
    if(value){
      value.comparison=this.options.layout==="comparison";
      value.audio=!!this.audio;
    }
    this.audio?.stop();
    this.stream?.getTracks().forEach(t=>t.stop());
    this.chunks=[];
    this.canvas.width=this.canvas.height=0;
    this.finish(value,reason??(this.limited?"limit":undefined));
  }
}
