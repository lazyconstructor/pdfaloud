import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import type { Plugin } from "vite";

const modules = resolve(import.meta.dirname, "../node_modules");

/** Makes files available to the page as gzipped text, so that it needs no other files or servers. */
function embed(name: string, files: () => Record<string, string>): Plugin {
  const id = `virtual:${name}`;
  return {
    name: `embed-${name}`,
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(source) {
      if (source !== `\0${id}`) return;
      const packed = Object.entries(files()).map(([file, path]) => [file, gzipSync(readFileSync(resolve(modules, path)), { level: 9 }).toString("base64")]);
      return `export default ${JSON.stringify(Object.fromEntries(packed))};`;
    },
  };
}

/**
 * The ONNX runtime, which runs the voice. Without this, transformers.js loads it from a CDN,
 * which would add another company to every visit.
 */
export const embedRuntime = () =>
  embed("onnx-runtime", () => ({
    loader: "@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs",
    wasm: "@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm",
  }));

/** Fonts for PDFs that do not bring their own, and decoders for some kinds of pictures. */
export const embedPdfFiles = () =>
  embed("pdf-files", () => {
    const fonts = ["Dingbats", "Fixed", "FixedBold", "FixedBoldItalic", "FixedItalic", "Serif", "SerifBold", "SerifBoldItalic", "SerifItalic", "Symbol"].map((name) => `Foxit${name}.pfb`);
    const sans = ["Regular", "Bold", "Italic", "BoldItalic"].map((name) => `LiberationSans-${name}.ttf`);
    const decoders = ["openjpeg.wasm", "jbig2.wasm", "qcms_bg.wasm"];
    return Object.fromEntries([...[...fonts, ...sans].map((file) => [file, `pdfjs-dist/standard_fonts/${file}`]), ...decoders.map((file) => [file, `pdfjs-dist/wasm/${file}`])]);
  });

/**
 * The ONNX library also refers to its own copy of the runtime. The page always passes in the
 * embedded one, so drop those references or the file triples in size.
 */
export function dropDuplicateRuntime(): Plugin {
  return {
    name: "drop-duplicate-onnx-runtime",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("onnxruntime-web")) return;
      return code.replaceAll(/new URL\("ort-wasm[^"]*",\s*import\.meta\.url\)/g, '({ href: "" })');
    },
  };
}
