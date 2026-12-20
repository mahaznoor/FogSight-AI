/// <reference lib="webworker" />
import { adjust, SceneController } from "../processing/controller";
import type { ClaheProcessor } from "../processing/classical";
import { lowLightCorrection, sceneStats, claheCpu, enhanceClassically, refineAiFrame } from "../processing/classical";
import type { WorkerMessage, WorkerResponse, Tuning } from "../types";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";
import type cvDefault from "@techstark/opencv-js";

const workerScope = self as unknown as DedicatedWorkerGlobalScope;
type CvModule = typeof cvDefault;
let cvReady: Promise<CvModule> | null = null;
let lastOutput: Uint8ClampedArray | null = null;
type OnnxRuntime = typeof import("onnxruntime-web/webgpu");
let inferenceSession: import("onnxruntime-web/webgpu").InferenceSession | null = null;
let inferenceRuntime: OnnxRuntime | null = null;
let inferenceInputName = "";
let inferenceOutputName = "";

function post(response: WorkerResponse, transfer: Transferable[] = []): void {
  workerScope.postMessage(response, transfer);
}

async function getCv(): Promise<CvModule> {
  if (!cvReady) {
    cvReady = (async () => {
      const { default: cvModule } = await import("@techstark/opencv-js") as { default: CvModule };
      const cv = await cvModule;
      if (!cv.Mat) {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error("OpenCV.js initialization timed out.")), 15000);
          cv.onRuntimeInitialized = () => { clearTimeout(timer); resolve(); };
        });
      }
      return cv;
    })();
  }
  return cvReady;
}

function warmOpenCv(): void {
  void getCv().then((cv) => {
    (globalThis as typeof globalThis & { __fogsightCv?: CvModule }).__fogsightCv = cv;
  }).catch(() => {
    (globalThis as typeof globalThis & { __fogsightCv?: CvModule }).__fogsightCv = undefined;
  });
}

const cvClahe: ClaheProcessor = (rgba, width, height, strength) => {
  const cv = (globalThis as typeof globalThis & { __fogsightCv?: CvModule }).__fogsightCv;
  if (!cv) return claheCpu(rgba, width, height, strength);
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0, p = 0; i < width * height; i++, p += 4) {
    rgb[i * 3] = rgba[p];
    rgb[i * 3 + 1] = rgba[p + 1];
    rgb[i * 3 + 2] = rgba[p + 2];
  }
  const source = cv.matFromArray(height, width, cv.CV_8UC3, rgb);
  const lab = new cv.Mat();
  const channels = new cv.MatVector();
  let clahe: ReturnType<typeof cv.createCLAHE> | null = null;
  try {
    cv.cvtColor(source, lab, cv.COLOR_RGB2Lab);
    cv.split(lab, channels);
    clahe = cv.createCLAHE(2.2 * strength + 1, new cv.Size(8, 8));
    const light = channels.get(0);
    try { clahe.apply(light, light); } finally { light.delete(); }
    cv.merge(channels, lab);
    const enhanced = new cv.Mat();
    try {
      cv.cvtColor(lab, enhanced, cv.COLOR_Lab2RGB);
      const result = new Uint8ClampedArray(rgba.length);
      for (let i = 0, p = 0; i < width * height; i++, p += 4) {
        result[p] = enhanced.data[i * 3];
        result[p + 1] = enhanced.data[i * 3 + 1];
        result[p + 2] = enhanced.data[i * 3 + 2];
        result[p + 3] = 255;
      }
      return result;
    } finally {
      enhanced.delete();
    }
  } finally {
    source.delete();
    lab.delete();
    channels.delete();
    clahe?.delete();
  }
};

const applyClahe: ClaheProcessor = (...args) => {
  try { return cvClahe(...args); } catch { return claheCpu(...args); }
};

let provider = "";
let previousKey = "";
const controller=new SceneController();
let tensorData = new Float32Array(0);
let inferenceMs = 0;

