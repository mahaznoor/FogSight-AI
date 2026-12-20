# Phase 2 performance and visual quality

## What changed

The original controller started at 360 on the long edge. Every second it reduced size if average worker time exceeded 26 ms or if throughput was below 22 FPS with more than 14 ms of work. It could reach 176 and required at least 24 FPS plus less than 10 ms of work to recover. A 20 FPS camera could get stuck. Waiting for a new video callback after every busy interval also wasted part of each frame period.

Auto now starts at 640 and considers 480 and 320. It waits two one-second windows before changing tiers. Mean pipeline time above 40 ms triggers a reduction. Recovery below 14 ms at 320 or 18 ms at 480 leaves room for the additional pixels. Fixed settings never silently reduce the selected processing size except to fit a smaller source. They intentionally allow lower FPS. When busy, the next callback requests a fresh capture as soon as the result is presented. No queued images accumulate.

WebGL2 updates the existing texture at constant size. The WebGPU and WASM paths keep a session across size changes and skip expensive full-image smoothing in day modes. The deployment headers allow the worker to request up to three WASM threads when cross-origin isolated. The browser retains the single-thread path without isolation. The AI path still runs the original model on every processed pixel. No model training or substitution occurred.

## Fixed processing sizes

Windows desktop, headless Edge with GPU disabled, 1280x720 virtual camera configured for 30 FPS, Auto enhancement at 68%, 390x844 viewport. WebGL2 submission was observed via drawArrays. GPU-disabled results cannot measure physical GPU speed. The previous production bundle came from the project dist directory before edits. The benchmark overrides its hardcoded resolution array only in the test browser. New runs use the selector. Each row samples roughly six seconds after settling. These are individual runs subject to CPU contention, thermal variation and browser scheduling.

| Engine | Pixels | FPS before | FPS now | Mean ms before | Mean ms now | p95 ms now | Private MiB before | Private MiB now |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| aodnet | 320x180 | 10.22 | 27.32 | 76.41 | 34.33 | 53.15 | 396 | 422 |
| aodnet | 480x270 | 4.41 | 16.27 | 209.9 | 61.32 | 88.54 | 448 | 413 |
| aodnet | 640x360 | 2.11 | 10.12 | 464.02 | 98.65 | 118.27 | 398 | 412 |
| aodnet | 1280x720 | 0.94 | 2.69 | 1023.02 | 370.02 | 514.25 | 559 | 537 |
| classical | 320x180 | 13.41 | 29.78 | 55.04 | 17.03 | 29.07 | 285 | 303 |
| classical | 480x270 | 7.45 | 28.74 | 112.96 | 33.05 | 38.53 | 281 | 293 |
| classical | 640x360 | 4.69 | 15.91 | 193.54 | 62.85 | 83.92 | 281 | 278 |
| classical | 1280x720 | 1.35 | 5.81 | 727.59 | 172.18 | 190.03 | 357 | 309 |

## Profile breakdown in milliseconds

The capture measurement includes draw and pixel readback. Worker time includes inference and filtering. Presentation includes the paired copy and render submission, ending when drawArrays returns. It excludes asynchronous GPU completion. Total is measured independently from capture start through submission including message transport. FPS counts completed worker replies. Memory is a snapshot of private bytes summed across the test browser process tree. It includes the browser and the harness and excludes shared allocations. Memory values vary with garbage collection.

| Engine | Width | Samples | Capture | Worker | Inference within worker | Presentation |
|---|---:|---:|---:|---:|---:|---:|
| aodnet | 320 | 164 | 7.1 | 26.68 | 21.3 | 0.16 |
| aodnet | 480 | 97 | 10 | 50.64 | 39.79 | 0.19 |
| aodnet | 640 | 61 | 8.48 | 89.49 | 73.58 | 0.31 |
| aodnet | 1280 | 16 | 9.89 | 358.8 | 291.29 | 0.79 |
| classical | 320 | 179 | 5.08 | 11.56 | 0 | 0.11 |
| classical | 480 | 173 | 6.75 | 25.81 | 0 | 0.14 |
| classical | 640 | 96 | 7.76 | 54.4 | 0 | 0.22 |
| classical | 1280 | 34 | 7.24 | 163.77 | 0 | 0.57 |

At 640x360 the average inference alone exceeded the 41.7 ms budget for 24 FPS. The major remaining constraints are convolution cost, image filtering and pixel readback. Lowering presentation time alone cannot close that gap. At 1280x720 the small sample counts make the tail latency estimates particularly uncertain.

## Continuous AI test

Elapsed time from first active AI to final sample was 902 seconds. After a two-second settling interval the harness recorded 26,276 replies in 29 consecutive windows. Mean window FPS was 29.20 with a range of 24.22 to 29.99. Frame-weighted mean pipeline latency was 29.61 ms, including 17.84 ms of inference. Auto started at 640, crossed 480 and settled at 320x180. Browser private bytes started at 394 MiB in the first sample and ended at 408 MiB, ranging from 390 to 415 MiB. The first five readings averaged 401.2 MiB and the last five averaged 405.6 MiB. No crash, backend switch or sustained rise in these sampled values was observed. This does not rule out smaller leaks, transient peaks or mobile thermal issues.

