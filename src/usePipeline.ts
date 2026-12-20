import {useEffect,useRef,useState} from "react";
import type {WorkerMessage,WorkerResponse,Scene} from "./types";
import type {Prefs} from "./preferences";
import type {useSource} from "./useSource";
import type {useMedia} from "./media/useMedia";
import {WebGlPresenter} from "./lib/webglPresenter";

type ModelStatus="ready"|"loading"|"error"|"unavailable";

export function usePipeline(p:Prefs,source:ReturnType<typeof useSource>,media:ReturnType<typeof useMedia>) {
  const {videoRef,imageRef,session,cameraStatus,clip,still,stopCamera,setStatus,statusRef,setCameraError}=source;
  const {ai,forceWasm,mode,method,resolution,intensity,profile,tuning}=p;
  const eco=profile==="eco";
  const raw=mode==="original" || intensity===0;
  const [attempt,setAttempt]=useState(0);
  const retry=()=>setAttempt(v=>v+1);
  const requestKey=[session,forceWasm,attempt].join("/");
  const [failed,setFailed]=useState<{key:string;reason:string}>();
  const fallback=ai && failed?.key===requestKey ? failed.reason : "";
  const epoch=useRef(0);
  const publish=useRef(0);
  const refresh=useRef(true);
  const [scene,setScene]=useState<Scene>("uncertain");
  const mediaRef=useRef(media);
  mediaRef.current=media;
  const invalidate=()=>{epoch.current++;refresh.current=true;};
  const originalRef = useRef<HTMLCanvasElement>(null);
  const frameStart = useRef(0);
  const pendingFrame = useRef<(() => void) | null>(null);
  const adaptive = useRef(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const highRef = useRef<HTMLCanvasElement>(null);
  const [calibration,setCalibration] = useState("");
  const captureRef = useRef<HTMLCanvasElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const presenterRef = useRef<WebGlPresenter | null>(null);
  const busyRef = useRef(false);
  const qualityRef = useRef(0);
  const completedRef = useRef(0);
  const lastResultAtRef = useRef(0);
  const [low,setLow] = useState(false);
  const [metrics,setMetrics] = useState("");
  const [modelStatus, setModelStatus] = useState<ModelStatus>("loading");
  const [modelDetail, setModelDetail] = useState("");
  const [fps, setFps] = useState(0);
  const [latency, setLatency] = useState(0);
  const [backend, setBackend] = useState<"classical" | "aodnet">("classical");
  const language=useRef(p.urdu);
  language.current=p.urdu;
  useEffect(() => {
    const canvas=canvasRef.current;
    if (!canvas) return;
    const init=()=>{
      try {presenterRef.current=new WebGlPresenter(canvas);}
      catch {presenterRef.current=null;}
    };
    function lost(event:Event) {
      event.preventDefault();
      presenterRef.current=null;
      if(statusRef.current!=="live") return;
      stopCamera();
      setStatus("error");
      setCameraError(language.current
        ? "\u0633\u06a9\u0631\u06cc\u0646 \u0628\u0646\u062f \u06c1\u0648 \u06af\u0626\u06cc\u06d4 \u0635\u0641\u062d\u06c1 \u062f\u0648\u0628\u0627\u0631\u06c1 \u06a9\u06be\u0648\u0644\u06cc\u06ba\u06d4"
        : "Graphics interrupted. Wait a moment and reopen the camera or reload the page.");
    }
    init();
    canvas.addEventListener("webglcontextlost",lost);
    canvas.addEventListener("webglcontextrestored",init);
    return ()=>{
      canvas.removeEventListener("webglcontextlost",lost);
      canvas.removeEventListener("webglcontextrestored",init);
      presenterRef.current?.dispose();
      presenterRef.current=null;
    };
  }, [stopCamera,setStatus]);

  useEffect(() => {
    busyRef.current=false;
    if (cameraStatus !== "live" || raw) {
      setLow(false);
      setMetrics("");
      return;
    }
    setCalibration("");
    setModelStatus(fallback ? "error" : "loading");
    setModelDetail(fallback);
    setScene("uncertain");
    setLow(false);
    pendingFrame.current = null;
    setBackend("classical");
    setMetrics("");
    setFps(0);
    completedRef.current = lastResultAtRef.current = 0;
    busyRef.current = false;
    const useAi=ai && !fallback;
    function recover(reason:string){
      if(useAi) setFailed({key:requestKey,reason});
      else {
        console.warn("Image processor unavailable",reason);
        stopCamera();
        setStatus("error");
        setCameraError(language.current?"\u06a9\u06cc\u0645\u0631\u06c1 \u062f\u0648\u0628\u0627\u0631\u06c1 \u06a9\u06be\u0648\u0644\u06cc\u06ba":"Image processing stopped. Reopen the camera or import again.");
      }
    }
    let worker:Worker;
    try {
      worker = new Worker(new URL("./workers/vision.worker.ts", import.meta.url), { type: "module" });
    } catch(error) {recover(String(error));return;}
    // A stalled provider can block the entire worker, so recover in a fresh
    // classical worker. Explicit retry or a new source starts calibration again.
    let startup=useAi;
    let lastProgress=performance.now();
    const watchdog=window.setInterval(()=>{
      if(workerRef.current!==worker || statusRef.current!=="live")return;
      const now=performance.now();
      if(startup && now-lastProgress>45000) recover("No progress loading model for 45 seconds");
      else if(busyRef.current && now-frameStart.current>20000) recover("No frame output for 20 seconds");
    },2000);
    let lastEngine="";
    let meanMs = 0;
    let stableWindows = 0;
    qualityRef.current = 1;
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (workerRef.current !== worker || statusRef.current !== "live") return;
      const message = event.data;
      if (message.type === "model-status") {
        lastProgress=performance.now();
        startup=message.status==="loading";
        if (message.status === "ready") {
          setCalibration(message.detail ?? "");
          setModelDetail(message.detail ?? "");
          refresh.current = true;
          return;
        }
        setModelStatus(message.status);
        setModelDetail(message.detail ?? "");
        return;
      }
      if (message.type === "error") {
        recover(message.detail);
        return;
      }
      busyRef.current = false;
      if(message.epoch!==epoch.current){
        refresh.current=true;
        pendingFrame.current=null;
        return;
      }
      // Capture is untouched while the worker owns the only outstanding frame.
      const original = originalRef.current;
      const source = message.restoration ? highRef.current : captureRef.current;
      if (original && source) {
        if (original.width !== source.width) original.width = source.width;
        if (original.height !== source.height) original.height = source.height;
        original.getContext("2d",{alpha:false})?.drawImage(source,0,0);
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const pixels = new Uint8ClampedArray(message.data);
        if (presenterRef.current) {
          presenterRef.current.render(pixels, message.width, message.height,
            message.restoration ? source ?? undefined : undefined, message.restoration);
        } else {
          if (canvas.width !== message.width) canvas.width = message.width;
          if (canvas.height !== message.height) canvas.height = message.height;
          const context = canvas.getContext("2d", { alpha: false });
          if (!context) {recover("Canvas unavailable");return;}
          context.putImageData(new ImageData(pixels, message.width, message.height), 0, 0);
        }
      }
      if(source && canvas)mediaRef.current.frame(source,canvas,canvas.width,canvas.height);
      const pipelineMs = performance.now() - frameStart.current;
      meanMs = meanMs ? 0.85*meanMs + 0.15*pipelineMs : pipelineMs;
      if (performance.now()-publish.current>300 || videoRef.current?.paused || still || lastEngine!==message.backend) {
        lastEngine=message.backend;
        publish.current=performance.now();
        setLatency(pipelineMs);
        setBackend(message.backend);
        setLow(message.low);
        setScene(message.scene);
        if (message.backend === "aodnet") setModelStatus("ready");
        const size=message.width+"x"+message.height;
        const output=canvas?.width+"x"+canvas?.height;
        const engine=message.backend==="aodnet" ? message.provider.toUpperCase()+" "+(message.reused?"reuse":message.inferenceMs.toFixed(1)+" ms") : "CPU";
        setMetrics(engine+" "+size+" / OUT "+output);
      }
      const now = performance.now();
      if (!lastResultAtRef.current) lastResultAtRef.current = now;
      else completedRef.current++;
      const elapsed = now - lastResultAtRef.current;
      if (elapsed >= 1000) {
        const completedFps = completedRef.current * 1000 / elapsed;
        setFps(completedFps);
        completedRef.current = 0;
        lastResultAtRef.current = now;
        // Capture rate can be lower than 24 Hz. Only measured work drives scaling.
        stableWindows++;
        if (adaptive.current && stableWindows >= 2) {
          const q = qualityRef.current;
          if (meanMs > 40 && q < (message.restoration ? 3 : 2)) qualityRef.current++;
          else if (q > 0 && meanMs < (q === 3 ? 19 : q === 2 ? 14 : 18)) qualityRef.current--;
          if (qualityRef.current !== q) {
            stableWindows = 0;
            meanMs = 0;
          }
        }
      }
      const next = pendingFrame.current;
      pendingFrame.current = null;
      if (next) queueMicrotask(next);
    };
    worker.onerror = (event) => {
      recover(event.message || "Worker startup failed");
    };
    if (useAi) worker.postMessage({ type: "load-model", forceWasm, modelUrl: `${import.meta.env.BASE_URL}models/aodnet.onnx` } satisfies WorkerMessage);
    return () => {
      window.clearInterval(watchdog);
      worker.onerror=null;
      worker.onmessage = null;
      worker.terminate();
      workerRef.current = null;
    };
  }, [fallback,requestKey,stopCamera, setStatus, cameraStatus, ai, forceWasm, raw, still, session]);

  useEffect(() => {
    if (cameraStatus !== "live") return;
    const video = videoRef.current;
    const captureCanvas = captureRef.current;
    const worker = workerRef.current;
    if (!video || !captureCanvas || (!worker && !raw)) return;
    const src=still ? imageRef.current : video;
    if(!src)return;
    epoch.current++;
    lastResultAtRef.current=completedRef.current=publish.current=0;
    setFps(0);
    let active = true;
    let animationId = 0;
    let videoCallbackId = 0;
    let captureFailed = false;

    refresh.current = true;
    adaptive.current = !resolution && !eco;
    let lastMediaTime = -1;
    let lastCapture = -Infinity;
    const capture = () => {
      if (!active || statusRef.current !== "live") return;
      const now = performance.now();
      if (busyRef.current) {
        pendingFrame.current = capture;
        return;
      }
      const vw=src instanceof HTMLImageElement ? src.naturalWidth:src.videoWidth;
      const vh=src instanceof HTMLImageElement ? src.naturalHeight:src.videoHeight;
      if ((still || (video.readyState >= 2 && !video.seeking)) && vw && vh &&
          (refresh.current || (!still && !video.paused && video.currentTime!==lastMediaTime)) &&
          (!eco || now-lastCapture >= 80)) {
        refresh.current = false;
        lastMediaTime = video.currentTime;
        frameStart.current = lastCapture = now;
        if(raw || !worker) {
          mediaRef.current.frame(src,src,vw,vh);
          return;
        }
        const high = highRef.current;
        const useHybrid = !!(method && presenterRef.current && high);
        const tier=useHybrid ? qualityRef.current : Math.min(qualityRef.current,2);
        const limit = resolution || (eco ? 320 : still ? 640 : profile==="performance" ? Math.min(320,[640,480,320,256][tier]) :
          profile==="quality" ? Math.max(480,[640,480,320,256][tier]) : profile==="balanced" ? [640,480,320,320][tier] : [640,480,320,256][tier]);
        const scale = Math.min(1,limit / Math.max(vw,vh));
        const width = Math.max(1, Math.round(vw*scale));
        const height = Math.max(1, Math.round(vh*scale));
        if (captureCanvas.width !== width) captureCanvas.width = width;
        if (captureCanvas.height !== height) captureCanvas.height = height;
        const context = captureCanvas.getContext("2d", { willReadFrequently: true });
        if (context) {
          try {
            const outScale = Math.min(1, (eco ? Math.max(640,limit) : profile==="performance" ? Math.max(960,limit) : profile==="quality" || still ? 1920 : 1280) / Math.max(vw,vh));
            const restoration = useHybrid && outScale>scale ? (eco ? 1 : method) : 0;
            if (restoration && high) {
              const w=Math.round(vw*outScale), h=Math.round(vh*outScale);
              if (high.width!==w) high.width=w;
              if (high.height!==h) high.height=h;
              high.getContext("2d",{alpha:false})!.drawImage(src,0,0,w,h);
            }
            // Both draws refer to the same decoded frame during this callback.
            context.drawImage(src, 0, 0, width, height);
            const image = context.getImageData(0, 0, width, height);
            busyRef.current = true;
            worker.postMessage({
              type: "frame",
              data: image.data.buffer,
              width,
              height,
              mode,
              intensity,
              restoration,
              eco, epoch:epoch.current,tuning,
            } satisfies WorkerMessage, [image.data.buffer]);
          } catch (error) {
            if (!captureFailed) {
              captureFailed = true;
              stopCamera(); setStatus("error");
              console.warn("Capture error",error);
              setCameraError(language.current?"\u06a9\u06cc\u0645\u0631\u06c1 \u062f\u0648\u0628\u0627\u0631\u06c1 \u06a9\u06be\u0648\u0644\u06cc\u06ba":"Could not read the frame. Reopen the camera or import again.");
            }
          }
        }
      }
    };
    const onFrame = () => {
      capture();
      if (active) {
        if (!clip && !still && "requestVideoFrameCallback" in video) {
          videoCallbackId = video.requestVideoFrameCallback(onFrame);
        } else {
          animationId = requestAnimationFrame(onFrame);
        }
      }
    };

    if (!clip && !still && "requestVideoFrameCallback" in video) {
      videoCallbackId = video.requestVideoFrameCallback(onFrame);
    } else {
      animationId = requestAnimationFrame(onFrame);
    }
    return () => {
      active = false;
      pendingFrame.current = null;
      if (animationId) cancelAnimationFrame(animationId);
      if (videoCallbackId && "cancelVideoFrameCallback" in video) video.cancelVideoFrameCallback(videoCallbackId);
    };
  }, [fallback,requestKey,cameraStatus, intensity, mode, eco, ai, forceWasm, resolution, method, clip, still, session, profile, raw, tuning, stopCamera, setStatus]);


  return {retry,originalRef,highRef,captureRef,canvasRef,modelStatus,modelDetail,backend,low,metrics,
    scene,latency,fps,calibration,refresh,invalidate,raw,hasGL:!!presenterRef.current};
}
