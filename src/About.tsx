import { useState } from "react";
import { Camera, ChevronsLeftRight, ChevronDown, ArrowUpRight } from "lucide-react";
import "./about.css";

const stack = ["React","TypeScript","Python","PyTorch","AOD-Net","ONNX Runtime Web","WebGL2","WebAssembly","WebGPU","OpenCV.js","Computer Vision","PWA"];

export default function About({urdu}:{urdu:boolean}) {
  const [split,setSplit] = useState(48);
  const [step,setStep] = useState(0);
  const t = (en:string,ur:string)=>urdu?ur:en;
  const stages = [
    [t("Camera input","کیمرے کا منظر"),t("Keep a full frame and send a smaller copy to the processing worker.","اصل فریم محفوظ رکھ کر چھوٹی نقل ورکر کو بھیجی جاتی ہے۔")],
    [t("Scene analysis","منظر کا جائزہ"),t("Sample contrast, lighting and motion to temper enhancement when information is sparse.","روشنی، تضاد اور حرکت سے اندازہ لگایا جاتا ہے کہ کتنی تبدیلی مناسب ہے۔")],
    [t("AI inference","اے آئی کا تجزیہ"),t("AOD-Net runs on a reduced grid through WebGPU or WebAssembly. Classical filters remain available if inference fails.","اے او ڈی نیٹ چھوٹی تصویر پر چلتا ہے۔ ناکامی کی صورت میں روایتی فلٹر دستیاب ہیں۔")],
    [t("Correction map","تبدیلی کا نقشہ"),t("Pack the colour differences and source brightness together for the renderer.","رنگ کے فرق اور اصل روشنی کو ایک نقشے میں جمع کیا جاتا ہے۔")],
    [t("Guided HD restoration","ایچ ڈی بحالی"),t("A WebGL2 shader uses the original boundaries to guide corrections across the larger image.","ویب جی ایل اصل تصویر کے کناروں کی مدد سے بڑی تصویر پر تبدیلی لگاتا ہے۔")],
    [t("Enhanced output","بہتر منظر"),t("Present the result alongside the matching source frame for a synchronized comparison.","ایک ہی لمحے کی اصل اور بہتر تصویر ساتھ دیکھی جا سکتی ہے۔")]
  ];

  return <main className="study" dir={urdu?"rtl":"ltr"} lang={urdu?"ur":"en"}>
    <nav>
      <a href="/"><img src="/icons/icon.svg" alt="" width="38" height="38"/>FogSight AI</a>
      <a href="/?studio=1">{t("AI Studio","اے آئی اسٹوڈیو")} <ArrowUpRight/></a>
    </nav>
    <section className="study-intro">
      <div>
        <small>{t("Computer vision · On device","کمپیوٹر وژن · آپ کے آلے پر")}</small>
        <h1>{t("Clarity in","وضاحت")} <em>{t("Every Frame.","ہر فریم میں۔")}</em></h1>
        <p>{t("Fog scatters light and softens the boundaries between objects. FogSight AI adjusts contrast in the details your camera still captures, right in your browser.","دھند روشنی بکھیرتی ہے اور اشیا کے کنارے مدھم کرتی ہے۔ فوگ سائٹ آپ کے براؤزر میں کیمرے کی نظر آنے والی تفصیلات کا تضاد بہتر بناتا ہے۔")}</p>
        <div className="study-actions">
          <a href="/?camera=1"><Camera/>{t("Open Live Camera","کیمرہ کھولیں")}</a>
          <a href="#technology">{t("Explore Technology","ٹیکنالوجی دیکھیں")} <ChevronDown/></a>
        </div>
      </div>
      <figure>
        <div className="study-demo" dir="ltr">
          <div style={{clipPath:"inset(0 "+(100-split)+"% 0 0)"}}/>
          <b hidden={split<25}>{t("Original","اصل")}</b><b hidden={split>70}>{t("Guided HD","گائیڈڈ ایچ ڈی")}</b>
          <span style={{left:split+"%"}}><ChevronsLeftRight/></span>
          <input aria-label={t("Drag to compare the same frame","موازنہ کرنے کے لیے کھینچیں")} type="range" min="0" max="100" value={split} onChange={e=>setSplit(+e.target.value)}/>
        </div>
        <figcaption>{t("Drag to compare · Phase 3 Auto sample · 640 × 360 per side","موازنے کے لیے کھینچیں · مرحلہ ۳ کا خودکار نمونہ · ہر طرف ۶۴۰ × ۳۶۰")}<br/>
          <a href="https://commons.wikimedia.org/wiki/File:Morning_Fog_on_Lake_BRoll_10s.webm">Morning Fog on Lake</a> · Alabama Extension, ACES / Margaret Barse · CC0
        </figcaption>
      </figure>
    </section>
    <section id="technology">
      <small>{t("01 / Architecture","۰۱ / ساخت")}</small>
      <h2>{t("Follow a frame","ایک فریم کا سفر")}</h2>
      <div className="study-flow">
        {stages.map(([title],i)=><button key={i} aria-pressed={step===i} onClick={()=>setStep(i)}><span>0{i+1}</span>{title}</button>)}
      </div>
      <p aria-live="polite">{stages[step][1]}</p>
      <ul dir="ltr">{stack.map(name=><li key={name}>{name}</li>)}</ul>
    </section>
    <section>
      <small>{t("02 / Model development","۰۲ / ماڈل کی تیاری")}</small>
      <h2>{t("Training on paired scenes","ایک ہی منظر کی دو تصاویر")}</h2>
      <p>{t("The five convolution layers of AOD-Net learned from 45 paired foggy and clear scenes. Training used 800 Adam steps with mean absolute error and included clear patches to discourage changes in clear weather.","اے او ڈی نیٹ کی پانچ تہوں کو ۴۵ مناظر کی دھندلی اور صاف تصاویر پر تربیت دی گئی۔ ایڈم کے ۸۰۰ مراحل میں اوسط مطلق فرق کم کیا گیا۔ صاف نمونے بھی شامل کیے گئے تاکہ غیر ضروری تبدیلی کم ہو۔")}</p>
      <p>{t("Ten separate scenes were reserved for PSNR evaluation. The FP32 ONNX export accepts varying frame sizes. Numerical checks compare its output with PyTorch.","دس الگ مناظر پی ایس این آر جانچ کے لیے رکھے گئے۔ ایف پی ۳۲ ماڈل مختلف سائز پر چلتا ہے۔ او این این ایکس کے نتائج کا پائی ٹارچ سے عددی موازنہ کیا جاتا ہے۔")}</p>
      <figcaption><a href="https://data.vision.ee.ethz.ch/cvl/ntire19/dense-haze/">Dense-Haze</a> · C. O. Ancuti, C. Ancuti, M. Sbert &amp; R. Timofte, ICIP 2019</figcaption>
    </section>
    <section>
      <small>{t("03 / Historical measurements","۰۳ / سابقہ پیمائش")}</small>
      <h2>{t("Resolution and speed","ریزولوشن اور رفتار")}</h2>
      <p>{t("Phase 3 before the offline fix. Windows headless Edge, Intel Gen-9 adapter, WASM inference and WebGL2 output. A virtual 720p camera ran at 30 FPS with Auto at 68%. Each sample lasted about six seconds after settling. Mobile performance remains unverified.","مرحلہ ۳ میں آف لائن اصلاح سے پہلے ونڈوز ایج، انٹیل جنریشن ۹، ویب اسمبلی اور ویب جی ایل ۲ استعمال ہوئے۔ مجازی کیمرہ ۷۲۰ پی، ۳۰ فریم فی سیکنڈ اور خودکار شدت ۶۸ فیصد تھی۔ ہر پیمائش تقریباً چھ سیکنڈ جاری رہی۔ موبائل کی رفتار کی تصدیق باقی ہے۔")}</p>
      <table dir="ltr">
        <thead><tr>{[t("AI grid","اے آئی"),t("HD output","نتیجہ"),t("FPS","فریم فی سیکنڈ"),t("Pipeline","کل وقت")].map(x=><th key={x}>{x}</th>)}</tr></thead>
        <tbody>{[["256×144","21.1","46.63"],["320×180","14.6","68.36"],["480×270","7.74","128.73"]].map(([size,fps,ms])=><tr key={size}><td>{size}</td><td>1280×720</td><td>{fps}</td><td>{ms} ms</td></tr>)}</tbody>
      </table>
    </section>
    <section>
      <small>{t("04 / Developer","۰۴ / ڈویلپر")}</small>
      <h2>Muhammad Mahaz Noor</h2>
      <p>{t("Computer Science Graduate | AI/ML & Frontend Developer","کمپیوٹر سائنس گریجویٹ | اے آئی، مشین لرننگ اور فرنٹ اینڈ ڈویلپر")}</p>
      <a href="/">{t("Return to FogSight AI","فوگ سائٹ پر واپس جائیں")} <ArrowUpRight/></a>
    </section>
    <footer>{t("Experimental · Parked use only. Hidden details cannot be recovered reliably.","تجرباتی · صرف کھڑی گاڑی میں۔ چھپی ہوئی تفصیلات قابل بھروسا طور پر بحال نہیں ہوتیں۔")}</footer>
  </main>
}
