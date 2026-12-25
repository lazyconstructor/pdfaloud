import { mostCommon, type Line } from "./lines.ts";

/** The look of the document's running text. Other labels are recognised by how they differ from it. */
export interface Style {
  size: number;
  font: string;
}

const REFERENCES = /^(\d+\.?\s*)?(references|bibliography|literature cited|works cited|reference list)( and notes)?:?$/i;

export const isReferencesHeading = (text: string) => REFERENCES.test(closeUp(text.trim()));

/** "T A B L E 1" becomes "TABLE1". Some designs put a space between all letters of a label. */
export const closeUp = (text: string) => (/^(?:\p{Lu}\s){3}/u.test(text) ? text.replace(/(?<=^|\s)(\S)\s(?=\S(?:\s|$))/gu, "$1") : text);

export function findStyle(lines: Line[]): Style {
  // Reference lists are long and small, and would otherwise win in some papers.
  const end = lines.findLastIndex((line) => isReferencesHeading(line.text));
  const text = (end > lines.length / 3 ? lines.slice(0, end) : lines).filter((line) => line.text.split(" ").length >= 5);
  const sample = text.length > 0 ? text : lines;
  const size = Number(mostCommon(sample, (line) => (Math.round(line.size * 2) / 2).toFixed(1)));
  const same = sample.filter((line) => Math.abs(line.size - size) <= 0.3);
  return { size, font: mostCommon(same, (line) => line.font) };
}

export const isBodySize = (line: Line, style: Style) => Math.abs(line.size - style.size) <= 0.06 * style.size;

/** Reads like a line of a paragraph: several words, mostly letters. */
export function isProse(line: Line): boolean {
  const words = line.text.match(/\p{L}{2,}/gu) ?? [];
  const letters = words.join("").length;
  return words.length >= 4 && letters >= 0.6 * line.text.replace(/\s/g, "").length;
}
