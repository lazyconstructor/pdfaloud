import { tidy } from "./tidy.ts";
import type { Block, CleanDocument, Label } from "./types.ts";

/** What the first version leaves out. A "Read footnotes" switch would take "footnote" off this list. */
export const SKIPPED: ReadonlySet<Label> = new Set(["citation", "footnote", "table", "figure", "equation", "link", "header", "pageNumber", "garbled"]);

export interface ReadingOptions {
  /** Only the text on this page. */
  page?: number;
  skip?: ReadonlySet<Label>;
}

/** The text to read aloud: one paragraph per block, without the skipped labels. */
export function readingText(document: CleanDocument, options: ReadingOptions = {}): string {
  return document.blocks
    .map((block) => blockText(block, options))
    .filter((text) => /[\p{L}\d]/u.test(text))
    .join("\n\n");
}

function blockText(block: Block, { page, skip = SKIPPED }: ReadingOptions): string {
  return tidy(
    block.pieces
      .filter((piece) => !skip.has(piece.label) && (page === undefined || piece.page === page))
      .map((piece) => piece.text)
      .join(""),
  ).text;
}
