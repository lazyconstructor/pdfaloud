import { env } from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";
import type { FromVoice, ToVoice } from "./messages.ts";
import { toSpoken } from "./spoken.ts";
import { isSpeech, toWav, trimSilence } from "./wav.ts";
import { refuseTooLong, speakWhole } from "./whole.ts";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
/** fp32 is the version kokoro-js recommends for WebGPU. q8 is smaller and suits the processor. */
const DTYPE = { webgpu: "fp32", wasm: "q8" } as const;

const send = (message: FromVoice) => self.postMessage(message);
const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));

let voice: KokoroTTS | undefined;

async function load({ engine, loader, wasm }: Extract<ToVoice, { type: "load" }>) {
  env.backends.onnx.wasm!.wasmPaths = {
    mjs: URL.createObjectURL(new Blob([loader], { type: "text/javascript" })),
    wasm: URL.createObjectURL(new Blob([wasm], { type: "application/wasm" })),
  };
  const files = new Map<string, number>();
  voice = await KokoroTTS.from_pretrained(MODEL, {
    dtype: DTYPE[engine],
    device: engine,
    progress_callback: (progress) => {
      if (progress.status !== "progress") return;
      files.set(progress.file, progress.loaded);
      send({ type: "progress", loaded: [...files.values()].reduce((a, b) => a + b, 0) });
    },
  });
  refuseTooLong(voice);
  // The first use pays for one-time setup, and shows whether this device can do it at all.
  const { audio } = await voice.generate("Ready.", { voice: "af_heart" });
  if (!isSpeech(audio)) throw new Error("The voice made no usable sound.");
  send({ type: "ready" });
}

async function speak({ id, text, pause }: Extract<ToVoice, { type: "speak" }>) {
  const start = performance.now();
  const { audio, rate } = await speakWhole(toSpoken(text), async (part) => {
    const { audio, sampling_rate: rate } = await voice!.generate(part, { voice: "af_heart" });
    if (audio.some((sample) => !Number.isFinite(sample))) throw new Error("The voice made no usable sound.");
    return { audio, rate };
  });
  const samples = trimSilence(audio, rate, pause);
  const took = (performance.now() - start) / 1000;
  send({ type: "clip", id, clip: { wav: toWav(samples, rate), seconds: samples.length / rate, took } });
}

self.onmessage = ({ data }: MessageEvent<ToVoice>) => {
  if (data.type === "load") load(data).catch((error: unknown) => send({ type: "failed", message: describe(error) }));
  else speak(data).catch((error: unknown) => send({ type: "failed", id: data.id, message: describe(error) }));
};