// On first visit a dedicated worker can start before Workbox controls it.
// Load exactly one versioned binary and finish caching before announcing ready.
async function runtimeBytes() {
  const url = new URL(wasmUrl, self.location.href).href;
  let cache: Cache | undefined;
  try {
    cache = await caches.open("fogsight-onnx-wasm");
    const saved = await cache.match(url);
    if (saved?.ok) {
      const bytes=new Uint8Array(await saved.arrayBuffer());
      if (bytes[0]===0 && bytes[1]===97 && bytes[2]===115 && bytes[3]===109) return bytes;
      await cache.delete(url);
    }
  } catch { cache = undefined; }
  const response = await fetch(url);
  if (!response.ok) throw new Error("WASM HTTP " + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (cache && bytes[0]===0 && bytes[1]===97 && bytes[2]===115 && bytes[3]===109) {
    try {
      await cache.put(url,new Response(bytes,{headers:{"Content-Type":"application/wasm"}}));
      for(const old of await cache.keys()) if(old.url!==url) await cache.delete(old);
    } catch { /* Storage may be unavailable. Online inference still works. */ }
  }
  return bytes;
}

async function loadModel(modelUrl: string, forceWasm = false): Promise<void> {
  post({ type: "model-status", status: "loading",detail:"Fetching model" });
  try {
    const response = await fetch(modelUrl);
    if (response.status === 404 || response.headers.get("content-type")?.includes("text/html")) {
      post({ type: "model-status", status: "unavailable" });
      return;
    }
    if (!response.ok) throw new Error("Model HTTP " + response.status);
    const bytes = new Uint8Array(await response.arrayBuffer());
    post({type:"model-status",status:"loading",detail:"Loading runtime"});
    const ort = await import("onnxruntime-web/webgpu");
    if (import.meta.env.PROD) ort.env.wasm.wasmBinary = await runtimeBytes();
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(3, Math.max(1,Math.floor(navigator.hardwareConcurrency/2))) : 1;
    // Calibrate without publishing benchmark outputs or claiming live inference.
    // A warm-up absorbs graph compilation. Penalize large timing spikes.
    const candidates: {ep:string; session: import("onnxruntime-web/webgpu").InferenceSession; score:number}[] = [];
    const failures: string[] = [];
    for (const ep of (!forceWasm && "gpu" in navigator ? ["wasm","webgpu"] : ["wasm"])) {
      let session: import("onnxruntime-web/webgpu").InferenceSession | undefined;
      try {
        post({type:"model-status",status:"loading",detail:ep==="wasm"?"Testing WASM":"Testing WebGPU"});
        session = await ort.InferenceSession.create(bytes.slice(), { executionProviders: [ep], graphOptimizationLevel: "all" });
        if (session.inputNames.length !== 1 || session.outputNames.length !== 1) throw new Error("Expected one input and one output");
        const timings:number[] = [];
        const test = new ort.Tensor("float32",new Float32Array(3*180*320).fill(0.55),[1,3,180,320]);
        try {
          for (let i=0;i<4;i++) {
            const t=performance.now();
            const result=await session.run({[session.inputNames[0]]:test});
            try {
              const output=result[session.outputNames[0]];
              const elapsed=performance.now()-t;
              if (output.dims.join()!=="1,3,180,320" || !(output.data instanceof Float32Array) ||
                  !output.data.every(Number.isFinite)) throw new Error("Invalid calibration output");
              if(i) timings.push(elapsed);
            } finally {Object.values(result).forEach(t=>t.dispose());}
          }
        } finally {test.dispose();}
        timings.sort((a,b)=>a-b);
        candidates.push({ep,session,score:0.75*timings[1]+0.25*timings[2]});
      } catch (e) {
        failures.push(ep+" "+String(e));
        await session?.release().catch(()=>{});
      }
    }
    const winner=candidates.sort((a,b)=>a.score-b.score)[0];
    if (!winner) throw new Error(failures.join(", "));
    for(const c of candidates.slice(1)) await c.session.release().catch(()=>{});
    inferenceRuntime=ort;
    inferenceInputName=winner.session.inputNames[0];
    inferenceOutputName=winner.session.outputNames[0];
    provider=winner.ep;
    inferenceSession=winner.session;
    post({type:"model-status",status:"ready",detail:candidates.map(c=>c.ep+" "+c.score.toFixed(1)+" ms").join(" / ")});

  } catch (error) {
    post({ type: "model-status", status: "error", detail: String(error) });
  }
}

async function runAodNet(data: Uint8ClampedArray, width: number, height: number): Promise<Uint8ClampedArray> {
  if (!inferenceSession || !inferenceRuntime) throw new Error("AOD-Net session is not ready.");
  if (tensorData.length !== width*height*3) tensorData = new Float32Array(width * height * 3);
  for (let i = 0, p = 0; i < width * height; i++, p += 4) {
    tensorData[i] = data[p] / 255;
    tensorData[width * height + i] = data[p + 1] / 255;
    tensorData[2 * width * height + i] = data[p + 2] / 255;
  }
  const input = new inferenceRuntime.Tensor("float32", tensorData, [1, 3, height, width]);
  const started = performance.now();
  const result = await inferenceSession.run({ [inferenceInputName]: input }).finally(() => input.dispose());
  inferenceMs = performance.now() - started;
  try {
    if (result[inferenceOutputName].dims.join() !== [1,3,height,width].join()) throw new Error("Invalid output dimensions");
    const output = result[inferenceOutputName].data;
    if (!(output instanceof Float32Array) || output.length !== width * height * 3) {
      throw new Error("AOD-Net returned an unexpected tensor shape.");
    }

    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0, p = 0; i < width * height; i++, p += 4) {
      const r=output[i],g=output[width*height+i],b=output[2*width*height+i];
      if (!Number.isFinite(r+g+b)) throw new Error("Non-finite output");
      rgba[p]=r*255;
      rgba[p+1]=g*255;
      rgba[p+2]=b*255;
      rgba[p + 3] = 255;
    }
    return rgba;
  } finally { Object.values(result).forEach(t => t.dispose()); }
}

