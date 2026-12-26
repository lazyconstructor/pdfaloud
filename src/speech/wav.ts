/** Quieter than this counts as silence. */
const SILENCE = 0.004;
/** Kept around the speech, so that soft first and last sounds are not cut, in seconds. */
const EDGE = 0.04;

/** Replaces the silence the voice adds, which varies, with the pause we want. */
export function trimSilence(samples: Float32Array, rate: number, pause: number): Float32Array {
  let start = 0;
  let end = samples.length;
  while (start < end && Math.abs(samples[start]!) < SILENCE) start++;
  while (end > start && Math.abs(samples[end - 1]!) < SILENCE) end--;
  if (start === end) return new Float32Array(Math.round(pause * rate));
  start = Math.max(0, start - Math.round(EDGE * rate));
  end = Math.min(samples.length, end + Math.round(EDGE * rate));
  const result = new Float32Array(end - start + Math.round(pause * rate));
  result.set(samples.subarray(start, end));
  return result;
}

/** False for silence and for the noise or errors that some graphics chips produce. */
export function isSpeech(samples: Float32Array): boolean {
  let peak = 0;
  for (const sample of samples) {
    if (!Number.isFinite(sample)) return false;
    peak = Math.max(peak, Math.abs(sample));
  }
  return peak > 0.01 && peak < 20;
}

export function toWav(samples: Float32Array, rate: number): Blob {
  const data = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, value: string) => [...value].forEach((char, i) => data.setUint8(at + i, char.charCodeAt(0)));
  text(0, "RIFF");
  data.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, rate, true);
  data.setUint32(28, rate * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  text(36, "data");
  data.setUint32(40, samples.length * 2, true);
  for (const [i, sample] of samples.entries()) data.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
  return new Blob([data.buffer as ArrayBuffer], { type: "audio/wav" });
}
