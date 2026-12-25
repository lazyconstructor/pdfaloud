/**
 * Compares extracted text with the ideal reading text for the same page.
 *
 * How it works:
 * 1. Both texts become lists of plain words, without case or punctuation.
 * 2. Words broken at a line end ("ele- ments") are rejoined and counted, so that
 *    they do not also count as junk and missing text.
 * 3. Runs of words found in both texts are paired, longest first and in any order.
 *    Short leftovers are then paired where they sit between two paired runs.
 * 4. Extracted words without a pair are junk. Ideal words without a pair are missing.
 *    Pairs that break the reading order are in the wrong place.
 */

export interface Score {
  idealWords: number;
  extractedWords: number;
  /** Words that would be read aloud but should not be. */
  junk: number;
  /** Words that should be read aloud but are not there. */
  missing: number;
  /** Words that are there, but not where they belong. */
  misplaced: number;
  /** Times the listener is sent to the wrong place in the text. */
  jumps: number;
  /** Words read as two pieces because they were split across lines. */
  splitWords: number;
}

/** Shorter runs are too often a coincidence, such as "at the end of". */
const MIN_RUN = 5;

const UNPAIRED = -1;

export function toWords(text: string): string[] {
  return text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function rejoinSplitWords(text: string, ideal: string): { text: string; count: number } {
  const idealWords = toWords(ideal);
  const known = new Set(idealWords);
  const pairs = new Set(idealWords.slice(1).map((word, i) => `${idealWords[i]} ${word}`));
  let count = 0;
  const joined = text.normalize("NFKC").replace(/([\p{L}\p{N}]+)[-\u00ad]\s+([\p{L}\p{N}]+)/gu, (match, a: string, b: string) => {
    const [first, second] = [a.toLowerCase(), b.toLowerCase()];
    // "rich-" + "club" is a real hyphen if the ideal text has "rich-club".
    if (!known.has(first + second) || pairs.has(`${first} ${second}`)) return match;
    count++;
    return a + b;
  });
  return { text: joined, count };
}

/** Pairs each extracted word with a position in the ideal text, or with UNPAIRED. */
function pairWords(extracted: string[], ideal: string[]): number[] {
  const pairs = new Array<number>(extracted.length).fill(UNPAIRED);
  const used = new Array<boolean>(ideal.length).fill(false);

  const link = (e: number, i: number) => {
    pairs[e] = i;
    used[i] = true;
  };

  // Longest runs first, in any order. Distance counts against a run, so that a footnote
  // quoting the title is not mistaken for the title at the top of the page.
  const distance = (e: number, i: number) => Math.abs(e / extracted.length - i / ideal.length);
  for (;;) {
    let best = { length: 0, value: 0, e: 0, i: 0 };
    let previous = new Array<number>(ideal.length + 1).fill(0);
    for (let e = 0; e < extracted.length; e++) {
      const current = new Array<number>(ideal.length + 1).fill(0);
      if (pairs[e] === UNPAIRED) {
        for (let i = 0; i < ideal.length; i++) {
          if (used[i] || extracted[e] !== ideal[i]) continue;
          const length = previous[i]! + 1;
          current[i + 1] = length;
          if (length < MIN_RUN) continue;
          const value = length * (1 - distance(e, i) / 2);
          if (value > best.value) best = { length, value, e: e - length + 1, i: i - length + 1 };
        }
      }
      previous = current;
    }
    if (best.length === 0) break;
    for (let k = 0; k < best.length; k++) link(best.e + k, best.i + k);
  }

  // Short leftovers, only next to a paired run and in the same order as the ideal text.
  const fill = (eStart: number, eEnd: number, iStart: number, iEnd: number) => {
    for (const [e, i] of commonSubsequence(extracted.slice(eStart, eEnd), ideal.slice(iStart, iEnd))) {
      link(eStart + e, iStart + i);
    }
  };
  let e = 0;
  while (e < extracted.length) {
    if (pairs[e] !== UNPAIRED) {
      e++;
      continue;
    }
    let end = e;
    while (end < extracted.length && pairs[end] === UNPAIRED) end++;

    // Ideal words that follow the run before this gap.
    let iStart = e === 0 ? 0 : pairs[e - 1]! + 1;
    let iEnd = iStart;
    while (iEnd < ideal.length && !used[iEnd]) iEnd++;
    fill(e, end, iStart, iEnd);

    // Ideal words that lead up to the run after this gap.
    let rest = end;
    while (rest > e && pairs[rest - 1] === UNPAIRED) rest--;
    iEnd = end === extracted.length ? ideal.length : pairs[end]!;
    iStart = iEnd;
    while (iStart > 0 && !used[iStart - 1]) iStart--;
    fill(rest, end, iStart, iEnd);
    e = end;
  }
  return pairs;
}

function commonSubsequence(a: string[], b: string[]): [number, number][] {
  const lengths = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i]![j] = a[i] === b[j] ? lengths[i + 1]![j + 1]! + 1 : Math.max(lengths[i + 1]![j]!, lengths[i]![j + 1]!);
    }
  }
  const result: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) result.push([i++, j++]);
    else if (lengths[i + 1]![j]! >= lengths[i]![j + 1]!) i++;
    else j++;
  }
  return result;
}

/** Size of the largest set of words that is already in reading order. */
function longestIncreasing(values: number[]): number {
  const tails: number[] = [];
  for (const value of values) {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (tails[middle]! < value) low = middle + 1;
      else high = middle;
    }
    tails[low] = value;
  }
  return tails.length;
}

export function score(extractedText: string, idealText: string): Score {
  const { text, count } = rejoinSplitWords(extractedText, idealText);
  const extracted = toWords(text);
  const ideal = toWords(idealText);
  const positions = pairWords(extracted, ideal).filter((position) => position !== UNPAIRED);

  // Moving on past missing words is not a jump. Going back, or skipping words that are read later, is.
  const read = new Set(positions);
  let jumps = 0;
  let expected = 0;
  for (const position of positions) {
    while (expected < position && !read.has(expected)) expected++;
    if (position !== expected) jumps++;
    expected = position + 1;
  }

  return {
    idealWords: ideal.length,
    extractedWords: extracted.length,
    junk: extracted.length - positions.length,
    missing: ideal.length - positions.length,
    misplaced: positions.length - longestIncreasing(positions),
    jumps,
    splitWords: count,
  };
}

export function add(scores: Score[]): Score {
  const total: Score = { idealWords: 0, extractedWords: 0, junk: 0, missing: 0, misplaced: 0, jumps: 0, splitWords: 0 };
  for (const item of scores) for (const key of Object.keys(total) as (keyof Score)[]) total[key] += item[key];
  return total;
}

const percent = (part: number, whole: number) => (whole ? (100 * part) / whole : 0);

/** Share of what is read aloud that is junk. */
export const junkPercent = (s: Score) => percent(s.junk, s.extractedWords);
/** Share of the ideal text that is never read. */
export const missingPercent = (s: Score) => percent(s.missing, s.idealWords);
/** Share of the correctly found words that are in the wrong place. */
export const misplacedPercent = (s: Score) => percent(s.misplaced, s.idealWords - s.missing);
