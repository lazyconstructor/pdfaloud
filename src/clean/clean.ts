import { checkText } from "./check-text.ts";
import { usesRoundBrackets } from "./citations.ts";
import { findDamagedFonts, isGarbled } from "./garbled.ts";
import { labelHeaders } from "./headers.ts";
import { isCaptionStart, labelRest, labelTables, looksLikeHeading } from "./labels.ts";
import { buildLines, type Line } from "./lines.ts";
import { labelMargins } from "./margin.ts";
import { findGutter, readingOrder } from "./order.ts";
import { collectWords, toBlock } from "./paragraphs.ts";
import { labelReferences } from "./references.ts";
import { findStyle, isBodySize, isProse, type Style } from "./style.ts";
import type { CleanDocument, Label, PageContent } from "./types.ts";

const READ = new Set<Label>(["body", "heading", "caption", "equation"]);
const FLOW = new Set<Label | undefined>([undefined, "heading", "equation", "citation"]);

/** Turns the raw text of a PDF into labelled blocks in reading order. */
export function clean(pages: PageContent[]): CleanDocument {
  const byPage = pages.map(buildLines);
  labelHeaders(pages, byPage, findStyle(byPage.flat()));
  const style = findStyle(byPage.flat().filter((line) => !line.label));
  labelMargins(byPage, style, isCaptionStart);
  const parts = pages.map((page, i) => labelTables(page, byPage[i]!, style));

  const usual = usualGutter(byPage, style);
  const order = () => byPage.map((lines) => readingOrder(lines.filter((line) => FLOW.has(line.label)), usual));
  labelReferences(order().flat(), style, (line) => looksLikeHeading(line, style));
  for (const part of parts) labelRest(part, style);
  // After the other labels: damaged words in a picture stay part of the picture.
  const damaged = findDamagedFonts(pages);
  for (const line of byPage.flat()) {
    if ((!line.label || READ.has(line.label)) && isGarbled(line, damaged)) line.label = "garbled";
  }
  const flows = order();
  const words = collectWords(byPage.flat());
  const groups = groupLines(flows.flat(), style);
  for (const [i, lines] of byPage.entries()) placeFloats(groups, lines, flows[i]!, usual);
  const text = groups.filter((group) => group.label === "body").map((group) => group.lines.map((line) => line.text).join(" "));
  const roundBrackets = usesRoundBrackets(text.join("\n"));
  const blocks = groups.map((group) => toBlock(group.label, group.lines, words, roundBrackets));
  return { problem: checkText(pages, blocks), blocks };
}

interface Group {
  label: Label;
  lines: Line[];
}

/** The column gap found on most pages, for pages with too little text to tell. */
function usualGutter(byPage: Line[][], style: Style): number | undefined {
  const found = byPage
    .map((lines) => findGutter(lines.filter((line) => !line.label && isBodySize(line, style) && isProse(line)), 5))
    .filter((x) => x !== undefined)
    .sort((a, b) => a - b);
  return found.length >= byPage.length / 3 ? found[found.length >> 1] : undefined;
}

function groupLines(lines: Line[], style: Style): Group[] {
  const groups: Group[] = [];
  const leading = usualLeading(lines, style);
  for (const [i, line] of lines.entries()) {
    const label = line.label ?? "body";
    const current = groups.at(-1);
    const joins =
      current?.label === label &&
      (label === "body" ? continuesParagraph(lines[i - 1]!, line, lines[i + 1], style, leading) : line.page === lines[i - 1]!.page && isClose(lines[i - 1]!, line) && looksAlike(lines[i - 1]!, line));
    if (joins) current!.lines.push(line);
    else groups.push({ label, lines: [line] });
  }
  return groups;
}

/** Two headings in a row, such as a chapter and its first section, differ in look. */
const looksAlike = (a: Line, b: Line) => a.label !== "heading" || (a.font === b.font && Math.abs(a.size - b.size) < 0.3);

/** The usual distance between two lines of a paragraph. */
function usualLeading(lines: Line[], style: Style): number {
  const gaps = lines
    .slice(1)
    .map((line, i) => (line.page === lines[i]!.page && isBodySize(line, style) ? line.y - lines[i]!.y : 0))
    .filter((gap) => gap > 0.8 * style.size && gap < 2.5 * style.size)
    .sort((a, b) => a - b);
  return gaps[gaps.length >> 1] ?? 1.2 * style.size;
}

const isClose = (a: Line, b: Line) => b.y > a.y - 1 && b.y - a.y < 1.75 * Math.max(a.size, b.size);