// Only reuse a correction for near-identical frames. Check every pixel to
// catch small moving features even if the global scene is static.
let cachedInput: Uint8ClampedArray | null = null;
let cachedMap: Uint8ClampedArray | null = null;
let cachedAt = 0;
let cachedStrength = 0;
function unchanged(frame:Uint8ClampedArray, previous:Uint8ClampedArray) {
  let sum=0;
  for(let i=0;i<frame.length;i+=4){
    const diff=Math.abs(frame[i]-previous[i])+Math.abs(frame[i+1]-previous[i+1])+Math.abs(frame[i+2]-previous[i+2]);
    if(diff>24) return false;
    sum+=diff;
  }
  return sum<frame.length;
}

function packCorrection(src:Uint8ClampedArray,out:Uint8ClampedArray,contrast:number) {
  // In textured, high-contrast scenes constrain colour casts more strongly.
  const colour=Math.max(0.45,Math.min(1,1.35-contrast/65));
  for (let i=0;i<src.length;i+=4) {
    const r=out[i]-src[i],g=out[i+1]-src[i+1],b=out[i+2]-src[i+2];
    const mean=(r+2*g+b)*0.25;
    const common=128+mean*(1-colour);
    out[i]=common+r*colour;
    out[i+1]=common+g*colour;
    out[i+2]=common+b*colour;
    out[i+3]=(src[i]+2*src[i+1]+src[i+2])*0.25;
  }
}

