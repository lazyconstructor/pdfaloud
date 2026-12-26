import { resolve } from "node:path";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { dropDuplicateRuntime, embedPdfFiles, embedRuntime } from "./build-tools/plugins.ts";

/** Builds the app, or with "--mode speed-test" the voice speed test. Each becomes one HTML file. */
export default defineConfig(({ mode }) => {
  const isSpeedTest = mode === "speed-test";
  // "--mode fake-voice" swaps the voice for short beeps, so that browser tests are fast.
  const isFake = mode === "fake-voice";
  return {
    root: isSpeedTest ? "speed-test" : "app",
    plugins: [embedRuntime(), embedPdfFiles(), viteSingleFile()],
    resolve: { alias: isFake ? [{ find: /.*\/voice-worker\.ts(\?.*)?$/, replacement: `${resolve(import.meta.dirname, "tests/browser/fake-voice-worker.ts")}$1` }] : [] },
    // Double-clicked files cannot start module workers.
    worker: { format: "iife", plugins: () => [dropDuplicateRuntime()] },
    build: {
      outDir: `../dist/${isSpeedTest ? "speed-test" : isFake ? "fake-voice" : "app"}`,
      emptyOutDir: true,
      chunkSizeWarningLimit: 20_000,
    },
  };
});
