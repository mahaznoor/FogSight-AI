# FogSight Phase 3 test report

**The live view now uses the original image for fine detail.** Guided HD and Bilateral HD run WebGL2 correction at the captured size up to a 1280-pixel long edge. The input to AOD-Net can be much smaller. A 256x144 grid is about 4% of the pixels in a 1280x720 canvas. The browser then scales and crops that canvas for the screen. This is not native 720p neural inference.

The unchanged 9,180-byte model in public and dist has SHA-256 0790638D41DA50A2615667231DF89CF7CD977BEC0B51A361F788CA208E1E4DA0. No retraining, model replacement, account changes or deployment occurred.

## Final production check after the offline fix

The final build passed type checking, production bundling, scene and tone tests, virtual camera startup, permission denial, missing and malformed model fallback, video pairing, offline AI restart and the provider override. All four exported videos decoded at 1280x418. The final HTTPS asset and header tests passed. A fresh offline test verified Cache Storage before disconnecting. There was no repeat 15-minute run after this change.

Two additional fixed-size samples with the worker-owned cache active are recorded under gpuCached. These are the latest performance measurements. The private memory readings are higher than the earlier samples. The worker now loads an explicit 28.75 MB runtime buffer, and the browser has other variable allocations. The additional memory cannot be attributed exclusively to that buffer.

| Inference | Restoration and output | FPS | Mean inference ms | Mean pipeline ms | p95 ms | Private MiB |
|---|---|---:|---:|---:|---:|---:|
| 256x144 | 1280x720 | 22.07 | 16.30 | 44.37 | 55.50 | 498 |
| 320x180 | 1280x720 | 15.42 | 24.66 | 64.86 | 74.85 | 506 |

## Fixed size measurements before the offline fix

Windows headless Edge, Intel Gen-9 WebGPU adapter available, virtual 1280x720 camera set to 30 FPS, Auto enhancement at 68%, 390x844 CSS viewport. Both runs used WASM inference and WebGL2 presentation. The saved Phase 2 build used Force WASM for a like-provider comparison. Phase 3 selected WASM automatically. Each measurement covers about six seconds after settling, with Adjust open. Separate runs are sensitive to machine load and power state. The numbers are individual measurements, not a controlled hardware speedup claim.

| AI grid | Phase 2 output | Phase 2 FPS | Phase 3 restoration and output | Phase 3 FPS | Inference ms | Full pipeline ms | p95 ms | Browser private MiB |
|---|---|---:|---|---:|---:|---:|---:|---:|
| 256x144 | n/a | n/a | 1280x720 | 21.1 | 16.47 | 46.63 | 55.51 | 440 |
| 320x180 | 320x180 | 28.13 | 1280x720 | 14.6 | 27.19 | 68.36 | 76.88 | 431 |
| 480x270 | 480x270 | 16.17 | 1280x720 | 7.74 | 55.93 | 128.73 | 140.83 | 435 |
| 640x360 | 640x360 | 10.63 | 1280x720 | 4.6 | 97.45 | 217.36 | 238.68 | 491 |
| 1280x720 | 1280x720 | 3.02 | 1280x720 | 1.48 | 388.51 | 660.1 | 798.97 | 628 |

When the model and source sizes match, the app uses the direct path. At 256 the final run spent 14.18 ms capturing the source and grid, 31.84 ms in the worker including 16.47 ms of inference, and 0.24 ms copying the paired view and submitting WebGL commands. At 640 the worker took 195.30 ms including 97.45 ms inference. The measurements end at draw submission. They exclude display scanout, GPU completion and sensor exposure. Memory is a sample of private process bytes across the test browser, excluding shared and GPU allocations. A preliminary 320-grid bilateral run reached 23.50 FPS. Different runs varied too much to rank the two shaders on speed alone.

## 15-minute endurance run

The long run used the same capture, calibration, shader and scheduling code before the final colour-weight adjustment and separation of the low-detail warning from enhancement strength. The fixed table above uses the final build. [Raw data](benchmarks/phase3.json) contains gpuPhase2 (previous build), gpuFinal3 (final fixed run), gpuBilateral (exploratory), gpuSoak3 (continuous) and gpuFinal (earlier fixed trial).