function continuesParagraph(a: Line, b: Line, next: Line | undefined, style: Style, leading: number): boolean {
  if (Math.abs(a.size - b.size) > 0.12 * style.size && (isProse(a) || isProse(b))) return false;
  const ended = /[.?!:]["”’)\]]*\d*$/.test(a.text);
  const indent = (line: Line, other: Line) => line.x0 - other.x0 > 0.6 * style.size && line.x0 - other.x0 < 4 * style.size;
  const starts = /^["“‘(\[]?[\p{Lu}\d]/u.test(b.text);
  if (/^[•▪■]/.test(b.text)) return false;
  // The last line of a paragraph is often short. Compare it with the lines after it.
  const right = Math.max(b.x1, next?.page === b.page ? next.x1 : 0) - b.x0;
  if (ended && starts && isProse(b) && a.x1 - Math.min(a.x0, a.page === b.page ? b.x0 : a.x0) < 0.85 * right) return false;
  if (/^(\(?\d{1,2}[.)]\s|[a-z][.)]\s)/.test(b.text) && ended) return false;

  if (a.page === b.page && b.y > a.y - 1 && Math.abs(a.x0 - b.x0) < 0.6 * (a.x1 - a.x0 + 50)) {
    if (b.y - a.y > (ended ? 1.25 : 1.7) * leading) return false;
    if (starts && indent(b, a) && (!next || next.page !== b.page || next.y < b.y || !(Math.abs(next.x0 - b.x0) < 1) || ended)) return !ended && !indentedAlone(b, next, style);
    return true;
  }
  // The next column or page. The paragraph goes on unless a new one clearly starts.
  if (!ended) return true;
  return !(starts && next !== undefined && indent(b, next));
}

const indentedAlone = (line: Line, next: Line | undefined, style: Style) => next !== undefined && next.y > line.y && line.x0 - next.x0 > 0.6 * style.size;

/**
 * Captions, tables, notes and headers are not part of the running text. Each goes to the
 * nearest break between paragraphs, so that nothing interrupts a sentence.
 */
function placeFloats(groups: Group[], lines: Line[], flow: Line[], usual: number | undefined): void {
  const floats = lines.filter((line) => !FLOW.has(line.label)).sort((a, b) => a.y - b.y || a.x0 - b.x0);
  const pending: Group[] = [];
  for (const line of floats) {
    const group = pending.find((other) => {
      const last = other.lines.at(-1)!;
      if (other.label !== line.label) return false;
      if (line.label !== "caption") return true;
      return isClose(last, line) && line.y > last.y && Math.min(last.x1, line.x1) > Math.max(last.x0, line.x0) && !/^(fig|table)/i.test(line.text);
    });
    if (group) group.lines.push(line);
    else pending.push({ label: line.label!, lines: [line] });
  }

  const gutter = findGutter(flow) ?? usual;
  for (const float of pending) {
    const first = float.lines[0]!;
    const x0 = Math.min(...float.lines.map((line) => line.x0));
    const x1 = Math.max(...float.lines.map((line) => line.x1));
    const spans = gutter === undefined || (x0 < gutter && x1 > gutter + 1);
    const column = flow.filter((line) => spans || (x1 <= gutter + 1 ? line.x0 < gutter : line.x0 >= gutter - 1));
    // A figure above all text belongs to the start of the page, whichever column its caption is in.
    const isFirst = float.label === "caption" && flow.length > 0 && flow.every((line) => line.y > float.lines.at(-1)!.y);
    // The first line of running text that comes after it.
    const next = isFirst ? flow[0] : column.find((line) => line.y > first.y) ?? (spans ? undefined : flow[flow.indexOf(column.at(-1)!) + 1]);
    insert(groups, float, next, flow, first.page);
  }
}

function insert(groups: Group[], float: Group, next: Line | undefined, flow: Line[], page: number): void {
  const last = flow.at(-1);
  if (!last) {
    const index = groups.findIndex((group) => group.lines[0]!.page > page);
    groups.splice(index < 0 ? groups.length : index, 0, float);
    return;
  }
  const holder = (line: Line) => groups.findIndex((group) => group.lines.includes(line));
  const endsHere = (index: number) => groups[index]!.lines.at(-1)!.page === page;
  let index = next ? holder(next) : holder(last) + 1;
  if (next && groups[index]!.lines[0] !== next) index += endsHere(index) ? 1 : 0;
  else if (!next && !endsHere(index - 1)) index--;
  // Several floats at the same break keep their order.
  while (index < groups.length && !FLOW.has(groups[index]!.label) && groups[index]!.label !== "body" && groups[index]!.lines[0]!.page === page) index++;
  groups.splice(index, 0, float);
}
