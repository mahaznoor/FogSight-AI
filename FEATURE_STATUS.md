# FogSight AI feature status

| Feature | Implemented | Evidence and remaining checks |
|---|---|---|
| Live Vision | Start Camera requests rear-facing capture and resets manual filters, grid resolution override, forced provider and strength. Original toggle, hold, split divider and side-by-side controls. | Edge virtual stream started in Auto at base 68 with Guided HD selected after seeding Night at 1%. Toggle and paired layout tested. Physical gestures pending. |
| Scene analysis | Local contrast, dark-channel samples, shadow and highlight distributions, motion, noise, edge and colour cues influence strength and scene labels. | Fast numerical tests passed. Estimates can be wrong. No visibility distance, detection accuracy or measured quality gain claimed. |
| Runtime | Guided and bilateral HD, automatic provider calibration, watchdog, classical fallback and retry. Diagnostics in Settings. | Missing model and retry tested in Edge. WebGL context loss, blocked runtime, long stalls and hardware WebGPU remain to test. |
| AI Studio | Local picker and desktop drop, synchronized photo and video, undo up to 30 changes, reset, speed, timeline, approximate 1/30 s steps, preview and export. | JPEG reimport and WebM export decode passed. Audio sync, speed changes, frame accuracy, undo gestures and other file types require further checks. |
| Capture | JPEG, PNG, original, enhanced and comparison. Photo countdown. Bounded video with quality and duration choices, pause and resume. Optional microphone permission for one recording. | JPEG and silent WebM tested. Native audio, MP4, interrupted recording and long limits unverified. |
| Gallery | IndexedDB save, thumbnails, media type and comparison filters, preview, swipe, multiple selection, delete, download and system sharing. | Individual save and deletion passed. Old entries without comparison metadata cannot be classified retrospectively. Native sharing and storage pressure unverified. |
| Mobile and accessibility | Safe areas, zoom, focus, light, hardware controls when reported, wake lock, keyboard controls, English and Urdu RTL. | Seven simulated viewport sizes checked. Device camera behavior and screen reader review pending. |
| PWA | Local icons, fonts, app and model cache, versioned WASM, install prompt and deferred updates. | Offline reload and AI preview passed after online initialization. Browser eviction, first install and update lifecycle need device testing. |
| About | Bilingual /about case study, local licensed sample, draggable reveal, pipeline stages and historical benchmarks. | Route and slider interaction exercised. Historical results apply only to the cited builds. |

Parked use only. Enhancement can distort real features and cannot reliably recover fully hidden objects.