- 21,646 replies in 910 elapsed seconds including initial settling, approximately 23.8 FPS overall. The simple mean of the 29 measured window rates was 24.03 FPS. Only 15 windows reached 24 FPS. The minimum window was 6.75 FPS at about 656 seconds. The maximum was 29.76 FPS. There was an unexplained stall. Temperature and power draw were not measured.
- All sampled output canvases were 1280x720. After starting at 640, the grid settled at 256x144 following a 320x180 transition. WASM stayed active. Three replies reused a correction. The run did not crash or switch to classical.
- Frame-weighted mean capture 12.99 ms, inference 13.54 ms, worker total 25.24 ms and pipeline 38.76 ms. Private memory first measured 434 MiB, ranged from 421 to 453 MiB, and ended at 428 MiB. No steady upward trend was evident. This cannot exclude smaller leaks.
- Phase 2's earlier 902-second test averaged 29.20 FPS per window at 320x180 processing and output, 29.61 ms mean pipeline time and 390 to 415 MiB sampled memory. More output detail costs latency and memory. Sustained 24 to 30 FPS remains unverified on phones.

## Restoration and inference

The worker computes signed RGB corrections and stores the source luminance in the fourth channel. Guided HD interpolates the map and suppresses corrections where guide and high-resolution luminance disagree. Bilateral HD weights four neighbours using position and luminance. Both add corrections to original source pixels. A neutral correction test preserved one-pixel stripes to within one byte per channel. This is a detail-transfer test, not a guarantee that all markings remain visible.

The source snapshot stays on the main thread. Only grid data crosses the worker boundary. One pending callback captures the latest frame after the current result is displayed. The correction cache allows one reuse when every sampled grid pixel passes a motion check and the map is recent. The time limit is 75 ms or 170 ms in battery saver. Changes in geometry, processing method and mode clear history. Very small movements below the grid scale can still be missed.

The provider test uses the actual model with a uniform 320x180 tensor, one warm-up and three timed runs per available provider. It checks dimensions and finite output, scores 75% median plus 25% slowest, and releases the other session. One test scored WASM 16.2 ms and WebGPU 76.8 ms. Provider timings are device-specific. These few trials do not prove long-term stability. AI ACTIVE requires a successful real input inference. WebGPU and single-thread WASM remain available when supported. There is no inference queue or upload path.

## Quantization decision

An isolated static per-channel INT8 QDQ conversion used Dense-Haze training images 01 through 10 for calibration. Native ONNX Runtime CPU, three threads, 320x180, ten warm-up images then two passes over scenes 46 through 55. The numbers below are model-only CPU results. They cannot predict the speed of a particular WebGPU or WASM implementation.

| Model | Bytes | Graph optimization | Median ms | RGB PSNR dB |
|---|---:|---|---:|---:|
| Original | 9180 | Off | 12.95 | 13.648 |
| Original | 9180 | All | 13.86 | 13.648 |
| INT8 | 13041 | Off | 14.45 | 13.627 |
| INT8 | 13041 | All | 24.43 | 13.611 |

The candidate was larger and slower with a small quality loss. It stays under artifacts. The browser keeps its existing graph optimizations. More native CPU runs would be needed to distinguish the small FP32 timing difference from noise.

## Independent image quality

