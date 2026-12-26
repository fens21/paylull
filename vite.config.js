import { defineConfig } from "vite";

export default defineConfig({
  // base relatif supaya bisa dihosting di Vercel/Netlify/GH Pages sub-path mana pun.
  // (Jangan taruh di dalam `build` — `base` adalah opsi top-level.)
  base: "./",
  // Dev-mode pre-bundling copies @anomaorg/arm-bindings into node_modules/.vite/deps,
  // which moves its `new URL(..., import.meta.url)` .wasm lookup and breaks dev.
  // Docs resmi SDK: exclude. Untuk `vite build` tidak perlu konfigurasi tambahan
  // (Vite resolve `new URL(..., import.meta.url)` dan emit .wasm sebagai asset).
  optimizeDeps: { exclude: ["@anomaorg/arm-bindings"] },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 4000,
  },
});
