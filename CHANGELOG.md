# Professional camera update

Live Vision now starts with automatic enhancement and guided restoration. Studio supports local drop, adjustment history and synchronized views. The gallery has media filters and swipe preview. Added explicit audio options, bounded recording presets, bilingual case study at /about, startup recovery and desktop browser checks. [Current report](FINAL_DEVELOPMENT_REPORT.md) and [feature matrix](FEATURE_STATUS.md) supersede the earlier handoff below. Device and release validation remain pending.

# Product update | Phases 4-9

Camera redesign, scene adaptation, explicit local capture, gallery, bilingual controls and offline loading integrated. See [current verification and limitations](FINAL_DEVELOPMENT_REPORT.md). Physical validation and release remain pending. Earlier descriptions and performance numbers below refer to prior builds.

# Phase 3

- Added two source-guided HD restoration shaders with a Standard bypass and optional 256-pixel grid.
- Calibrated ONNX providers, gated correction reuse on motion and retained the original trained model.
- Added device selection when exposed by the browser, low-light controls, mobile test instructions and local preview headers.
- Added paired video exports from licensed recordings, a quantization experiment, and independent reference checks.

# Phase 2

- Preserved the trained weights. Changed the adaptive size range and added fixed processing limits.
- Added local clip playback and paired frame comparison. Retained the original direct view.
- Added isolated WASM threading, persistent WebGL textures and single pending capture scheduling.
- Changed Auto AI to a bounded colour correction with smoothed strength. Classical transmission is estimated at half scale and applied to original pixels.
- Added timing, memory, image quality, video import and HTTPS preview tools. See PHASE2_REPORT.md.

# Changes on 2026-12-20

- Trained and exported local AOD-Net. Added numerical parity validation and removed automatic pickle download.
- Added runtime engine reporting, conditional camera controls, zoom, reset, restart and battery saver.
- Corrected histogram overflow, gamma direction and glare calculations. Limited sharpening and added Auto scene adaptation.
- Reused worker buffers, disposed tensors and CLAHE handles, bounded portrait workloads and released capture on hide.
- Added service worker model caching, Netlify build settings and browser and algorithm checks.
