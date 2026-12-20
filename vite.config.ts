import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

const headers = {
  "Permissions-Policy":"camera=(self), microphone=(self), geolocation=()",
  "Referrer-Policy":"strict-origin-when-cross-origin",
  "X-Content-Type-Options":"nosniff",
  "Cross-Origin-Opener-Policy":"same-origin",
  "Cross-Origin-Embedder-Policy":"require-corp",
};
export default defineConfig({
  server: {headers},
  preview: {headers},
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["lake.jpg", "icons/icon.svg", "icons/*.png", "models/aodnet.onnx"],
      manifest: {
        name: "FogSight AI",
        short_name: "FogSight",
        description: "Local camera-based fog visibility enhancement. Not a driving aid.",
        id: "/",
        start_url: "/",
        scope: "/",
        theme_color: "#050505",
        background_color: "#050505",
        display: "standalone",
        orientation: "any",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
        ],
      },
      workbox: {
        skipWaiting: false,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [/^\/models\//],
        globPatterns: ["**/*.{js,css,html,woff,woff2}"],
        globIgnores: ["**/*.wasm", "**/opencv-*.js"],
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/assets\/opencv-[\w-]+\.js$/.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "fogsight-opencv",
              expiration: { maxEntries: 2, maxAgeSeconds: 60 * 60 * 24 * 30, purgeOnQuotaError: true },
            },
          },
        ],
      },
    }),
  ],
  worker: { format: "es" },
  optimizeDeps: { exclude: ["onnxruntime-web", "@techstark/opencv-js"] },
});
