import { trimSilence } from "./wav.ts";

/** The voice holds 510 sounds and silently drops the rest. */
export const MAX_SOUNDS = 500;

/** Thrown before any speech is made from a text with too many sounds. */
export class TooLong extends Error {}

interface Tokens {
  input_ids: { dims: number[] };
}

/**
 * Makes a kokoro-js voice refuse a text with too many sounds, where it would cut off the end.
 * The check comes before the slow part, so a refusal costs almost no time.
 */
export function refuseTooLong(voice: { tokenizer: unknown }): void {
  const count = voice.tokenizer as (sounds: string) => Tokens;
  voice.tokenizer = (sounds: string) => {
    const tokens = count(sounds);
    // The start and end marks count too.
    if (tokens.input_ids.dims.at(-1)! - 2 > MAX_SOUNDS) throw new TooLong();
    return tokens;
  };
}

/** Silence between the parts of a long sentence, in seconds. */
const BREATH = 0.12;

/**
 * Speaks all of a text. If it has too many sounds for one go, it is spoken in parts, which
 * become one clip. So the sentence stays one sentence on the page and in the saved places.
 */
export async function speakWhole(text: string, generate: (text: string) => Promise<{ audio: Float32Array; rate: number }>): Promise<{ audio: Float32Array; rate: number }> {
  try {
    return await generate(text);
  } catch (error) {
    if (!(error instanceof TooLong) || text.length < 2) throw error;
  }
  const at = cutPoint(text);
  const first = await speakWhole(text.slice(0, at).trim(), generate);
  const second = await speakWhole(text.slice(at).trim(), generate);
  const start = trimSilence(first.audio, first.rate, /[,;:.!?—)]$/.test(text.slice(0, at).trim()) ? BREATH : 0.02);
  const audio = new Float32Array(start.length + second.audio.length);
  audio.set(start);
  const end = trimSilence(second.audio, second.rate, 0);
  audio.set(end, start.length);
  return { audio: audio.subarray(0, start.length + end.length), rate: first.rate };
}

/** The best place to take a breath: after a sign or before a linking word, close to the middle. */
export function cutPoint(text: string): number {
  let best = { at: -1, cost: Infinity };
  for (const match of text.matchAll(/[;:.!?—,)]?\s+/g)) {
    const at = match.index + match[0].length;
    if (match.index === 0 || at >= text.length) continue;
    const sign = match[0][0]!;
    const penalty = /[;:.!?—]/.test(sign) ? 0 : /[,)]/.test(sign) ? 0.1 : /^(?:and|or|but|which|that|because|while|where|with|for|to|versus)\s/.test(text.slice(at)) ? 0.2 : 0.35;
    const cost = Math.abs(at / text.length - 0.5) + penalty;
    if (cost < best.cost) best = { at, cost };
  }
  return best.at > 0 ? best.at : Math.ceil(text.length / 2);
}
