import {Camera,Check,Images,Info,LockKeyhole,Settings2,Upload,WifiOff,ScanLine,Layers,Orbit} from "lucide-react";
import {translator} from "./preferences";

type Props={urdu:boolean;studio:boolean;openStudio:(value:boolean)=>void;start:()=>void;
  gallery:()=>void;settings:()=>void;tour:()=>void;importFile:()=>void;error:string;
  online:boolean;ready:boolean;starting:boolean;cancel:()=>void;update?:()=>void};

export function Welcome({urdu,studio,openStudio,start,gallery,settings,tour,importFile,error,online,ready,starting,cancel,update}:Props){
  const t=translator(urdu);
  return <section className="welcome">
    <div className="mast">
      <div className="brand" dir="ltr"><img src="/icons/icon.svg" alt=""/><strong>FogSight <em>AI</em></strong></div>
      <button aria-label={t("Quick tour","مختصر رہنمائی")} onClick={tour}><Info/></button>
    </div>
    <div className="intro">
      <div className="horizon" aria-hidden="true">
        <svg viewBox="0 0 480 220" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="mist" x2="0" y2="1"><stop stopColor="#161515"/><stop offset=".65" stopColor="#786652"/><stop offset="1" stopColor="#191714"/></linearGradient>
            <radialGradient id="sunset"><stop stopColor="#ffc565" stopOpacity=".65"/><stop offset="1" stopColor="#ffa631" stopOpacity="0"/></radialGradient>
          </defs>
          <path fill="url(#mist)" d="M0 0h480v220H0z"/>
          <ellipse fill="url(#sunset)" cx="240" cy="113" rx="176" ry="125"/>
          <circle cx="240" cy="114" r="33" fill="#ffda88"/>
          <path fill="#867054" d="M0 92l90 13 25-9 50 16 24-3 32 13 20-5 19 5 68-23 42 1 70-34 40 8v146H0"/>
          <path fill="#584e43" d="M0 69l57 20 43 21 18-2 52 16 31 3 39 17 53-9 56-23 55-7 76-24v139H0"/>
          <path fill="#a08e75" opacity=".48" d="M0 111q142 11 252 29t228-30v110H0"/>
          <path fill="#312e2a" d="M0 88q75 10 130 43l65 17 80 12 77-32 35-5 93-38v135H0"/>
          <path fill="#151515" d="M0 125l48-1 87 31 96 23 79-20 78-9 92-29v100H0"/>
          <path fill="#050505" d="M0 132q94 8 198 65l128-20 154-36v79H0"/>
        </svg>
      </div>
      <div className="intro-copy">
        <small>{studio?t("AI Studio","اے آئی اسٹوڈیو"):t("Clarity in Every Frame.","ہر فریم میں وضاحت")}</small>
        <h1>{studio?t("Enhance your media.","اپنی تصویر یا ویڈیو بہتر بنائیں"):t("See more through the haze.","دھند میں مزید دیکھیں")}</h1>
        <p>{studio?t("Drop a photo or video here, or choose one from your device.","تصویر یا ویڈیو یہاں چھوڑیں یا اپنے آلے سے منتخب کریں۔"):t("Bring out visible details in fog with real-time, on-device AI.","اپنے آلے پر اے آئی سے دھند میں موجود تفصیل بہتر بنائیں۔")}</p>
      </div>
      <div className="gate-actions">
        {error&&<p role="alert">{error}</p>}
        <button className="primary" disabled={starting} onClick={studio?importFile:start}>
          {starting?<img className="pulse" width="28" src="/icons/icon.svg" alt=""/>:studio?<Upload/>:<Camera/>}
          {starting?t("Opening…","کھل رہا ہے"):studio?t("Choose photo or video","تصویر یا ویڈیو منتخب کریں"):error?t("Try camera again","کیمرا دوبارہ آزمائیں"):t("Start Camera","کیمرا شروع کریں")}
        </button>
        {starting?<button className="secondary" onClick={cancel}>{t("Cancel","منسوخ کریں")}</button>:!studio&&<button className="secondary" onClick={importFile}><Upload/>{t("Enhance Photo or Video","تصویر یا ویڈیو بہتر بنائیں")}</button>}
        <div className="privacy"><LockKeyhole/>{t("Processed on your device","آپ کے آلے پر پراسیسنگ")}</div>
        {update&&<button className="link" onClick={update}>{t("Install update","اپ ڈیٹ کریں")}</button>}
      </div>
    </div>
    <div className="network">{online?<Check/>:<WifiOff/>}{ready?t("Offline AI ready","آف لائن اے آئی تیار ہے"):online?t("Online","آن لائن"):t("Offline · AI cache unverified","آف لائن · اے آئی کی تصدیق نہیں ہوئی")}</div>
    <nav className="destinations">
      <button aria-pressed={!studio} disabled={starting} onClick={()=>openStudio(false)}><ScanLine/>{t("Live Vision","براہ راست")}</button>
      <button aria-pressed={studio} disabled={starting} onClick={()=>openStudio(true)}><Layers/>{t("AI Studio","اسٹوڈیو")}</button>
      <button onClick={gallery}><Images/>{t("Gallery","گیلری")}</button>
      <button onClick={settings}><Settings2/>{t("Settings","ترتیبات")}</button>
      <a href="/about" aria-label={t("About Technology","ٹیکنالوجی کے بارے میں")}><Orbit/>{t("About","تعارف")}</a>
    </nav>
  </section>
}
