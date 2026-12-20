# FogSight engineering

Maintain the existing React, strict TypeScript and Vite app. Keep camera processing local and parked-use warnings visible. Never automatically upload or persist footage, draw missing objects or claim safe navigation. Preserve user changes and obtain authorization before publishing.

App coordinates useSource for tracks, usePipeline for one outstanding worker request and useMedia for explicit capture. Keep types.ts and vision.worker.ts synchronized. Use transferable buffers, release tensors and OpenCV handles, and clear temporal state on geometry changes. Keep original video accessible. Only report AI active after valid inference. Preserve classical fallback. Review model rights, normalization and output parity before replacing the tracked ONNX file.

Follow README checks on Windows. Keep datasets, environments and intermediate weights under ignored paths. Record measured performance separately from targets. Distinguish Edge emulation and physical testing.

Phase 2 uses one in-flight buffer plus one pending capture callback. Keep the capture canvas untouched until its corresponding worker reply is presented. Persist only explicitly saved captures in IndexedDB. Keep recording bounded and silent by default and release tracks, URLs and worker resources on exit. Keep resolution limits separate from enhancement modes. See PHASE2_REPORT.md before changing filtering or thresholds. Benchmark against a saved production build and label desktop versus mobile results. The previous snapshot predates the resolution selector.

Phase 3 keeps the full camera snapshot on the main thread. The worker sends either standard RGBA or a packed signed RGB correction with source luma in alpha. Preserve the one-frame capture contract and test matching source and output. Keep automatic provider calibration distinct from live AI status. Never feed a user's camera or files into the comparison exporter. It is only for licensed fixtures. See PHASE3_REPORT.md for the separate map, output and CSS sizes and MOBILE_TESTING.md for physical checks.

Keep English and Urdu controls aligned. Gate hardware and codec controls on browser support. Preserve the FP32 checksum in MODEL_SETUP.md. Run the fast tests and production smoke check in README. Keep fixture scripts separate from user-triggered local exports.

## Product conventions

Start Camera must reset manual scene, strength, tuning and provider override. Preserve language and camera preferences. Keep metrics in developer diagnostics and never mark AI active on calibration alone. Worker timeouts and retry must preserve source ownership and frame pairing. Use explicit opt-in per microphone recording. Never fall back to microphone input for imported audio. Keep recording chunk limits and IndexedDB metadata compatible with older items.

Use the same locally bundled fonts and localized English and Urdu controls on / and /about. Keep historical benchmark conditions with any reported measurements. Do not imply device validation from browser emulation. Run scripts/layout-check.mjs and scripts/product-check.mjs against a production build after relevant interface changes.
