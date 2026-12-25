import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const runtimeDir = resolve(import.meta.dirname, "node_modules/@huggingface/transformers/dist");

/**
 * Puts the ONNX runtime inside the page. Without this, transformers.js loads it
 * from a CDN, which would add another company to every visit.
 */
function embedRuntime(): Plugin {
  const id = "virtual:onnx-runtime";
  return {
    name: "embed-onnx-runtime",
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(source) {
      if (source !== `\0${id}`) return;
      const pack = (file: string) =>
        JSON.stringify(gzipSync(readFileSync(resolve(runtimeDir, file)), { level: 9 }).toString("base64"));
      return `export const loader = ${pack("ort-wasm-simd-threaded.jsep.mjs")};
export const wasm = ${pack("ort-wasm-simd-threaded.jsep.wasm")};`;
    },
  };
}

/**
 * The ONNX library also refers to its own copy of the runtime. The page always
 * passes in the embedded one, so drop those references or the file triples in size.
 */
function dropDuplicateRuntime(): Plugin {
  return {
    name: "drop-duplicate-onnx-runtime",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("onnxruntime-web")) return;
      return code.replaceAll(/new URL\("ort-wasm[^"]*",\s*import\.meta\.url\)/g, '({ href: "" })');
    },
  };
}

export default defineConfig({
  root: "speed-test",
  plugins: [embedRuntime(), viteSingleFile()],
  worker: { format: "iife", plugins: () => [dropDuplicateRuntime()] },
  build: {
    outDir: "../dist/speed-test",
    emptyOutDir: true,
    chunkSizeWarningLimit: 20_000,
  },
});