async function processFrame(message: Extract<WorkerMessage, { type: "frame" }>): Promise<void> {
  const started = performance.now();
  const input = new Uint8ClampedArray(message.data);
  if (message.mode === "lane" || (message.mode === "night" && (!inferenceSession || !message.restoration))) warmOpenCv();
  const epoch=message.epoch ?? 0;
  const tuning:Partial<Tuning>=message.tuning ?? {};
  const key=[epoch,message.width,message.height,message.mode,message.intensity,
    message.restoration,!!inferenceSession,JSON.stringify(tuning)].join();
  if (previousKey !== key) {
    lastOutput = cachedInput = cachedMap = null;
    controller.reset();
  }
  previousKey = key;
  const stats = sceneStats(input);
  const analysis = controller.update(input,message.width,stats);
  const scene=analysis.scene;
  if (analysis.moving) lastOutput=cachedMap=cachedInput=null;
  const amount=message.mode==="original"?0:message.intensity/100;
  const auto=message.mode==="auto";
  const fallbackMode=auto && analysis.dark ? "lowlight" : message.mode;
  const lowLight=message.mode==="lowlight" || (auto && analysis.dark);
  const boost=1+(tuning.fog ?? 0)*0.01;
  message.intensity=Math.min(100,message.intensity*boost*(auto?analysis.strength:1));
  const restoration=message.restoration ?? 0;
  if (restoration && cachedMap && cachedInput && started-cachedAt<(message.eco?170:75) &&
      Math.abs(message.intensity-cachedStrength)<0.5 && unchanged(input,cachedInput)) {
    const data=cachedMap.buffer as ArrayBuffer;
    post({type:"frame",epoch,scene,data,width:message.width,height:message.height,processingMs:performance.now()-started,
      low:stats.low,backend:"aodnet",inferenceMs:0,provider,restoration,reused:true},[data]);
    cachedMap=null;
    return;
  }
  let output: Uint8ClampedArray;
  let backend: "classical" | "aodnet" = "classical";
  if (inferenceSession && message.mode !== "original" && message.mode !== "lane") {
    try {
      const inference = await runAodNet(input, message.width, message.height);
      const useLuma=lowLight || (restoration && (message.mode==="night" || message.mode==="glare"));
      output = useLuma ? lowLightCorrection(input,inference,message.intensity,message.mode!=="glare") : refineAiFrame(input, inference, message.width, message.height, message.mode, message.intensity, applyClahe, lastOutput);
      backend = "aodnet";
    } catch (error) {
      void inferenceSession.release();
      inferenceSession = null;
      post({ type: "model-status", status: "error", detail: error instanceof Error ? error.message : "AOD-Net inference failed." });
      output = enhanceClassically(input, message.width, message.height, fallbackMode, message.intensity, applyClahe, lastOutput);
    }
  } else {
    output = enhanceClassically(input, message.width, message.height, fallbackMode, message.intensity, applyClahe, lastOutput);
  }
  if (backend === "classical" || (!restoration && (message.mode === "night" || message.mode === "glare"))) {
    if (!lastOutput || lastOutput.length !== output.length) lastOutput = new Uint8ClampedArray(output.length);
    lastOutput.set(output);
  }
  // Smooth highlight roll-off. Lift dim mid-tones without lifting sensor black.
  if (backend==="classical" && (message.mode==="night" || message.mode==="glare" || (message.mode==="auto" && stats.mean<85))) {
    const amount=message.intensity/100;
    for (let i=0;i<output.length;i+=4) {
      const y=(input[i]+2*input[i+1]+input[i+2])/1020;
      const highlight=Math.max(0,(y-0.65)/0.35);
      const lift=message.mode==="glare" ? 0 : 30*y*(1-y)*(1-highlight);
      for(let c=0;c<3;c++){
        const v=output[i+c];
        output[i+c]=v+amount*(lift-0.13*highlight*highlight*v);
      }
    }
  }
  if (amount) {
    const adaptiveNoise=stats.low ? 0 : lowLight ? 28+analysis.noise*38 : auto && analysis.noise>0.4 ? analysis.noise*26 : 0;
    adjust(output,message.width,{
      ...tuning,
      noise:Math.min(100,(tuning.noise??0)+adaptiveNoise),
      highlights:Math.min(100,(tuning.highlights??0)+(auto && !stats.low && analysis.glare>0.2 ? (analysis.glare-0.2)*30 : 0)),
      sharpness:(tuning.sharpness??0)*(1-0.42*analysis.noise-0.24*analysis.edges),
      shadows:Math.min(100,(tuning.shadows??0)+(lowLight?18:auto && !stats.low?analysis.shadows*22:0)),
    },amount);
  }
  if (restoration) {
    packCorrection(input,output,stats.contrast);
    if (backend==="aodnet" && (message.eco || inferenceMs>16)) {
      cachedInput=input;
      if (!cachedMap || cachedMap.length!==output.length) cachedMap=new Uint8ClampedArray(output.length);
      cachedMap.set(output);
      cachedAt=started;
      cachedStrength=message.intensity;
    } else cachedMap=null;
  }
  post({
    type: "frame",
    restoration,
    reused:false,
    epoch,
    scene,
    data: output.buffer,
    width: message.width,
    height: message.height,
    processingMs: performance.now() - started,
    backend,
    provider,
    low: stats.low,
    inferenceMs: backend === "aodnet" ? inferenceMs : 0,
  }, [output.buffer]);
}

workerScope.addEventListener("message", (event: MessageEvent<WorkerMessage>) => {
  const message = event.data;
  if (message.type === "load-model") {
    void loadModel(message.modelUrl, message.forceWasm);
  } else if (message.type === "unload-model") {
    void inferenceSession?.release().catch(()=>{});
    inferenceSession = null;
    inferenceRuntime = null;
    cachedInput=cachedMap=null;
    controller.reset();
    lastOutput = null;
  } else {
    void processFrame(message).catch((error: unknown) => {
      post({ type: "error", detail: error instanceof Error ? error.message : "Frame processing failed." });
    });
  }
});
