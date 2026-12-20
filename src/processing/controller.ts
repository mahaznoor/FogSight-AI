import type { Scene, Tuning } from "../types";

const clamp = (x:number, min=0, max=1) => Math.max(min, Math.min(x,max));
const luminance = (data:Uint8ClampedArray, i:number) => (data[i]+2*data[i+1]+data[i+2])*0.25;

interface Stats { factor:number; mean:number; contrast:number; low:boolean }

// Sample a bounded grid. The previous sample is used for motion only, never
// substituted into a new frame. The score is a heuristic, not a distance.
export class SceneController {
  private previous = new Uint8Array(0);
  private score = 0;
  private dark = false;
  private shadows = 0;
  private glare = 0;
  private grain = 0;
  private label: Scene = "uncertain";
  private valid = false;

  reset() { this.valid = false; }

  update(input:Uint8ClampedArray, width:number, stats:Stats) {
    const stride = 4*Math.max(1,Math.ceil(input.length/16384));
    const n = Math.ceil(input.length/stride);
    if (this.previous.length!==n) {
      this.previous=new Uint8Array(n);
      this.reset();
    }
    let darkFloor=0, shadow=0, local=0;
    let saturation=0, highlights=0, edges=0, noise=0, flat=0, movement=0;
    for(let i=0,j=0;i<input.length;i+=stride,j++){
      const y=luminance(input,i);
      const hi=Math.max(input[i],input[i+1],input[i+2]);
      saturation+=(hi-Math.min(input[i],input[i+1],input[i+2]))/Math.max(hi,20);
      highlights+=clamp((y-205)/40);
      shadow+=clamp((68-y)/56);
      // Sample a three-point local dark channel and contrast. The vertical
      // sample also detects boundaries missed by horizontal sampling.
      const column=i%(4*width);
      const up=i>=4*width ? i-4*width : i;
      const left=column ? i-4:i;
      darkFloor+=Math.min(input[i],input[i+1],input[i+2],
        input[left],input[left+1],input[left+2],input[up],input[up+1],input[up+2]);
      local+=Math.min(48,Math.max(Math.abs(y-luminance(input,up)),Math.abs(y-luminance(input,left))));
      movement+=Math.abs(this.previous[j]-y);
      this.previous[j]=y;
      const x=(i>>2)%width;
      if(x===0 || x===width-1) continue;
      const a=luminance(input,i-4), b=luminance(input,i+4);
      if(Math.abs(a-b)>20) edges++;
      else if(Math.abs(y-a)<14 && Math.abs(y-b)<14){
        noise+=Math.abs(y-(a+b)*0.5);
        flat++;
      }
    }
    const motion=movement/n;
    const reset=!this.valid || motion>27;
    const smooth=(prior:number,next:number)=>reset?next:prior+0.22*(next-prior);
    this.shadows=smooth(this.shadows,shadow/n);
    this.glare=smooth(this.glare,clamp(highlights/n*10));
    this.grain=smooth(this.grain,clamp((noise/Math.max(flat,1)-2)/6));
    const veil=clamp((darkFloor/n-stats.contrast)/140);
    const target=clamp((0.8*stats.factor+0.2*veil)*
      (1-0.35*saturation/n-0.22*edges/n-0.16*clamp(local/n/18)));
    this.score=reset ? target : this.score+0.16*(target-this.score);
    this.dark=stats.mean<(reset?74:this.dark?84:65);
    const uncertain=stats.low;
    const level=this.score<0.24?"clear":this.score<0.5?"light":this.score<0.76?"moderate":"dense";
    const boundary=Math.min(...[0.24,0.5,0.76].map(v=>Math.abs(v-this.score)));
    if(uncertain) this.label="uncertain";
    else if(this.dark) this.label="night";
    else if(reset || this.label==="night" || this.label==="uncertain" || boundary>0.035) this.label=level;
    this.valid=true;
    return {
      scene:this.label, moving:reset || motion>7, dark:this.dark,
      strength:uncertain ? 0.1 : this.dark ? clamp(0.43+0.29*this.shadows-0.16*this.grain,0.3,0.72)
        : clamp(this.score*1.09,0.08,1),
      shadows:this.shadows,
      glare:this.glare, noise:this.grain,
      edges:clamp(edges/n*5),
    };
  }
}

let scratch = new Uint8ClampedArray(0);

// Restrict noise and sharpening to neighbouring tones. Reuse one scratch
// frame to keep the convolution independent of scan direction.
export function adjust(data:Uint8ClampedArray,width:number,settings:Partial<Tuning>,strength:number) {
  const {noise=0,sharpness=0,brightness=0,contrast=0,saturation=0,
    temperature=0,highlights=0,shadows=0}=settings;
  if(!strength || !(noise || sharpness || brightness || contrast || saturation ||
    temperature || highlights || shadows)) return;
  const spatial=noise!==0 || sharpness!==0;
  if(spatial){
    if(scratch.length!==data.length) scratch=new Uint8ClampedArray(data.length);
    scratch.set(data);
  }
  const src=spatial?scratch:data;
  const row=width*4;
  const k=strength/100;
  for(let i=0;i<data.length;i+=4){
    const y=luminance(src,i);
    const t=y/255;
    let delta=brightness*40+contrast*(y-128)*0.48+
      (shadows*(1-t)*(1-t)*t*300-highlights*t*t*t*54);
    if(spatial && i>=row && i+row<data.length && i%row!==0 && i%row!==row-4){
      const detail=y-(luminance(src,i-row)+luminance(src,i+row)+
        luminance(src,i-4)+luminance(src,i+4))*0.25;
      const d=Math.abs(detail);
      if(d<12) delta-=noise*detail*(1-d/12);
      if(d>3 || sharpness<0) delta+=sharpness*clamp(detail*0.32,-6,6);
    }
    const warmth=temperature*18*(1-Math.abs(2*t-1));
    data[i]=src[i]+k*(delta+(src[i]-y)*saturation*0.75+warmth);
    data[i+1]=src[i+1]+k*(delta+(src[i+1]-y)*saturation*0.75);
    data[i+2]=src[i+2]+k*(delta+(src[i+2]-y)*saturation*0.75-warmth);
  }
}