The [raw timing samples](benchmarks/phase2.json) include the fixed runs and all stability windows. Sampling private memory invokes PowerShell between windows while capture continues. No image data is logged.

## Visual quality

[Dense-Haze](https://data.vision.ee.ethz.ch/cvl/ntire19/dense-haze/) by C. O. Ancuti, C. Ancuti, M. Sbert and R. Timofte, ICIP 2019. Scenes 46 to 55 were excluded from training. Both sides of each pair were resized to 640x360. The worker processed the hazy scenes sequentially with Auto at 68% using the same session per engine. These ten images informed filter tuning, so these are validation results. Previous scores in PERFORMANCE_REPORT.md were for raw model output at a different size and cannot be compared directly.

| Image | RGB PSNR dB, higher better | Colour error, lower better | Edge error, lower better |
|---|---:|---:|---:|
| Hazy input | 9.740 | 13.330 | 7.458 |
| Previous classical | 11.497 | 15.227 | 7.404 |
| Revised classical | 11.627 | 14.004 | 7.390 |
| Previous AI | 12.829 | 10.107 | 7.494 |
| Revised AI | 13.011 | 10.206 | 7.442 |

PSNR is the mean of per-scene RGB measurements. Colour error averages absolute differences from the reference in R-G and B-G. Edge error measures the mean absolute error of horizontal green-channel differences. Both are simple 8-bit proxies. They do not measure lane recognition or visibility of hidden objects. AI colour error rose slightly versus the earlier AI filter. Classical colour error improved but still exceeds the hazy input. No claim of perfect colour preservation is warranted.

Daytime AI preserves original edges by applying a bounded model residual without the former blur and temporal pixel mix. Auto smooths estimated strength and resets after abrupt changes. Classical processing estimates the transmission field on a half-width, half-height grid, interpolates it, and restores the original samples. No synthetic lane markings are drawn. Assess motion, hue and halos on licensed outdoor recordings before broader use.

## WebGPU comparison

A separate run with GPU acceleration enabled in headless Edge exposed a non-fallback Intel Gen-9 adapter. The test used the same 30 FPS virtual input and fixed sizes. The alternative NHWC layout was requested using a browser-only change to the ONNX provider options. The table reports whole pipeline latency for default WebGPU. Both GPU runs used the same trained weights.

| Resolution | Default WebGPU FPS | Inference ms | Pipeline ms | Private MiB | Alternative NHWC FPS |
|---|---:|---:|---:|---:|---:|
| 320x180 | 11.93 | 67.3 | 83.26 | 577 | 13.04 |
| 480x270 | 5.83 | 147.9 | 170.86 | 543 | 6.76 |
| 640x360 | 3.92 | 228.43 | 255.15 | 546 | 2.77 |
| 1280x720 | 1.07 | 875.69 | 949.95 | 891 | 1.06 |

NHWC did not consistently improve frame rate. Type checking overlapped part of the second run, so small differences are inconclusive. The app retains default WebGPU layout and automatic WASM fallback on session initialization failure. On this computer use Adjust and Force WASM for higher throughput. This override avoids WebGPU initialization and leaves AI enabled. Changing resolution reuses the session. Changing provider restarts the worker. Run node scripts/provider-test.mjs to check adapter availability and the override. The two GPU profiles can be run with node scripts/profile.mjs gpuDefault and node scripts/profile.mjs gpuNHWC.

## Validation boundaries

The local WebM playback test creates an in-memory clip from ten real hazy stills, pauses and checks the original canvas pixels against the worker capture, then resumes, rewinds and stops. This tests video handling and pairing. It cannot establish quality on recorded outdoor motion. No user footage was available. HTTPS was tested on 127.0.0.1 with a temporary loopback certificate. The app shell, manifest, service worker, model and WASM returned 200. Both isolation headers were present and WASM was served as application/wasm. No phone trust settings were changed.

The timing runs preceded the addition of the manual provider override and a model-load notification to refresh paused video. The measured filters, weights, automatic scaling policy and inference options are unchanged. WebGPU performance remains device-specific. The 15-minute run used WASM.

## Reproduction

Run the installation and browser preparation commands from README.md. The quality test expects the original Dense-Haze archive from MODEL_SETUP.md. Only the before comparison needs the archived build in artifacts/before. Ensure each benchmark log name is fresh because measurements append to artifacts/*.jsonl.

~~~powershell
npm.cmd run typecheck
node --experimental-strip-types scripts/test.mjs
npm.cmd run build
node scripts/browser.mjs
.\.venv\Scripts\python scripts/quality.py
node scripts/quality.mjs dist
node scripts/video-test.mjs
node scripts/profile.mjs fixed
node scripts/profile.mjs soak
~~~

No public deployment or physical phone test was performed. Verify WebGPU, sensor latency, memory, battery and heat on the intended device. Parked use only. Do not use this view for driving.
