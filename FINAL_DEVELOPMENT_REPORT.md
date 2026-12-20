# FogSight AI | Professional product transformation

Developed by Muhammad Mahaz Noor. Local production build available in dist. Parked use only. Enhancement may introduce artifacts or hide details.

## Delivered

Live Vision opens from one Start Camera action. A compact toolbar replaces persistent mode and performance controls. The redesigned start screen uses an original inline landscape, local Inter and Noto Sans Arabic fonts, and the existing amber optical mark. The same brand assets serve the PWA. AI Studio supports import, drag and drop, synchronized comparison, undo and export. Gallery filters, swipe navigation, grouped Settings and the bilingual /about engineering case study complete the five sections.

### Startup and processing

Saved experimental settings previously carried into a new camera session. This explains how Night at 1% could recur. No evidence established that a specific previous loading screenshot represented a permanent failure. New camera sessions request the rear lens, AI, Auto, a 68% base, automatic provider and resolution, and Guided HD. Profiles and camera size remain preferences. Strength varies with image statistics. The system samples local contrast and dark channels and smooths shadow, highlight, motion and noise signals. It protects neutral colour and limits correction when little detail remains.

AI active requires actual AOD-Net output. Camera opening times out after 30 seconds. A watchdog checks for 45 seconds without model startup progress or 20 seconds without a requested frame. A stalled AI worker can restart in classical mode. Retry starts a new attempt. Camera failures have recovery guidance. Detailed metrics remain in Settings. The FP32 source and built model match SHA-256 0790638D41DA50A2615667231DF89CF7CD977BEC0B51A361F788CA208E1E4DA0.

### Capture and limits

Tap Original to switch, hold to peek, or choose split or side-by-side viewing. Capture uses the same source and output pair. The 120-second default was a memory safeguard. Presets now reach 300 seconds with chunked recording, an 88 MiB soft stop and rejection above 96 MiB. This bounds retained encoded data but total memory may be higher. The requested bitrate is a hint. Camera audio is off by default. Optional microphone access applies to one recording. Imported audio depends on media element capture support. The browser chooses from supported recording formats. Real-time export can drop frames or finish early.

## Actual checks

- npm.cmd run typecheck, node --experimental-strip-types scripts/test.mjs and npm.cmd run build passed. Fast checks cover mode bypass, tone, low detail, temporal reset, night, shadow and chroma behavior. Workbox generated 20 precache entries. Vite issued existing OpenCV browser externalization warnings and Node reported experimental type stripping.
- node scripts/product-check.mjs passed in headless desktop Edge using a synthetic camera. Verified startup over saved Night/1%, original toggle, comparison, preset switching, JPEG decode at 1280 × 720, gallery save and deletion, silent WebM pause/resume and preview, track cleanup, photo reimport, offline reload with AI, and exported WebM decode at 1280 × 418 using the existing day-Auto fixture.
- node scripts/layout-check.mjs exercised 360 × 640, 390 × 844, 412 × 915, 430 × 932, 768 × 1024, 1440 × 900 and 844 × 390. Reviewed screenshots and fixed overflow in the decorative landscape. The last layout run passed bounds checks on the inspected controls and tested Studio navigation, side-by-side layout, Urdu direction, /about slider, denied access messaging, a simulated missing model and successful retry. Minor subsequent capture and diagnostic edits were covered by a fresh build and product smoke check.
- These checks do not measure current FPS, latency, independent image quality, memory stability or thermal performance. Prior reports are historical. No physical phone, extended profiling, retraining, quantization, public release or account changes were performed.

## File inventory

Created src/Welcome.tsx, src/product.css, src/About.tsx, src/about.css, public/lake.jpg from the local comparison, and scripts/layout-check.mjs.

Changed src/{App.tsx,Controls.tsx,Settings.tsx,Viewfinder.tsx,main.tsx,preferences.ts,useSource.ts,usePipeline.ts,types.ts}, src/processing/controller.ts, src/workers/vision.worker.ts, src/media/{capture.ts,library.ts,useMedia.tsx,media.css}, index.html, vite.config.ts, netlify.toml, package.json and package-lock.json. Updated scripts/{test,product-check,controls,browser,field,mobile,mobile-test,profile,provider-test,video-test}.mjs and the seven project handoff documents. Inventory is based on edits because this workspace lacks Git metadata. Longer legacy scripts were adapted but not rerun.

## Launch and follow-up

From the project directory in PowerShell with Node 22.18+ run