The independent test used ten [NH-HAZE](https://data.vision.ee.ethz.ch/cvl/ntire20/nh-haze/) outdoor pairs, IDs 01, 06, 11, 16, 21, 26, 31, 36, 41 and 46. No such scenes were used in training or to tune the final filter. All comparisons used 640x360 references, identical resizing, Auto at 68% and mean RGB PSNR in dB. Colour error measures absolute errors in R-G and B-G. Edge error measures horizontal green-channel difference error. Lower is better for both error measures. These simple metrics cannot verify object recognition, road safety or true atmospheric visibility.

| Method | PSNR | Colour error | Edge error |
|---|---:|---:|---:|
| Hazy source | 11.645 | 16.302 | 9.758 |
| Phase 2 320 grid scaled to 640 | 13.507 | 12.647 | 11.522 |
| Phase 2 direct 640 | 13.667 | 12.682 | 9.437 |
| Phase 3 direct 640 | 13.666 | 12.777 | 9.433 |
| Phase 3 guided 320 | 13.686 | 12.918 | 9.664 |
| Phase 3 bilateral 320 | 13.671 | 12.919 | 9.645 |
| Phase 3 guided 256 | 13.696 | 12.921 | 9.682 |

The hybrid path preserved more edges than ordinary scaling at the same inference size. Colour error was slightly worse, and direct 640 still had lower edge error. On the earlier Dense-Haze validation split, scaled Phase 2 scored 13.008 dB, edge error 7.544. Phase 3 guided 320 scored 12.993 dB, edge error 7.448. An initial warning rule suppressed enhancement too aggressively on those scenes. Warning and strength are now separate. The Dense-Haze split informed tuning.

Dataset credits per the authors' permission to use images with citation. C. O. Ancuti, C. Ancuti and R. Timofte, NH-HAZE, An Image Dehazing Benchmark with Non-Homogeneous Hazy and Haze-Free Images, CVPR NTIRE Workshop 2020. C. O. Ancuti, C. Ancuti, F. A. Vasluianu, R. Timofte et al., NTIRE 2020 Challenge on NonHomogeneous Dehazing, CVPR NTIRE Workshop 2020. See MODEL_SETUP.md for Dense-Haze credits.

## Outdoor playback

See [the synchronized comparisons and complete credits](comparisons/README.md). The export tool ran only on licensed test footage. It captured each source and corresponding WebGL result in the same draw callback. It used 320x180 inference, 1280x720 restoration, and 640x360 panels. The WebM encoder was limited to 20 FPS. These captures include measurement and recording overhead, so do not compare their speed to the live benchmark. Video quality measurements sampled every twelfth displayed pair. With no matching clear video, brightness changes cannot establish accuracy or recovered visibility.

| Clip | Observation before and after |
|---|---|
| [Daytime lake mist](comparisons/day-Auto.webm) | Mean luminance fell from 145.0 to 128.2 on a 0 to 255 scale. Average absolute horizontal luminance difference rose from 3.75 to 3.86. The image darkened. |
| [Night parking area and approaching lights](comparisons/road-Night.webm) | Mean luminance rose from 76.6 to 86.2. Samples below 8 fell from 8.65% to 5.88%. |
| [Moving through fog under streetlights](comparisons/road-Glare.webm) | Samples at or above 245 fell from 2.013% to 0.002%. |
| [Glare at a junction](comparisons/road-Glare-60.webm) | Samples at or above 245 fell from 1.058% to 0.199%. |

The initial night filter created visible dark halos and yellow bands around lights. The revised hybrid path uses a limited luminance residual, lifts dark midtones and compresses bright lights. This reduces apparent glare without reconstructing saturated lamps. The short clips include a moving camera, approaching vehicle lights, streetlights, daytime mist and denser-looking local fog. Fog density and headlight intensity were not instrumented. Dense-Haze and NH-HAZE provide the paired still-image tests. Longer footage of measured light and dense road fog, plus independently labeled markings, is still needed.

## Mobile and HTTPS verification

Desktop Edge touch emulation at 412x915, 915x412, 390x844, 844x390, 360x740, 740x360 and 320x640 checked live status, controls, warning and performance bounds. The battery saver test reached a 640-wide output. These dimensions are simulations only. The app prefers the environment camera. It lists camera devices after permission and requests the selected device ID. The browser may expose one logical rear camera. No claim is made that selecting a label forces a particular optical lens.

The Netlify configuration parses with the build command npm run build and publish directory dist. A local loopback TLS check with certificate verification received 200 for the page, manifest, service worker, model and hashed WASM. It checked application/wasm, COOP same-origin, COEP require-corp, camera=(self), microphone=(), geolocation=(), nosniff and strict-origin-when-cross-origin. The service worker precaches the model and shell. The large WASM is loaded on demand. An intermittent offline failure prompted a worker-owned cache keyed by the versioned WASM URL. This change affects startup and memory. The timing and memory tables predate this cache fix. Storage denial or eviction can still require an online start. Vite emitted warnings for OpenCV's browser-externalized fs and crypto imports.

No public deployment, physical S24 Ultra, Android Chrome, Samsung Internet or Safari session occurred. Battery life, optical lens selection, real-world device heat, sensor-to-display delay and physical orientation remain unverified. See [mobile instructions](MOBILE_TESTING.md).

## Reproduction

Use Node 22.14, Edge, the Playwright setup from README.md and the Python environment in MODEL_SETUP.md. The original comparison snapshot is local under artifacts/phase2-build. It is not part of dist. Dense-Haze is under artifacts/dense.zip. Download the cited NH-HAZE archive as artifacts/nh.zip. Keep test archives outside the public directory.

~~~powershell
npm.cmd run typecheck
node --experimental-strip-types scripts/test.mjs
npm.cmd run build
node scripts/browser.mjs
node scripts/video-test.mjs
node scripts/provider-test.mjs
node scripts/mobile-test.mjs
node scripts/profile.mjs gpuCached
node scripts/profile.mjs gpuFinal3
node scripts/profile.mjs gpuSoak3
.\.venv\Scripts\python scripts/quantize-eval.py
.\.venv\Scripts\python scripts/quality.py
node scripts/quality.mjs dist
.\.venv\Scripts\python scripts/quality.py --nh
$env:PAIR_FILE="artifacts/nh-pairs.bin"
node scripts/quality.mjs dist
Remove-Item Env:PAIR_FILE
~~~

Profile logs append to artifacts. The optional scripts/field.mjs expects the cited files in artifacts/day.webm and artifacts/road.webm and rewrites the corresponding comparisons. The road test used the first 16,000,001 bytes of the original. Do not substitute private recordings into this exporter. The application has no recording function. Parked use only. Never rely on this view to drive.
