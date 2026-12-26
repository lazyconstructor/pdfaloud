import { BROKEN } from "./garbled.ts";

export interface TidyText {
  text: string;
  /** For each letter of the text, its place in the original. */
  places: number[];
}

/** Repairs what skipped citations and notes leave behind, such as empty brackets and double spaces. */
export function tidy(original: string): TidyText {
  let text = original;
  let places = Array.from({ length: original.length }, (_, i) => i);

  /** Keeps only the first group of each match, or nothing if there is none. */
  const reduce = (pattern: RegExp) => {
    let next = "";
    const kept: number[] = [];
    let from = 0;
    const keep = (start: number, end: number) => {
      next += text.slice(start, end);
      for (let i = start; i < end; i++) kept.push(places[i]!);
    };
    for (const match of text.matchAll(pattern)) {
      keep(from, match.index);
      const group = match[1];
      if (group) {
        const at = match.index + match[0].indexOf(group);
        keep(at, at + group.length);
      }
      from = match.index + match[0].length;
    }
    keep(from, text.length);
    text = next;
    places = kept;
  };

  reduce(BROKEN);
  reduce(/(\s)\s+/g);
  reduce(/\(\s*[,;]?\s*\)/g);
  reduce(/([(\[])\s*[,;]\s*/g);
  reduce(/\s*[,;]\s*([)\]])/g);
  reduce(/\s+([.,;:?!)\]])/g);
  reduce(/(\s)\s+/g);
  reduce(/^\s+|\s+$/g);
  return { text, places };
}
