import type { FromVoice, ToVoice } from "../../src/speech/messages.ts";
import { toWav } from "../../src/speech/wav.ts";

/**
 * Stands in for the voice in browser tests: a short tone for each sentence, without a download.
 * The name of the page's address, such as #slow, chooses how it behaves.
 */
const RATE = 24000;
const send = (message: FromVoice) => self.postMessage(message);
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

self.onmessage = async ({ data }: MessageEvent<ToVoice>) => {
  if (data.type === "load") {
    for (let part = 1; part <= 5; part++) {
      send({ type: "progress", loaded: (part / 5) * 93e6 });
      await wait(60);
    }
    send({ type: "ready" });
    return;
  }
  const seconds = Math.max(0.6, data.text.length / 60);
  const samples = Float32Array.from({ length: seconds * RATE }, (_, i) => 0.2 * Math.sin((2 * Math.PI * 440 * i) / RATE));
  // Sentences with this word pretend to take long.
  const took = data.text.includes("SLOWPOKE") ? seconds * 3 : seconds / 10;
  await wait(20);
  send({ type: "clip", id: data.id, clip: { wav: toWav(samples, RATE), seconds, took } });
};
