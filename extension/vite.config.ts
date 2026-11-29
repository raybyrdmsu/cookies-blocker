import { resolve } from "node:path";
import { defineConfig } from "vite";

/** Reference config; production builds use scripts/build.mjs */
export default defineConfig({
  publicDir: false,
  build: {
    outDir: resolve(__dirname, "dist"),
    emptyOutDir: true,
    sourcemap: true,
    target: "chrome120",
    minify: false,
    rollupOptions: {
      input: {
        background: resolve(__dirname, "src/background/service-worker.ts"),
      },
      output: {
        format: "es",
        entryFileNames: "background.js",
        inlineDynamicImports: true,
      },
    },
  },
});
