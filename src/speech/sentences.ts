import { SKIPPED } from "../clean/reading-text.ts";
import { tidy } from "../clean/tidy.ts";
import type { Block, CleanDocument, Label, Piece } from "../clean/types.ts";
import { splitSentences } from "./split.ts";

export interface PlacedBox {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What the voice says in one go. */
export interface Sentence {
  text: string;
  /** The page where it starts. */
  page: number;
  /** Where it is, one box for each line. */
  boxes: PlacedBox[];
  /** Silence after it, in seconds. */
  pause: number;
}

const PAUSE = { sentence: 0.1, paragraph: 0.35, heading: 0.5 };

export function toSentences(document: CleanDocument, skip: ReadonlySet<Label> = SKIPPED): Sentence[] {
  return document.blocks.flatMap((block) => blockSentences(block, skip));
}

function blockSentences(block: Block, skip: ReadonlySet<Label>): Sentence[] {
  const pieces = block.pieces.filter((piece) => !skip.has(piece.label));
  const { text, places } = tidy(pieces.map((piece) => piece.text).join(""));
  if (!/[\p{L}\d]/u.test(text)) return [];

  const parts = splitSentences(text).filter(({ start, end }) => /[\p{L}\d]/u.test(text.slice(start, end)));
  return parts.map(({ start, end }, i) => {
    const boxes = findBoxes(pieces, places[start]!, places[end - 1]! + 1);
    const isLast = i === parts.length - 1;
    const pause = !isLast ? PAUSE.sentence : block.label === "heading" ? PAUSE.heading : PAUSE.paragraph;
    return { text: text.slice(start, end), page: boxes[0]?.page ?? pieces[0]!.page, boxes, pause };
  });
}

/** Rough widths of letters, to find where a sentence starts within a line. */
function widthOf(text: string): number {
  let width = 0;
  for (const char of text) {
    if (/[iljtfrI.,;:'’|!()[\]\-]/.test(char)) width += 0.6;
    else if (/[mwMW—@%]/.test(char)) width += 1.6;
    else if (/\s/.test(char)) width += 0.55;
    else if (/\p{Lu}/u.test(char)) width += 1.3;
    else width += 1;
  }
  return width;
}

function findBoxes(pieces: Piece[], start: number, end: number): PlacedBox[] {
  const lines: PlacedBox[] = [];
  let offset = 0;
  for (const piece of pieces) {
    for (const box of piece.boxes) {
      const from = Math.max(box.from, start - offset);
      const to = Math.min(box.to, end - offset);
      if (from >= to) continue;
      const all = widthOf(piece.text.slice(box.from, box.to)) || 1;
      const x = box.x + (box.width * widthOf(piece.text.slice(box.from, from))) / all;
      const width = (box.width * widthOf(piece.text.slice(from, to))) / all;
      const last = lines.at(-1);
      // Parts of one line become one box.
      if (last && last.page === piece.page && Math.abs(last.y - box.y) < 0.5 * box.height && x >= last.x && x - (last.x + last.width) < 3 * box.height) {
        last.width = Math.max(last.width, x + width - last.x);
      } else lines.push({ page: piece.page, x, y: box.y, width, height: box.height });
    }
    offset += piece.text.length;
  }
  return lines;
}
