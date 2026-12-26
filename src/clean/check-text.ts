import { guessLanguage } from "./language.ts";
import { SKIPPED } from "./reading-text.ts";
import type { Block, PageContent } from "./types.ts";

export type TextProblemReason =
  /** The pages are pictures, as in a scan. */
  | "no-text"
  /** There is text, but its letters are wrong or unknown. */
  | "garbled"
  /** Real text in another language or script. */
  | "not-english";

export interface TextProblem {
  reason: TextProblemReason;
  /** True if so much is affected that the document should not be read at all. */
  blocks: boolean;
  /** Pages with the problem. */
  pages: number[];
  /** Ready to show to the student. */
  message: string;
}

type PageState = "good" | "empty" | "garbled" | "foreign";

/**
 * Says why a document cannot be read aloud, or nothing if it is fine. Only text that would be
 * read counts: garbled words inside a picture do not matter, because pictures are skipped.
 */
export function checkText(pages: PageContent[], blocks: Block[]): TextProblem | undefined {
  if (pages.length === 0) return;
  const texts = new Map(pages.map((page) => [page.number, { read: "", garbled: 0, stored: 0 }]));
  for (const page of pages) texts.get(page.number)!.stored = page.items.reduce((sum, item) => sum + item.text.trim().length, 0);
  for (const piece of blocks.flatMap((block) => block.pieces)) {
    const entry = texts.get(piece.page)!;
    if (piece.label === "garbled") entry.garbled += piece.text.length;
    else if (!SKIPPED.has(piece.label)) entry.read += piece.text;
  }

  const states = pages.map((page) => stateOf(texts.get(page.number)!));
  const numbers = (state: PageState) => pages.filter((_, i) => states[i] === state).map((page) => page.number);
  const all = [...texts.values()];
  // Short pages cannot be judged alone, so look at the whole document as well.
  const whole = stateOf({
    read: all.map((entry) => entry.read).join(" "),
    garbled: all.reduce((sum, entry) => sum + entry.garbled, 0),
    stored: all.reduce((sum, entry) => sum + entry.stored, 0),
  });

  const total = pages.length;
  const everyPage = pages.map((page) => page.number);
  if (whole === "empty") return problem("no-text", everyPage, true, total);
  if (whole === "garbled") return problem("garbled", numbers("garbled"), true, total);
  if (whole === "foreign") return problem("not-english", numbers("foreign").length ? numbers("foreign") : everyPage, true, total);

  const garbled = numbers("garbled");
  if (garbled.length > 0) return problem("garbled", garbled, false, total);
  // One empty page is a cover, a full-page picture or a blank page.
  const empty = numbers("empty");
  if (empty.length >= Math.max(2, 0.1 * total)) return problem("no-text", empty, false, total);
  // A single page in another language can be a translated summary.
  const foreign = numbers("foreign");
  if (foreign.length >= 0.3 * total) return problem("not-english", foreign, false, total);
}

function stateOf({ read, garbled, stored }: { read: string; garbled: number; stored: number }): PageState {
  if (stored < 25) return "empty";
  if (garbled > 50 && garbled > read.length) return "garbled";
  return guessLanguage(read) === "other" ? "foreign" : "good";
}

function problem(reason: TextProblemReason, pages: number[], blocks: boolean, total: number): TextProblem {
  const where = blocks || pages.length === total ? "" : `${pages.length === 1 ? "Page" : "Pages"} ${ranges(pages)}: `;
  const messages: Record<TextProblemReason, [whole: string, part: string]> = {
    "no-text": [
      "This PDF has no text that can be read aloud. Its pages are probably scanned pictures. Try a version of the document where you can select the text.",
      "there is no text here to read aloud. These pages are probably scanned pictures and will be skipped.",
    ],
    garbled: [
      "The text in this PDF is damaged: it looks right on the page, but its letters are stored wrongly. Reading it aloud would make no sense. Try another copy of the document.",
      "most of the text here is stored wrongly and will be skipped.",
    ],
    "not-english": [
      "This PDF does not seem to be in English. pdfaloud can only read English for now.",
      "these pages do not seem to be in English and will be read badly.",
    ],
  };
  return { reason, blocks, pages, message: where + messages[reason][where ? 1 : 0] };
}

/** [1, 2, 3, 7] becomes "1–3, 7". */
function ranges(pages: number[]): string {
  const parts: [number, number][] = [];
  for (const page of pages) {
    const last = parts.at(-1);
    if (last && page === last[1] + 1) last[1] = page;
    else parts.push([page, page]);
  }
  return parts.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(", ");
}
