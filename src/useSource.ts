import {useCallback,useEffect,useRef,useState} from "react";
import type {CameraFacing} from "./types";
type CameraStatus="idle"|"starting"|"live"|"error";
type Range = {min:number;max:number;step?:number};
export interface Hardware {
  exposureCompensation?:Range; focusDistance?:Range; zoom?:Range; focusMode?:string[]; torch?:boolean;
}
export function useSource(cameraSize:number,urdu=false) {
  const imageRef=useRef<HTMLImageElement>(null);
  const [still,setStill]=useState(false);
  const [session,setSession]=useState(0);
  const [torch,setTorch]=useState(false);
  const [time,setTime]=useState(0);
  const [duration,setDuration]=useState(0);
  const [speed,setSpeed]=useState(1);
  const onStop=useRef<()=>void>(()=>{});
  const videoRef = useRef<HTMLVideoElement>(null);
  const urlRef = useRef("");
  const [clip,setClip] = useState(false);
  const [paused,setPaused] = useState(false);
  const [lenses,setLenses] = useState<MediaDeviceInfo[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequestRef = useRef(0);
  const statusRef = useRef<CameraStatus>("idle");
  const facingRef = useRef<CameraFacing>("environment");
  const [zoom,setZoom] = useState(1);
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("idle");
  const [cameraError, setCameraError] = useState("");
  const [facing, setFacing] = useState<CameraFacing>("environment");
  const setStatus = useCallback((status: CameraStatus) => {
    statusRef.current = status;
    setCameraStatus(status);
  }, []);

  const stopCamera = useCallback(() => {
    cameraRequestRef.current++;
    setStatus("idle");
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
      video.removeAttribute("src");
      video.load();
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = "";
    setClip(false);
    setLenses([]);
    setPaused(false);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    imageRef.current?.removeAttribute("src");
    setStill(false);
    setZoom(1);
    setTorch(false);
    setTime(0);
    setDuration(0);
    setSpeed(1);
    onStop.current();
  }, [setStatus]);

  async function openClip(file: File) {
    stopCamera();
    const id = cameraRequestRef.current;
    setSession(id);
    const photo=file.type.startsWith("image/");
    const video = videoRef.current!;
    setCameraError("");
    setFacing("environment");
    setClip(!photo);
    setStill(photo);
    setStatus("starting");
    const url=urlRef.current=URL.createObjectURL(file);
    try {
      if(photo){
        if(!/^image\/(jpeg|jpg|webp|avif|png|heic|heif|bmp)$/i.test(file.type))throw Error("Unsupported format");
        const image=imageRef.current!;
        image.src=url;
        await image.decode();
      }else{
        video.src=url;
        video.playbackRate=1;
        await video.play();
      }
      if (cameraRequestRef.current === id) setStatus("live");
    } catch {
      if (cameraRequestRef.current !== id) return;
      stopCamera();
      setCameraError(urdu?"JPEG، PNG، MP4 یا WebM آزمائیں۔":"Cannot open this format. Try JPEG, PNG, MP4 or WebM.");
      setStatus("error");
    }
  }

  const startCamera = useCallback(async (nextFacing: CameraFacing = facingRef.current, deviceId?:string,size=cameraSize) => {
    stopCamera();
    const requestId = cameraRequestRef.current;
    setSession(requestId);
    setCameraError("");
    setStatus("starting");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera access requires a supported browser and a secure HTTPS connection.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          ...(deviceId ? {deviceId:{exact:deviceId}} : {facingMode:{ideal:nextFacing}}),
          width: { ideal: size },
          height: { ideal: Math.round(size*9/16) },
          frameRate: { ideal: 30, max: 30 },
        },
      });
      if (requestId !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      facingRef.current = nextFacing;
      setFacing(nextFacing);
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        throw new Error("Camera preview could not be initialized.");
      }
      video.srcObject = stream;
      stream.getVideoTracks().forEach((track) => {
        track.addEventListener("ended", () => {
          if (requestId === cameraRequestRef.current && statusRef.current === "live") {
            setCameraError(urdu?"کیمرے کا رابطہ ختم ہوا۔":"The camera stream ended.");
            stopCamera();
            setStatus("error");
          }
        }, { once: true });
      });
      await video.play();
      if (requestId !== cameraRequestRef.current) return;
      const actual = stream.getVideoTracks()[0].getSettings().facingMode;
      if (navigator.mediaDevices.enumerateDevices) {
        void navigator.mediaDevices.enumerateDevices().then(devices=>{
          if(requestId===cameraRequestRef.current) setLenses(devices.filter(d=>d.kind==="videoinput" && d.deviceId));
        }).catch(()=>{});
      }
      if (actual === "user" || actual === "environment") { setFacing(actual); facingRef.current=actual; }
      setStatus("live");
    } catch (error) {
      if (requestId !== cameraRequestRef.current) return;
      stopCamera();
      const name=error instanceof Error?error.name:"";
      const message=!navigator.mediaDevices?.getUserMedia
        ?urdu?"محفوظ HTTPS براؤزر درکار ہے۔":"Open in a supported browser over HTTPS."
        :name==="NotAllowedError"?urdu?"سائٹ کی ترتیبات میں کیمرے کی اجازت دیں۔":"Allow camera access in site settings, then retry."
        :name==="NotReadableError"?urdu?"کیمرا استعمال کرنے والی ایپ بند کریں۔":"Close other apps using the camera and retry."
        :urdu?"کیمرا دستیاب نہیں۔ فائل منتخب کریں۔":"Camera unavailable. Check the device or choose a file.";
      setCameraError(message);
      setStatus("error");
    }
  }, [setStatus, stopCamera,cameraSize,urdu]);


  useEffect(()=>{
    const hide=()=>{if(document.hidden)stopCamera()};
    document.addEventListener("visibilitychange",hide);
    window.addEventListener("pagehide",stopCamera);
    return ()=>{
      document.removeEventListener("visibilitychange",hide);
      window.removeEventListener("pagehide",stopCamera);
      stopCamera();
    };
  },[stopCamera]);

  const track=streamRef.current?.getVideoTracks()[0];
  const caps=track?.getCapabilities?.() as Hardware|undefined;
  const live=cameraStatus==="live";
  const apply=async (values:Record<string,unknown>)=>{
    if(!track)return;
    try{
      await track.applyConstraints({advanced:[values as MediaTrackConstraintSet]});
      if(!track.enabled || track.readyState==="ended")return;
      if("torch" in values){
        const active=(track.getSettings() as {torch?:boolean}).torch;
        if(active===undefined)throw Error();
        setTorch(active);
      }
      setCameraError("");
    }catch{setCameraError(urdu?"یہ ترتیب دستیاب نہیں۔":"Camera adjustment unavailable.")}
  };
  const toggle=async()=>{
    const video=videoRef.current!;
    try{if(video.paused)await video.play();else video.pause()}
    catch{setCameraError(urdu?"دوسری ویڈیو آزمائیں۔":"Playback failed. Try another video.")}
  };
  const changeSpeed=(v:number)=>{
    try{videoRef.current!.playbackRate=v;setSpeed(v)}
    catch{setCameraError(urdu?"یہ رفتار دستیاب نہیں۔":"Playback speed unavailable.")}
  };
  return {videoRef,imageRef,onStop,setCameraError,setStatus,statusRef,stopCamera,startCamera,openClip,clip,still,
    cameraStatus,cameraError,live,session,facing,lenses,track,caps,apply,torch,zoom,setZoom,time,setTime,duration,
    setDuration,paused,setPaused,speed,changeSpeed,toggle};
}
