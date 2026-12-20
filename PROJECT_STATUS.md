# Professional camera update

Live Vision now starts with automatic enhancement and guided restoration. Studio supports local drop, adjustment history and synchronized views. The gallery has media filters and swipe preview. Added explicit audio options, bounded recording presets, bilingual case study at /about, startup recovery and desktop browser checks. [Current report](FINAL_DEVELOPMENT_REPORT.md) and [feature matrix](FEATURE_STATUS.md) supersede the earlier handoff below. Device and release validation remain pending.

# Product update | Phases 4-9

Camera redesign, scene adaptation, explicit local capture, gallery, bilingual controls and offline loading integrated. See [current verification and limitations](FINAL_DEVELOPMENT_REPORT.md). Physical validation and release remain pending. Earlier descriptions and performance numbers below refer to prior builds.

See [Phase 3 results](PHASE3_REPORT.md) for current behavior and measurements. Earlier project history follows.

# Phase 2 status

See [Phase 2 report](PHASE2_REPORT.md) for current measurements. The initial release notes below describe the starting point. The optional local video importer, synchronized comparison, resolution controls and HTTPS preview are implemented. Preserve the trained model. Continue testing on real mobile hardware with parked video, including WebGPU, thermal limits, backgrounding, focus and exposure controls.

# Project status

The inherited app had a camera, seven modes, worker, WebGL presenter and PWA configuration. It lacked model weights and automated tests. This workspace had no Git metadata, so prior changes and historical performance could not be independently reconstructed.

The local experimental model is enabled by default. Adjust can disable inference. Missing or invalid models leave classical processing available. Camera errors allow retry. Stop or background to release capture. No deployment or external account changes were made.

## Outstanding validation

- Verify real Android and iOS hardware, camera switching, orientation, manual exposure and focus, fullscreen, installed PWA and public HTTPS headers.
- Profile WebGPU, long-session memory, thermal throttling and battery use. Verify OpenCV CLAHE separately from CPU fallback. Vite warns about OpenCV's Node fs and crypto imports.
- Compare parked outdoor footage and licensed recorded video. Measure temporal artifacts and assess more scenes before broad use. Dense-Haze is the only benchmark used here. Evaluate RESIDE, O-HAZE, I-HAZE, NH-HAZE and Foggy Cityscapes after separate rights review.
- Low detail is a luminance heuristic. Glare, reflections and very dense fog may defeat enhancement. Never rely on this view for driving.
