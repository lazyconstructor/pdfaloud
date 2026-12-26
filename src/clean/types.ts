import type { TextProblem } from "./check-text.ts";

/** What a piece of text is. Nothing is deleted: the reading step decides which labels to read. */
export type Label =
  | "body"
  | "heading"
  | "caption"
  | "citation"
  | "footnote"
  | "table"
  | "figure"
  | "equation"
  | "link"
  | "header"
  | "pageNumber"
  /** Text in a damaged font. It looks right on the page, but its letters are stored wrongly. */
  | "garbled";

/** One stretch of text as PDF.js returns it. Distances are in points from the top left of the page. */
export interface PageItem {
  text: string;
  /** PDF.js reported a space between this and the text before it. */
  spaceBefore: boolean;
  x: number;
  /** The line the letters stand on. */
  y: number;
  width: number;
  size: number;
  font: string;
  rotated: boolean;
}

export interface PageContent {
  number: number;
  width: number;
  height: number;
  items: PageItem[];
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where one stretch of a piece is on the page. */
export interface TextBox extends Box {
  /** The letters of the piece it holds, from the first up to but not including the second. */
  from: number;
  to: number;
}

/** Text with one label on one page, and where it sits, so that it can be highlighted. */
export interface Piece {
  text: string;
  label: Label;
  page: number;
  /** One box for each part that PDF.js reported, in reading order. */
  boxes: TextBox[];
}

/** A paragraph, heading, caption, table and so on. Its pieces are in reading order. */
export interface Block {
  label: Label;
  pieces: Piece[];
}

export interface CleanDocument {
  /** Set if the text is missing, garbled or not in English. The app should show its message. */
  problem: TextProblem | undefined;
  blocks: Block[];
}
