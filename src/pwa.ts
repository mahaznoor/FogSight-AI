import { useEffect, useState } from "react";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";

interface InstallRequest extends Event {
  prompt(): Promise<unknown>;
}

// The browser may offer installation before React has mounted.
let request: InstallRequest | undefined;
const changed = "fogsight-install-changed";
function remember(next?: InstallRequest) {
  request = next;
  window.dispatchEvent(new Event(changed));
}
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  remember(event as InstallRequest);
});
window.addEventListener("appinstalled", () => remember());

// Workbox precaches immutable build assets and the model. The vision worker
// stores the versioned WASM separately on first use. OpenCV is optional.
async function cachedForInference(): Promise<boolean> {
  if (!navigator.serviceWorker?.controller || !("caches" in window)) return false;
  const names = await caches.keys();
  const name = names.find(key => key.startsWith("workbox-precache") &&
    key.endsWith(new URL("/", location.href).href));
  if (!name || !names.includes("fogsight-onnx-wasm")) return false;
  const precache = await caches.open(name);
  const paths = (await precache.keys()).map(entry => new URL(entry.url).pathname);
  const required = ["/index.html", "/models/aodnet.onnx", "/manifest.webmanifest", "/icons/icon.svg"];
  const current = document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>(
    'script[type=module][src], link[rel=stylesheet][href]');
  for (const el of current) {
    const asset = new URL("src" in el ? el.src : el.href);
    if (asset.origin === location.origin) required.push(asset.pathname);
  }
  return required.every(path => paths.includes(path)) &&
    paths.some(path => path.startsWith("/assets/vision.worker-")) &&
    paths.some(path => path.startsWith("/assets/ort.webgpu.bundle.min-")) &&
    !!(await (await caches.open("fogsight-onnx-wasm")).match(wasmUrl))?.ok;
}

export function usePwa() {
  const [online,setOnline] = useState(navigator.onLine);
  const [ready,setReady] = useState(false);
  const [canInstall,setCanInstall] = useState(!!request);
  const [waiting,setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    const events = new AbortController();
    const {signal} = events;
    let timer = 0;
    async function verify() {
      window.clearTimeout(timer);
      if (document.hidden || !import.meta.env.PROD || !("serviceWorker" in navigator)) return;
      const ok = await cachedForInference().catch(() => false);
      if (!signal.aborted) {
        setReady(ok);
        timer = window.setTimeout(verify, ok ? 60000 : 5000);
      }
    }
    function network() {
      setOnline(navigator.onLine);
      void verify();
    }
    function offer() { setCanInstall(!!request); }
    window.addEventListener(changed, offer, {signal});
    window.addEventListener("online", network, {signal});
    window.addEventListener("offline", network, {signal});
    document.addEventListener("visibilitychange", network, {signal});
    offer();
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", verify, {signal});
      void navigator.serviceWorker.register("/sw.js").then(registration => {
        if (signal.aborted) return;
        function check() {
          setWaiting(registration.active ? registration.waiting : null);
        }
        function watch() {
          check();
          registration.installing?.addEventListener("statechange", check, {signal});
        }
        registration.addEventListener("updatefound", watch, {signal});
        navigator.serviceWorker.addEventListener("controllerchange", check, {signal});
        watch();
        void verify();
      }).catch(() => { if (!signal.aborted) setReady(false); });
    }
    return () => {
      events.abort();
      window.clearTimeout(timer);
    };
  }, []);

  function install() {
    const prompt = request;
    remember();
    if (prompt) void prompt.prompt().catch(() => undefined);
  }

  // The UI only permits this action while idle. Another tab activating a
  // waiting worker must never force a reload of this tab during a capture.
  function update() {
    if (!waiting || waiting.state !== "installed") return;
    navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), {once:true});
    waiting.postMessage({type:"SKIP_WAITING"});
  }

  return {online,ready,canInstall,install,updateAvailable:!!waiting,update};
}