```powershell
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173 and /about on the same origin. See [README](README.md) for production preview and [feature status](FEATURE_STATUS.md) for remaining checks. Test S24 Ultra, Android Chrome, Samsung Internet and iPhone Safari for lens and orientation behavior, background cleanup, microphone permission, audio sync, storage, sharing, installation, offline updates and sustained performance. No local build blocker remains.

---

## Historical handoff before the professional transformation

Earlier capture limits and descriptions below apply only to the previous build.

# FogSight AI development report | Phases 4–9

## Delivered locally

Integrated the camera-first interface, nine modes, adaptive scene analysis, manual grading, local media capture, imported footage controls, IndexedDB gallery, bilingual preferences and production offline support. [Feature matrix](FEATURE_STATUS.md) details test coverage. Existing WebGPU/WASM selection, hybrid restoration, classical fallback and parked-use warnings remain. The FP32 file public/models/aodnet.onnx retained SHA-256 0790638D41DA50A2615667231DF89CF7CD977BEC0B51A361F788CA208E1E4DA0.

## Verified

- Node fast tests passed for modes, bypass, scene changes, low detail, shadows, highlights, neutral grey, reset and image adjustments.
- npm.cmd run build passed TypeScript and Vite. Workbox generated the service worker with 17 precache entries. Vite warned about browser externalization of fs and crypto from OpenCV. Node warned about experimental type stripping.
- The production smoke check used desktop Edge, a virtual camera and a fresh browser context. AI became active, Compare opened, Natural, Low light and Auto were selected, and camera audio tracks were absent. The final check decoded a 1280 × 720 JPEG (14,758 bytes), saved and deleted it locally, paused and resumed a recording, previewed a 128,931-byte WebM, discarded it and confirmed camera tracks ended. Imported photo AI preview passed. Offline reload and camera inference worked after online initialization. No uncaught page errors were observed in the check.
- Checked simulated 390 × 844 and 844 × 390 layouts. Moved the landscape comparison label away from the shutter rail. Corrected the capture layout indicator for bypass and zero intensity. Added stale-frame invalidation and explicit presenter disposal to handle source and processing transitions.

## Limits and follow-up

Capture requires canvas captureStream and a supported MediaRecorder format for video. Export runs in real time without audio and can drop frames. Recording stops at 120 seconds or after crossing 88 MiB of encoded chunks. A result exceeding 96 MiB is rejected. These thresholds do not bound total browser memory. Gallery data can be evicted. Installation prompts, sharing, torch, lens selection, focus, orientation lock, vibration and wake lock vary by browser. Optional OpenCV offline availability is unverified.

No blocking local compilation issue remains. No physical devices were tested. Check S24 Ultra rear lenses, Android Chrome, Samsung Internet, Safari on iPhone and lower-end devices for permission recovery, rotation, encoding, background interruption, storage, installation and thermal behavior. Test longer imports, comparison exports and real-world fog including moving lights before release. No new FPS, latency, memory or image-quality benchmark was run. Phase 2 and 3 reports are historical. Long tests, model experiments, datasets and deployment were deferred by request.

## Change inventory

- Created src/Controls.tsx, Settings.tsx, Viewfinder.tsx, preferences.ts, pwa.ts, usePipeline.ts and useSource.ts under src, plus src/processing/controller.ts and src/media/{capture.ts,library.ts,useMedia.tsx,media.css}.
- Added public/icons PNGs for 180, 192, 512, maskable 512 and splash widths 750, 828, 1170, 1179 and 1290. Added scripts/controls.mjs, scripts/product-check.mjs, DEVELOPMENT_PROGRESS.md, FEATURE_STATUS.md and this report.
- Updated index.html, vite.config.ts, public/icons/icon.svg, src/{App.tsx,main.tsx,index.css,types.ts,lib/webglPresenter.ts,processing/classical.ts,workers/vision.worker.ts}, scripts/{test,browser,field,mobile-test,profile,provider-test,video-test}.mjs, README.md, AGENTS.md, PROJECT_STATUS.md and CHANGELOG.md. Historical scripts were adapted to new controls. Extended suites were deferred.
- Workspace lacked Git metadata. Inventory uses the local source snapshot and edit history.

## Start locally

From the project root in PowerShell with Node 22.18+ run

```powershell
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173 or the printed Vite URL. See [README](README.md) for production preview, smoke checks and HTTPS mobile setup. Parked use only. Never use enhanced footage for driving decisions.
