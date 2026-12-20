See [Phase 3 results](PHASE3_REPORT.md) for current behavior and measurements. Earlier project history follows.

> See [Phase 2 results](PHASE2_REPORT.md) for the updated pipeline. The measurements below describe the initial release.

# Local measurements on 2026-12-20

Headless Edge on Windows, GPU disabled, virtual camera 1280x720, Auto 68%, production preview. Each engine had four seconds to settle before an eight-second sample. FPS uses intervals between delivered worker results. Worker time excludes capture, transport and presentation. Inference measures ONNX run time inside the worker. The adaptive processing size settled at 176x99 in all samples.

| Input | Engine | Frames | FPS | Mean worker ms | Mean inference ms |
|---|---|---:|---:|---:|---:|
| Default virtual camera | WASM AOD-Net | 160 | 20.00 | 14.98 | 8.95 |
| Default virtual camera | Classical | 160 | 19.94 | 9.12 | n/a |
| 30 FPS virtual camera | WASM AOD-Net | 163 | 20.29 | 22.42 | 13.27 |
| 30 FPS virtual camera | Classical | 184 | 22.99 | 16.27 | n/a |

Neither averaged 24 FPS at 30 FPS input. Timing varies with CPU load and callback scheduling. These are short desktop runs. The low resolution can obscure detail. Profile capture, rendering and WebGPU on physical devices before increasing resolution.

Training used Dense-Haze scenes 01 through 45 and 800 Adam steps with paired crops and clear identity examples. Mean per-image RGB PSNR against clear references for scenes 46 through 55 at 240x136 rose from 9.87 dB for hazy input to 13.72 dB for clipped PyTorch output. This excludes browser blending and postprocessing. See MODEL_SETUP.md for attribution. ONNX checker passed. Maximum absolute PyTorch versus ONNX Runtime differences on random RGB inputs were 7.15e-7 at 240x135 and 7.75e-7 at 64x96.

Run scripts/browser.mjs as described in README for the 30 FPS case. Remove =fps=30 from the virtual camera flag for the default case. No physical camera or long-running leak measurements are included.
