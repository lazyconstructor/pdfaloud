import { findSpans } from "./citations.ts";
import { hasSpace, type Line, type Run } from "./lines.ts";
import type { Block, Label, Piece, TextBox } from "./types.ts";

/** How often each word is used away from the ends of lines, where it can be cut in half. */
export type Words = Map<string, number>;

export function collectWords(lines: Line[]): Words {
  const words: Words = new Map();
  const add = (word: string) => words.set(word, (words.get(word) ?? 0) + 1);
  for (const line of lines) {
    const parts = line.text.toLowerCase().match(/[\p{L}\p{M}\d]+(?:-[\p{L}\p{M}\d]+)*-?/gu) ?? [];
    for (const part of parts.slice(1, -1)) {
      add(part);
      if (part.includes("-")) part.split("-").forEach(add);
    }
  }
  return words;
}

/** Endings that are left over when a word is split. They are rarely the second half of "time-varying". */
const ENDING = /^(a?tions?|[ai]bl[ey]|[ai]bility|ments?|ness|ing|ings|ingly|ed|e?rs?|est|ly|all?y?|i?ty|ies|ives?|ively|ful|less|[ae]nce[sd]?|[ae]nts?|ary|ory|ous|ism|ists?|i[sz]e[ds]?|i[sz]ation|ship|hood|ward|tive|sion|cal|cally|gies|gy|ology)$/;

/** "ele-" + "ments" becomes "elements", but "self-" + "sufficient" keeps its hyphen. */
export function keepsHyphen(before: string, after: string, words: Words): boolean {
  const a = (/[\p{L}\p{M}\d]+(?=-$)/u.exec(before)?.[0] ?? "").toLowerCase();
  const b = (/^[\p{L}\p{M}\d]+/u.exec(after)?.[0] ?? "").toLowerCase();
  const joined = words.get(a + b) ?? 0;
  const hyphenated = words.get(`${a}-${b}`) ?? 0;
  if (joined || hyphenated) return hyphenated > joined;
  if (!/^\p{Ll}/u.test(after)) return true;
  // "image-" + "to-image": more hyphens follow.
  if (/^\p{L}{1,4}-\p{L}/u.test(after)) return true;
  return a.length >= 4 && b.length >= 4 && words.has(a) && !ENDING.test(b);
}

interface Letter {
  char: string;
  label: Label;
  run: Run | undefined;
  line: Line;
  /** Place in the run, from 0 to 1. */
  at: number;
}

/** Joins lines into one block of text and labels the citations, notes and links inside it. */
export function toBlock(label: Label, lines: Line[], words: Words, roundBrackets = false): Block {
  const letters: Letter[] = [];
  for (const [n, line] of lines.entries()) {
    if (n > 0) {
      const last = letters.at(-1);
      const before = lines[n - 1]!.text;
      if (last?.char === "\u00ad") letters.pop();
      else if (/[\p{L}\p{M}\d]-$/u.test(before)) {
        if (!keepsHyphen(before, line.text, words)) letters.pop();
      } else if (!/[\p{L}\d][/–—]$/u.test(before)) {
        letters.push({ char: " ", label, run: undefined, line, at: 0 });
      }
    }
    for (const [i, run] of line.runs.entries()) {
      const previous = line.runs[i - 1];
      if (previous && hasSpace(previous, run) && letters.at(-1)?.char !== " ") letters.push({ char: " ", label, run: undefined, line, at: 0 });
      const marker = label !== "footnote" && isMarker(run, previous) ? "footnote" : label;
      const chars = [...run.text];
      for (const [k, char] of chars.entries()) {
        if (/\s/.test(char) && (letters.length === 0 || letters.at(-1)!.char === " ")) continue;
        letters.push({ char: /\s/.test(char) ? " " : char, label: /\s/.test(char) ? label : marker, run, line, at: k / chars.length });
      }
    }
  }

  if (label === "body" || label === "caption" || label === "heading") {
    // One position per letter, also for letters that JavaScript counts as two.
    const text = letters.map((letter) => (letter.char.length === 1 ? letter.char : "\ufffd")).join("");
    for (const span of findSpans(text, roundBrackets)) for (let i = span.start; i < span.end; i++) letters[i]!.label = span.label;
  }
  return { label, pieces: toPieces(letters) };
}

/** A raised number after a word points to a note or source. After a short unit, as in "cm2", it is a power. */
function isMarker(run: Run, previous: Run | undefined): boolean {
  if (!run.raised || !previous) return false;
  if (/^[*†‡§¶]+$/.test(run.text.trim())) return true;
  if (!/^\s*\d{1,3}(\s*[,–\-]\s*\d{1,3})*\s*,?\s*$/.test(run.text)) return false;
  const word = /[\p{L}\d]*[^\p{L}\d\s]*$/u.exec(previous.text.trimEnd())?.[0] ?? "";
  if (/[.,;:”"’)\]]$/.test(word)) return true;
  return /\p{L}{4,}$/u.test(word);
}

function toPieces(letters: Letter[]): Piece[] {
  const pieces: Piece[] = [];
  let from = 0;
  for (let i = 1; i <= letters.length; i++) {
    const a = letters[from];
    const b = letters[i];
    if (!a || (b && a.label === b.label && a.line.page === b.line.page)) continue;
    const part = letters.slice(from, i);
    pieces.push({ text: part.map((letter) => letter.char).join(""), label: a.label, page: a.line.page, boxes: toBoxes(part) });
    from = i;
  }
  return pieces;
}

function toBoxes(letters: Letter[]): TextBox[] {
  const boxes: TextBox[] = [];
  let run: Run | undefined;
  let offset = 0;
  for (const { char, run: next, line, at } of letters) {
    const start = offset;
    offset += char.length;
    if (!next) continue;
    const step = next.width / Math.max(1, [...next.text].length);
    const x = next.x + at * next.width;
    const last = boxes.at(-1);
    if (last && next === run) {
      last.width = x + step - last.x;
      last.to = offset;
    } else {
      boxes.push({ x, y: line.y - line.size, width: step, height: 1.25 * line.size, from: start, to: offset });
      run = next;
    }
  }
  return boxes;
}
