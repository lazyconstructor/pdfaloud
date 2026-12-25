import type { Line } from "./lines.ts";
import { findGutter } from "./order.ts";
import { closeUp, isBodySize, isProse, type Style } from "./style.ts";
import type { PageContent } from "./types.ts";

const CAPTION = /^(fig(?:ure|\.)?|table|scheme|chart|box|algorithm)\s*((?:[A-Z]\.?)?\d+(?:\.\d+)*|[IVX]+)\b\s*([.:|])?/i;
const FOOTNOTE_START = /^([*†‡§¶#]|\d{1,3}\s?(?=\p{Lu}|https?:|["“(]))/u;

const CONTINUED = /[(\[]?\b(continued|cont\.|cont[’']d)[)\]]?\s*$/i;
/** "Results . . . . . . 12", as in a table of contents. */
const CONTENTS = /(\.\s?){6,}\s*\d*$/;

/** Gap between two lines, in letter heights, that still counts as the same block. */
const CLOSE = 1.75;

interface Column {
  x0: number;
  x1: number;
}

export interface PageLines {
  page: PageContent;
  lines: Line[];
  columns: Column[];
  captions: Line[][];
}

/**
 * Labels captions and tables. Anything that is not clearly something else stays unlabelled
 * and is read, because lost text is worse than extra text.
 */
export function labelTables(page: PageContent, all: Line[], style: Style): PageLines {
  // Captions in the margin are labelled already, and their tables and figures are not.
  const lines = all.filter((line) => !line.label);
  for (const line of lines) {
    if (line.runs[0]!.rotated) line.label = "figure";
    else if (CONTENTS.test(line.text)) line.label = "table";
  }
  const open = () => lines.filter((line) => !line.label);
  const columns = findColumns(open().filter((line) => isBodySize(line, style) && isProse(line)), open());
  const captions = labelCaptions(open(), style);
  for (const caption of captions) {
    if (isTable(caption[0]!)) labelTable(caption, open(), columns, style);
  }
  return { page, lines, columns, captions };
}

/** Labels footnotes, words in figures, headings and equations, after the references are known. */
export function labelRest({ page, lines, columns, captions }: PageLines, style: Style): void {
  const open = () => lines.filter((line) => !line.label);
  labelFootnotes(page, lines, columns, style);
  for (const caption of captions) {
    if (!isTable(caption[0]!)) labelFigure(caption, open(), columns, style);
  }
  labelHeadings(lines, columns, style);
  labelLeftovers(open(), captions.length > 0, columns, style);
}

export const isCaptionStart = (line: Line) => CAPTION.test(closeUp(line.text));

export function columnOf(line: Line, columns: Column[]): Column {
  const middle = (line.x0 + line.x1) / 2;
  return columns.find((column) => middle >= column.x0 - 1 && middle <= column.x1 + 1) ?? columns[0]!;
}

function findColumns(prose: Line[], all: Line[]): Column[] {
  const lines = prose.length > 0 ? prose : all;
  if (lines.length === 0) return [{ x0: 0, x1: Infinity }];
  const extent = (part: Line[]) => ({ x0: Math.min(...part.map((l) => l.x0)), x1: Math.max(...part.map((l) => l.x1)) });
  const gutter = findGutter(lines);
  if (gutter === undefined) return [extent(lines)];
  return [
    ...findColumns(lines.filter((line) => line.x1 <= gutter + 0.5), []),
    ...findColumns(lines.filter((line) => line.x0 >= gutter - 0.5), []),
  ];
}

const overlap = (a: { x0: number; x1: number }, b: { x0: number; x1: number }) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);

/** The line right above, if it belongs to the same block of text. */
function above(line: Line, lines: Line[]): Line | undefined {
  return closest(lines.filter((other) => other.y < line.y - 1 && isNear(other, line)), line);
}

function below(line: Line, lines: Line[]): Line | undefined {
  return closest(lines.filter((other) => other.y > line.y + 1 && isNear(line, other)), line);
}

function isNear(upper: Line, lower: Line): boolean {
  return lower.y - upper.y <= CLOSE * Math.max(upper.size, lower.size) && overlap(upper, lower) > 0;
}

function closest(lines: Line[], to: Line): Line | undefined {
  return lines.length ? lines.reduce((a, b) => (Math.abs(b.y - to.y) < Math.abs(a.y - to.y) ? b : a)) : undefined;
}

const isTable = (line: Line) => /^table/i.test(closeUp(line.text));

function labelCaptions(lines: Line[], style: Style): Line[][] {
  const captions: Line[][] = [];
  for (const line of [...lines].sort((a, b) => a.y - b.y)) {
    const match = CAPTION.exec(closeUp(line.text));
    if (!match || line.label) continue;
    const plain = isBodySize(line, style) && line.runs[0]!.font === style.font;
    const previous = above(line, lines);
    if (isBodySize(line, style)) {
      // "Figure 2 shows that…" inside a paragraph is not a caption.
      if (previous && isBodySize(previous, style) && isProse(previous) && !previous.label) continue;
      if (plain && !match[3] && closeUp(line.text) !== match[0].trim()) continue;
    }

    const caption = [line];
    // The caption was already read on the page where the table started.
    const label = CONTINUED.test(line.text) ? "table" : "caption";
    line.label = label;
    // The label can stand alone, with the text on the next line.
    let last = line;
    let complete = line.text.length > match[0].length + 2;
    for (;;) {
      const next = below(last, lines);
      if (!next || next.label || CAPTION.test(next.text)) break;
      if (Math.abs(next.size - (complete ? last.size : next.size)) > 0.5) break;
      if (next.y - last.y > 1.6 * Math.max(last.size, next.size) && complete) break;
      if (complete && lines.some((other) => other !== next && Math.abs(other.y - next.y) < 1 && overlap(other, { x0: line.x0, x1: Math.max(line.x1, last.x1) + 20 }) > 0)) break;
      const width = Math.max(...caption.map((part) => part.x1));
      // A short line is the last one, unless the next line has the same look.
      if (complete && last.x1 < width - 4 * last.size && (isBodySize(last, style) || next.font !== last.font || !/^\p{Lu}/u.test(next.text))) break;
      if (complete && last.x1 < width - 4 * last.size && isTable(line)) break;
      next.label = label;
      caption.push(next);
      last = next;
      complete = true;
    }
    if (caption.some((part) => CONTINUED.test(part.text))) for (const part of caption) part.label = "table";
    captions.push(caption);
  }
  return captions;
}

const isParagraph = (line: Line, column: Column, style: Style) =>
  isBodySize(line, style) && isProse(line) && line.x1 - line.x0 > 0.55 * Math.min(column.x1 - column.x0, 400);

/** Takes everything next to the caption until running text starts again. */
function labelTable(caption: Line[], lines: Line[], columns: Column[], style: Style): void {
  const down = tableLines(caption, lines, columns, style, 1);
  const found = down.length > 0 ? down : tableLines(caption, lines, columns, style, -1);
  for (const line of found) line.label = "table";
}

/**
 * Follows the rows from the caption until running text starts below them. Text that stands
 * beside the table, in a narrow column, is left alone.
 */
function tableLines(caption: Line[], lines: Line[], columns: Column[], style: Style, direction: 1 | -1): Line[] {
  const area = { x0: Math.min(...caption.map((line) => line.x0)), x1: Math.max(...caption.map((line) => line.x1)) };
  // A caption inside one column belongs to a table inside that column.
  const limit = areaOf(caption, columns);
  const found: Line[] = [];
  let edge = direction === 1 ? Math.max(...caption.map((line) => line.y)) : Math.min(...caption.map((line) => line.y));
  const next = lines.filter((line) => !line.label && overlap(line, limit) > 0 && (line.y - edge) * direction > 0).sort((a, b) => (a.y - b.y) * direction);
  for (const line of next) {
    if (Math.abs(line.y - edge) > 5 * style.size) break;
    const column = columnOf(line, columns);
    const inside = overlap(line, area) > 0.5 * Math.min(line.x1 - line.x0, area.x1 - area.x0);
    // Neighbours count only in the same column: the column next to it can hold running text too.
    const alone = !hasNeighbour(line, lines, column);
    if ((alone && isParagraph(line, column, style)) || partOfParagraph(line, lines, columns, style)) {
      if (inside) break;
      continue;
    }
    // A long line of text next to the table, not under it.
    if (overlap(line, area) <= 0 && isBodySize(line, style) && isProse(line) && line.x1 - line.x0 > 15 * style.size) continue;
    if (alone && inside && looksLikeHeading(line, style) && startsParagraph(line, lines, columns, style)) break;
    found.push(line);
    edge = line.y;
    area.x0 = Math.min(area.x0, line.x0);
    area.x1 = Math.max(area.x1, line.x1);
  }
  return found;
}

/** A short line right above or below a line of running text, with the same look and left edge. */
function partOfParagraph(line: Line, lines: Line[], columns: Column[], style: Style): boolean {
  if (!isBodySize(line, style) || line.font !== style.font) return false;
  const matches = (other: Line | undefined) =>
    other !== undefined && !other.label && other.font === line.font && Math.abs(other.x0 - line.x0) < 2 * style.size && isBodySize(other, style) && isProse(other) && other.x1 - other.x0 > 12 * style.size && !hasNeighbour(other, lines, { x0: other.x0 - 2 * style.size, x1: other.x1 + 2 * style.size });
  return matches(above(line, lines)) || matches(below(line, lines));
}

function areaOf(caption: Line[], columns: Column[]): Column {
  const x0 = Math.min(...caption.map((line) => line.x0));
  const x1 = Math.max(...caption.map((line) => line.x1));
  const touched = columns.filter((column) => overlap({ x0, x1 }, column) > 5);
  return { x0: Math.min(x0, ...touched.map((c) => c.x0)), x1: Math.max(x1, ...touched.map((c) => c.x1)) };
}

const hasNeighbour = (line: Line, lines: Line[], area: Column) =>
  lines.some((other) => other !== line && Math.abs(other.y - line.y) < 2 && overlap(other, area) > 0);

function startsParagraph(line: Line, lines: Line[], columns: Column[], style: Style): boolean {
  const next = closest(lines.filter((other) => other.y > line.y + 1 && other.y - line.y < 3.5 * style.size && overlap(line, other) > 0), line);
  return next !== undefined && isParagraph(next, columnOf(next, columns), style);
}

/** Labels, axis numbers and other words inside the figure above the caption. */
function labelFigure(caption: Line[], lines: Line[], columns: Column[], style: Style): void {
  const area = areaOf(caption, columns);
  let edge = Math.min(...caption.map((line) => line.y));
  for (const line of lines.filter((other) => other.y < edge).sort((a, b) => b.y - a.y)) {
    if (line.label || overlap(line, area) <= 0) continue;
    if (isBodySize(line, style) && (isProse(line) || line.font === style.font)) break;
    if (isProse(line) && line.text.split(" ").length > 8) break;
    if (looksLikeHeading(line, style) && startsParagraph(line, lines, columns, style)) break;
    line.label = "figure";
    edge = line.y;
  }
}

/** Small text at the bottom of a column that starts with a number or sign. */
function labelFootnotes(page: PageContent, lines: Line[], columns: Column[], style: Style): void {
  for (const column of columns) {
    const inColumn = lines
      .filter((line) => (!line.label || line.label === "footnote") && columnOf(line, columns) === column && !line.runs[0]!.rotated)
      .sort((a, b) => b.y - a.y);
    const small: Line[] = [];
    for (const line of inColumn) {
      if (line.size > 0.93 * style.size && !(line.runs.length === 1 && line.text.length < 3)) break;
      if (small.length > 0 && small.at(-1)!.y - line.y > 2.2 * style.size) break;
      small.push(line);
    }
    small.reverse();
    const start = small.findIndex(startsFootnote);
    if (start < 0) continue;
    // Lines before the first number continue a note from the page before, if there are only a few.
    const from = start <= 6 ? 0 : start;
    if (small[from]!.y < 0.4 * page.height) continue;
    for (const line of small.slice(from)) line.label = "footnote";
  }
}

function startsFootnote(line: Line): boolean {
  return (line.runs[0]!.raised && /^[\d*†‡§¶a-z]{1,3}$/.test(line.runs[0]!.text.trim())) || FOOTNOTE_START.test(line.text);
}

export function looksLikeHeading(line: Line, style: Style): boolean {
  const words = line.text.split(" ").length;
  const capitals = /\p{L}/u.test(line.text) && line.text === line.text.toUpperCase();
  // "Methods. We asked…" is a paragraph that starts with a heading.
  if (line.runs.at(-1)!.font === style.font && /[.:]\s/.test(line.text)) return false;
  return (
    line.font !== style.font &&
    line.size >= (capitals ? 0.78 : 0.88) * style.size &&
    words <= 14 &&
    /\p{L}{3}/u.test(line.text) &&
    /^([\d.]+\s*|[A-Z]\.\s*)?["“‘(]?\p{Lu}|^[\d.]+\s+\p{L}/u.test(line.text) &&
    !/[.,;]$/.test(line.text.replace(/\b(et al|vs)\.$/, ""))
  );
}

function labelHeadings(lines: Line[], columns: Column[], style: Style): void {
  const open = lines.filter((line) => !line.label).sort((a, b) => a.y - b.y);
  for (const line of open) {
    if (!looksLikeHeading(line, style) || hasNeighbour(line, open, columnOf(line, columns))) continue;
    const previous = above(line, open);
    const column = columnOf(line, columns);
    // A slanted or bold line in the middle of a paragraph.
    if (previous && !previous.label && previous.x1 > column.x1 - 2 * style.size && !/[.:?!”)]$/.test(previous.text)) continue;
    line.label = "heading";
    let last = line;
    for (let count = 1; count < 4; count++) {
      const next = below(last, open);
      if (!next || next.label || next.font !== line.font || Math.abs(next.size - line.size) > 0.3 || next.text.length > 110) break;
      if (last.x1 < column.x0 + 0.45 * (column.x1 - column.x0)) break;
      next.label = "heading";
      last = next;
    }
  }
}

/** Short bits in another size, on a page with figures or tables, are parts of them. */
function labelLeftovers(lines: Line[], hasCaption: boolean, columns: Column[], style: Style): void {
  for (const line of lines) {
    // Equations are set in from the edge. A line of a paragraph can be full of "p = 0.03" too.
    if (isEquation(line) && line.x0 > columnOf(line, columns).x0 + style.size) {
      const near = lines.some((other) => other !== line && !other.label && isProse(other) && Math.abs(other.y - line.y) < 0.5 * style.size && overlap(other, { x0: line.x0 - style.size, x1: line.x1 + style.size }) > 0);
      if (!near) line.label = "equation";
    } else if (hasCaption && !isBodySize(line, style) && line.text.split(" ").length <= 3 && !above(line, lines) && !below(line, lines)) {
      line.label = "figure";
    }
  }
}

function isEquation(line: Line): boolean {
  const words = line.text.match(/\p{L}{3,}/gu) ?? [];
  return words.length <= 2 && /[=≈≤≥∑∏∫√⊆→∝]/.test(line.text) && !/[.,;]\s+\p{Lu}/u.test(line.text);
}
