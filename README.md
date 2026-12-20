<p align="center"><img src="public/icons/icon-192.png" width="88" alt="FogSight aperture logo"></p>

# FogSight AI

[![Live Demo](https://img.shields.io/badge/Live_Demo-FFB000?style=for-the-badge&logo=netlify&logoColor=black)](https://fogsight-ai.netlify.app/)
[![Project Showcase](https://img.shields.io/badge/Project_Showcase-171717?style=for-the-badge&logo=github&logoColor=white)](https://fogsight-ai.netlify.app/about)

**Clarity in Every Frame.** FogSight AI is a mobile-first camera and editing studio that enhances visible detail in fog. It runs a locally trained neural network in the browser and applies its corrections to the original camera frame. Photos and video stay on your device unless you choose to share them.

[Quick start](#local-development) · [Architecture](#how-frames-move) · [Benchmarks](#historical-performance-and-future-work) · [Model provenance](MODEL_SETUP.md) · [Feature status](FEATURE_STATUS.md)

> **Parked use only.** This experimental tool can distort or obscure real features. Never use it for navigation or driving decisions. It cannot reliably recover fully hidden objects.

<p align="center">
  <img src="docs/screenshots/start.png" width="36%" alt="FogSight AI start screen with camera and media import actions">
  <img src="docs/screenshots/about.png" width="36%" alt="FogSight technology page showing the lake comparison">
</p>

*Production screenshots captured in desktop Edge at a simulated 390 × 844 viewport.*

## Features

| Workspace | What you can do |
| --- | --- |
| Live Vision | Start rear-camera enhancement, hold to see the original, or compare the same frame with a sliding divider. |
| AI Studio | Import photos and clips, adjust nine scene modes, undo edits and export synchronized comparisons. |
| Gallery | Save selected captures in IndexedDB, filter by type, download or share. |
| Settings | Choose English or Urdu, tune camera controls and review real processing diagnostics. |
| About | Explore the model, architecture and recorded results at `/about`. |

![Original and enhanced lake frames from a recorded validation clip](comparisons/day-Auto.jpg)

*Historical Auto sample from Morning Fog on Lake, Alabama Extension / Margaret Barse, CC0. [Footage credits and recorded comparisons](comparisons/README.md).*

## Local development

Use Node 22.18+ and npm. For a fresh checkout in PowerShell run

```powershell
git clone https://github.com/mahaznoor/FogSight-AI.git
cd FogSight-AI
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173 or the address printed by Vite. Allow camera access only when ready. For a production preview stop the dev server and run

```powershell
npm.cmd run typecheck
node --experimental-strip-types scripts/test.mjs
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1
```

For the optional short production smoke test install Playwright Core locally with `npm.cmd install --prefix artifacts playwright-core --ignore-scripts` and run `node scripts/product-check.mjs` with Edge installed. The script starts its own preview and uses synthetic camera input.

## Using the camera

- Tap **Start Camera** and allow camera access. A new session requests the rear camera and starts in Auto with Guided HD where available. Auto varies correction around a 68% base. Standard enhancement remains available on AI failure. Retry reinitializes the worker.
- Hold Original for a temporary view or tap to switch. Compare provides a synchronized divider. Open Adjust for side-by-side viewing, nine modes, zoom and intensity. Double tap the view to hide controls. Original mode and zero intensity bypass processing.
- Use **AI Studio** to select a local photo or video or drop a file on the desktop app. Adjust the result, undo recent enhancement edits, or reset to Automatic. For video choose Video and tap the export arrow. Stop or cancel while exporting.
- Open **About** at [the local case study](http://127.0.0.1:5173/about) for the interactive sample and architecture walkthrough.
- Open Settings for language, profiles, processing, camera and capture options. Preferences persist in this browser. Camera access, focus, light and lens switching depend on exposed hardware controls. Digital zoom adds no detail.
- Choose Enhanced, Original or Pair as the capture layout independently of the divider. Tap the shutter for a photo. In Video, start recording, pause or resume and stop to preview. On imported clips the export button starts from the beginning. Export runs in real time at playback speed. Imported audio depends on browser track capture. Camera recording is silent by default. Microphone access requires explicit opt-in for the next recording and browser permission. Choose 15–300 seconds and 2, 5 or 8 Mbps. Frames may drop. An 88 MiB soft stop and 96 MiB rejection threshold protect encoded data. They do not cap total memory.
- Save writes to the local browser gallery. Download creates a separate file. Share uses the system chooser where available. No automatic media uploads or gallery saves. Deleting a gallery item leaves downloaded copies intact. Browser storage can be cleared or evicted.
- Use the production build online first and wait for active inference and offline readiness. Test an offline reload before relying on cached assets. Install through the browser where supported. Updates can be applied while idle. Optional OpenCV may require an online load.

## Technology and compatibility

React, TypeScript, Vite and Tailwind CSS render the UI. Inter and Noto Sans Arabic are bundled locally. A Web Worker runs ONNX Runtime Web, custom image filters and optional OpenCV.js processing. WebGL2 presents the HD correction. IndexedDB holds explicit saves. Workbox caches production assets.

Use a modern browser with camera permission on HTTPS or localhost. Hardware switching, focus, exposure, zoom and torch controls depend on reported capabilities. Recording requires canvas captureStream and MediaRecorder with a supported format. Native sharing, wake lock and installation depend on the device. The app has no automatic media uploads or trackers.

The existing five-convolution AOD-Net was trained on Dense-Haze and exported to dynamic-size FP32 ONNX. See [training and dataset credit](MODEL_SETUP.md) for methodology and rights. The model estimates visible corrections. Fully obscured detail cannot be recovered reliably.

## How frames move

```mermaid
flowchart TD
    A["Camera or imported media"] --> B["Single source snapshot"]
    B --> C["Downsample and analyze scene"]
    C --> D["AOD-Net FP32 via WebGPU or WASM"]
    C --> E["Classical filtering"]
    D --> F["Correction map"]
    E --> F
    F --> G["Guided or bilateral WebGL2 restoration"]
    B --> G
    G --> H["Enhanced frame"]
    B --> I["Synchronized comparison"]
    H --> I
    I --> J["Preview or explicit local capture"]
```

The diagram shows hybrid mode. Standard and 2D fallback paths can present the processed grid directly. The worker uses the classical path while AI is unavailable.

### Training and export

The [training script](scripts/train.py) uses paired hazy and clear images, 800 Adam updates and mean absolute error. The [export script](scripts/export_aodnet.py) produces the bundled [9,180-byte FP32 model](public/models/aodnet.onnx). No raw dataset or private checkpoint is required to run the app. See [model setup](MODEL_SETUP.md) for citations, checksum and optional reproduction steps.

### Runtime

App coordinates useSource, usePipeline and useMedia. A single worker request owns the matching source snapshot until presentation. The worker measures scene changes and runs local classical filters or AOD-Net. Automatic selection compares available WASM and WebGPU runtimes. AI active requires successful inference. The WebGL2 presenter can apply guided or bilateral corrections to a larger source image. Standard processing and 2D fallback have different output limits. The inference grid, restored canvas and CSS display sizes are separate. Capture consumes a synchronized pair immediately after drawing.

See [feature status](FEATURE_STATUS.md), [development report](FINAL_DEVELOPMENT_REPORT.md), [model setup](MODEL_SETUP.md), [historical measurements](PHASE3_REPORT.md) and [fixture comparisons](comparisons/README.md).

## Historical performance and future work

The [Phase 3 report](PHASE3_REPORT.md) records Windows headless Edge testing with a virtual 1280 × 720 camera, WASM inference and WebGL2 presentation. These two [cached-runtime samples](benchmarks/phase3.json) are historical desktop observations.

| AI input | Restoration and output | FPS | Mean inference | Mean pipeline | Private memory |
| --- | --- | ---: | ---: | ---: | ---: |
| 256 × 144 | 1280 × 720 | 22.07 | 16.30 ms | 44.37 ms | 498 MiB |
| 320 × 180 | 1280 × 720 | 15.42 | 24.66 ms | 64.86 ms | 506 MiB |

A larger output does not imply 720p neural inference. Current mobile throughput and sustained stability remain unverified.

Next validation covers Android and iOS camera behavior, audio synchronization, independent daytime and nighttime footage, storage pressure, memory and thermal behavior.

## HTTPS mobile preview

Build first. Use an IP on the development computer and a certificate trusted by your phone with that address in the subject alternative names. Supply your own certificate and private key outside the public and dist directories. Replace the example IP and paths in PowerShell.

~~~powershell
npm.cmd run build
node scripts/mobile.mjs 192.168.1.20 C:\certs\fog.crt C:\certs\fog.key
~~~

On the same trusted LAN open https://192.168.1.20:4443 with the matching address. The script serves the production build on that interface. No automatic firewall or trust-store changes are made. Stop with Ctrl+C. If the address or certificate is rejected, resolve the certificate and network configuration before starting the camera. Verify the device reports a secure context, isolation and actual engine in use. Self-signed localhost test certificates do not cover your phone's LAN connection.

## HTTPS deployment

Build the project and publish the contents of `dist/` to a static HTTPS host. `netlify.toml` includes baseline security headers; Netlify automatically serves the SPA and service worker. Vercel, Cloudflare Pages, or another static host can also publish `dist/`; configure the equivalent camera permission policy and ensure the host serves `.wasm` as `application/wasm`. Do not deploy the development server as a production service.

For Netlify use the repository root, Node 22, npm run build and dist. No environment secrets are needed. Deploy at the domain root. Verify HTTPS, camera permission, /models/aodnet.onnx, /manifest.webmanifest, /sw.js and the hashed WASM file in DevTools. Check application/wasm and camera=(self), then reload offline after successful inference. Test installation from the browser menu. See [remaining checks](PROJECT_STATUS.md).


## Developer

**Muhammad Mahaz Noor**

Computer Science Graduate | AI/ML & Frontend Developer
