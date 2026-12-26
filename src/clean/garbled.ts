import type { Line } from "./lines.ts";
import { ENGLISH } from "./language.ts";
import type { PageContent } from "./types.ts";

/** Codes without a letter: control codes, private use and "unknown character". */
export const BROKEN = /[\u0000-\u0008\u000e-\u001f\u007f-\u009f\ufffd\p{Co}\p{Cn}]/gu;

const GENES = /^[acgtun]+$/i;

/**
 * Finds fonts whose letters are stored wrongly. On the page they look right, but their text is
 * "7KRXJKW" where it should be "Thought". Whole fonts are judged, because one line is too little
 * to tell damage from an unusual name or a formula.
 */
export function findDamagedFonts(pages: PageContent[]): Set<string> {
  const texts = new Map<string, string[]>();
  for (const page of pages) {
    for (const item of page.items) {
      const parts = texts.get(item.font);
      if (parts) parts.push(item.text);
      else texts.set(item.font, [item.text]);
    }
  }
  return new Set([...texts].filter(([, parts]) => isDamaged(parts.join(" "))).map(([font]) => font));
}

function isDamaged(text: string): boolean {
  // Some equation editors hide their code in the text, as "<latexit sha1_base64=…".
  if (text.includes("latexit sha1_base64")) return true;
  const visible = text.replace(/\s/g, "").length;
  const broken = text.match(BROKEN)?.length ?? 0;
  const words = (text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []).filter((word) => !GENES.test(word));
  const common = words.filter((word) => ENGLISH.has(word)).length;
  if (common > 0.03 * words.length) return false;
  if (broken > 20 && broken > 0.5 * visible) return true;

  const long = words.filter((word) => word.length >= 4);
  const odd = long.filter(isUnpronounceable).length;
  // Broken codes between letters are the spaces and signs of a damaged font.
  if (broken > 20 && broken > 0.03 * visible && long.length >= 8 && odd > 0.2 * long.length) return true;
  return long.length >= 20 && odd > 0.5 * long.length;
}

function isUnpronounceable(word: string): boolean {
  const vowels = word.normalize("NFD").match(/[aeiouy]/g)?.length ?? 0;
  return vowels < 0.2 * word.length || vowels > 0.75 * word.length || /[^aeiouy]{5}/.test(word);
}

/** True if most of a line is in damaged fonts. */
export function isGarbled(line: Line, damaged: Set<string>): boolean {
  if (damaged.size === 0) return false;
  let bad = 0;
  let all = 0;
  for (const run of line.runs) {
    const length = run.text.trim().length;
    all += length;
    if (damaged.has(run.font)) bad += length;
  }
  return bad > 0.5 * all;
}
