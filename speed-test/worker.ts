import { env } from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";
import type { StartMessage, WorkerMessage } from "./messages.ts";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
/** fp32 is the version kokoro-js recommends for WebGPU. q8 is smaller and suits the processor. */
const DTYPE = { webgpu: "fp32", wasm: "q8" } as const;

const send = (message: WorkerMessage) => self.postMessage(message);

async function describeGpu(): Promise<string> {
  // Not in TypeScript's standard types yet for workers, so describe only what is used.
  const gpu = (navigator as { gpu?: { requestAdapter(): Promise<{ info?: { vendor?: string; architecture?: string } } | null> } }).gpu;
  if (!gpu) throw new Error("This browser does not offer WebGPU.");
  const adapter = await gpu.requestAdapter();
  if (!adapter) throw new Error("This browser has WebGPU, but no usable graphics chip was found.");
  return [adapter.info?.vendor, adapter.info?.architecture].filter(Boolean).join(" ") || "unknown";
}

async function run({ device, sentences, loader, wasm }: StartMessage) {
  const gpu = device === "webgpu" ? await describeGpu() : "";

  const onnx = env.backends.onnx.wasm!;
  onnx.wasmPaths = {
    mjs: URL.createObjectURL(new Blob([loader], { type: "text/javascript" })),
    wasm: URL.createObjectURL(new Blob([wasm], { type: "application/wasm" })),
  };

  const loadStart = performance.now();
  const files = new Map<string, number>();
  const tts = await KokoroTTS.from_pretrained(MODEL, {
    dtype: DTYPE[device],
    device,
    progress_callback: (p) => {
      if (p.status !== "progress") return;
      files.set(p.file, p.loaded);
      send({ type: "download", loaded: [...files.values()].reduce((a, b) => a + b, 0) });
    },
  });
  send({ type: "ready", loadMs: performance.now() - loadStart, threads: onnx.numThreads ?? 1, gpu });

  for (const [index, sentence] of sentences.entries()) {
    const start = performance.now();
    const audio = await tts.generate(sentence, { voice: "af_heart" });
    const ms = performance.now() - start;
    send({
      type: "sentence",
      index,
      ms,
      audioSeconds: audio.audio.length / audio.sampling_rate,
      wav: audio.toBlob(),
    });
  }
  send({ type: "done" });
}

self.onmessage = (event: MessageEvent<StartMessage>) => {
  run(event.data).catch((error: unknown) =>
    send({ type: "error", message: error instanceof Error ? error.message : String(error) }),
  );
};
