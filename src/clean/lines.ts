import type { Label, PageContent, PageItem } from "./types.ts";

export interface Run extends PageItem {
  /** Small and above the line, such as a footnote number. */
  raised: boolean;
}

/** Text on one line without a wide gap. A table row is several lines side by side. */
export interface Line {
  page: number;
  runs: Run[];
  x0: number;
  x1: number;
  y: number;
  size: number;
  font: string;
  text: string;
  label: Label | undefined;
}

/** A gap wider than this, in letter heights, starts a new line. The space between columns is wider. */
const MAX_GAP = 1.25;

export function buildLines(page: PageContent): Line[] {
  const groups: PageItem[][] = [];
  for (const item of page.items) {
    const current = groups.at(-1);
    if (current && !item.rotated && !current[0]!.rotated && follows(current, item)) current.push(item);
    else groups.push([item]);
  }

  // Some files store one line in several parts that do not follow each other.
  let lines = groups.map((items) => toLine(page.number, items));
  for (let i = 0; i < lines.length; i++) {
    const a = lines[i]!;
    if (a.runs[0]!.rotated) continue;
    const j = lines.findIndex((b, k) => k !== i && !b.runs[0]!.rotated && continues(a, b));
    if (j < 0) continue;
    const merged = toLine(page.number, [...a.runs, ...lines[j]!.runs]);
    lines = lines.filter((_, k) => k !== i && k !== j);
    lines.splice(Math.min(i, j), 0, merged);
    i = Math.max(-1, Math.min(i, j) - 1);
  }
  return joinMarkers(page.number, lines);
}

const MARKER = /^([•▪■–]|\(?(\d{1,3}|[a-z]|[ivx]{1,4})[.)]|\d{1,2}(\.\d{1,2})*)$/i;

/** Numbers and bullets often stand well apart from the heading or list item they belong to. */
function joinMarkers(page: number, lines: Line[]): Line[] {
  const result = [...lines];
  for (const marker of lines) {
    if (!MARKER.test(marker.text)) continue;
    const next = result
      .filter((line) => line !== marker && Math.abs(line.y - marker.y) < 0.15 * marker.size && line.x0 > marker.x1)
      .sort((a, b) => a.x0 - b.x0)[0];
    if (!next || Math.abs(next.size - marker.size) > 0.3 || next.x0 - marker.x1 > 3 * marker.size || !/^["“‘(]?\p{L}{2}|^\p{Lu}/u.test(next.text)) continue;
    // More text close by on either side makes it a table row.
    const isCloseBy = (line: Line) => (line.x0 > next.x1 ? line.x0 - next.x1 < 4 * marker.size : marker.x0 - line.x1 < 15 * marker.size && line.x1 <= marker.x0);
    if (result.some((line) => line !== next && line !== marker && Math.abs(line.y - marker.y) < 1 && isCloseBy(line))) continue;
    result.splice(result.indexOf(next), 1, toLine(page, [...marker.runs, ...next.runs]));
    result.splice(result.indexOf(marker), 1);
  }
  return result;
}

function follows(items: PageItem[], next: PageItem): boolean {
  const last = items.at(-1)!;
  const main = items.reduce((a, b) => (b.size > a.size ? b : a));
  const size = Math.max(main.size, next.size);
  const gap = next.x - (last.x + last.width);
  if (gap < -0.6 * size || gap > MAX_GAP * size) return false;
  const shift = Math.abs(next.y - main.y);
  // Small letters above or below the line belong to it.
  return shift <= 0.15 * size || (shift <= 0.6 * size && Math.min(main.size, next.size) < 0.85 * size) || Math.abs(next.y - last.y) < 0.1 * size;
}

function continues(a: Line, b: Line): boolean {
  const size = Math.max(a.size, b.size);
  const gap = b.x0 - a.x1;
  const shift = Math.abs(a.y - b.y);
  if (gap < -0.3 * size) return false;
  if (shift <= 0.15 * size) return gap <= MAX_GAP * size;
  return shift <= 0.6 * size && Math.min(a.size, b.size) < 0.85 * size && gap <= 0.4 * size;
}

/** One line from several parts that stand next to each other. */
export function mergeLines(lines: Line[]): Line {
  return toLine(lines[0]!.page, [...lines].sort((a, b) => a.x0 - b.x0).flatMap((line) => line.runs));
}

function toLine(page: number, items: PageItem[]): Line {
  const weights = new Map<string, number>();
  for (const item of items) {
    const key = `${item.size.toFixed(1)} ${item.y.toFixed(1)}`;
    weights.set(key, (weights.get(key) ?? 0) + item.text.trim().length * item.size);
  }
  const [size = 0, y = 0] = [...weights].reduce((a, b) => (b[1] > a[1] ? b : a))[0].split(" ").map(Number);
  const runs = items.map((item) => ({ ...item, raised: item.size < 0.9 * size && item.y < y - 0.12 * size }));
  return {
    page,
    runs,
    x0: Math.min(...items.map((item) => item.x)),
    x1: Math.max(...items.map((item) => item.x + item.width)),
    y,
    size,
    font: mostCommon(runs.filter((run) => !run.raised), (run) => run.font),
    text: joinRuns(runs),
    label: undefined,
  };
}

/** True if there is a visible space between two neighbours on a line. */
export function hasSpace(a: PageItem, b: PageItem): boolean {
  if (b.spaceBefore || /\s$/.test(a.text) || /^\s/.test(b.text)) return true;
  return b.x - (a.x + a.width) > 0.12 * Math.min(a.size, b.size);
}

function joinRuns(runs: Run[]): string {
  let text = "";
  for (const [i, run] of runs.entries()) {
    if (i > 0 && hasSpace(runs[i - 1]!, run)) text += " ";
    text += run.text;
  }
  return text.replace(/\s+/g, " ").trim();
}

/** The value that covers the most letters. */
export function mostCommon<T extends { text: string }>(parts: T[], key: (part: T) => string): string {
  const counts = new Map<string, number>();
  for (const part of parts) counts.set(key(part), (counts.get(key(part)) ?? 0) + part.text.length);
  return [...counts].reduce((a, b) => (b[1] > a[1] ? b : a), ["", 0])[0];
}
