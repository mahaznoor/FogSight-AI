# Parked mobile test

## Before starting

Use the phone while parked, never while driving. Keep the phone display out of the driver's view. The application can change real colours and brightness, and cannot reveal objects hidden by fog. Its low-detail warning is a heuristic.

For local testing put the computer and phone on the same trusted Wi-Fi network. Use an HTTPS certificate that the phone trusts, with the computer's LAN IP in its subject alternative names. Keep the key outside the app and the published dist folder. The localhost test certificate does not cover a LAN address.

In Windows PowerShell run the following, substituting your IP and certificate paths.

~~~powershell
Set-Location .\FogSight-AI
npm.cmd ci
npm.cmd run build
ipconfig
node scripts/mobile.mjs 192.168.1.20 C:\certs\fog.crt C:\certs\fog.key
~~~

Open **https://192.168.1.20:4443** with the matching address on the phone. Resolve any certificate or network errors before using the camera. Stop the server with Ctrl+C. No port forwarding is needed.

For an authorized Netlify deployment the build command is npm run build and the published folder is dist. Keep the project at the domain root. Use the existing netlify.toml. Do not upload the workspace, artifacts folder, private keys or test videos. Confirm HTTPS and the headers in PHASE3_REPORT.md on the actual site before mobile testing.

## Five-minute walkthrough

1. Try Android Chrome and Samsung Internet separately on the Galaxy S24 Ultra, or Safari on iPhone. Record device, OS and browser versions.
2. Tap Enable camera, grant camera access, and allow provider calibration to finish. AI ACTIVE requires live inference. Confirm the camera preview is rear-facing. Use Adjust to select a different camera if multiple devices are exposed. Check the actual framing. Lens labels and optical magnifications are device dependent. Digital zoom only crops the preview.
3. Start in Auto with Guided HD. Drag the divider and check that both sides move together. Rotate the phone. Verify that badges and Stop remain reachable. Try Bilateral HD and Standard. Standard uses the processing size as the output. In HD the first dimensions are the correction grid and OUT is the output canvas. Neither indicates screen resolution.
4. Compare Force WASM with automatic selection. Record the chosen engine, processing dimensions, OUT, FPS and pipeline ms after at least 30 seconds. Measure battery change, heating and throttling over 15 minutes. Battery saver caps capture at about 12.5 requests/s and reduces the automatic output cap to 640 pixels on the long side. Fixed higher processing limits can raise that cap.
5. Stop and confirm that the camera indicator turns off. Import a local browser-supported video, pause and move the divider. Backgrounding the tab ends capture or playback. Return and explicitly restart. On a previously loaded site, reload offline after successful inference and repeat. Do not assume the browser will retain cached assets indefinitely.

No physical phone or hosted deployment is certified by desktop tests.
