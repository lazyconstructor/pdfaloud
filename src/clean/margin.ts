import { mergeLines, type Line } from "./lines.ts";
import { isBodySize, isProse, type Style } from "./style.ts";

interface Range {
  x0: number;
  x1: number;
}

/**
 * Labels notes, glossaries and captions that stand in the margin, next to the text.
 * Only where the document never has running text: a narrow second column is not a margin.
 */
export function labelMargins(byPage: Line[][], style: Style, isCaption: (line: Line) => boolean): void {
  const isText = (line: Line) => !line.label && !line.runs[0]!.rotated && isBodySize(line, style) && isProse(line);
  const text = byPage.map((lines) => lines.filter(isText));

  for (const [i, lines] of byPage.entries()) {
    const main = extent(text[i]!, style);
    if (!main) continue;
    for (const side of ["left", "right"] as const) {
      const outside = lines.filter(
        (line) => !line.label && !line.runs[0]!.rotated && (side === "right" ? line.x0 > main.x1 + 0.3 * style.size : line.x1 < main.x0 - 0.3 * style.size),
      );
      const notes = outside.filter((line) => line.size < 0.95 * style.size);
      if (notes.length < 2 || !notes.some(isProse) || notes.length < 0.8 * outside.length) continue;
      const strip = { x0: Math.min(...notes.map((line) => line.x0)), x1: Math.max(...notes.map((line) => line.x1)) };
      if (strip.x1 - strip.x0 > 0.6 * (main.x1 - main.x0)) continue;
      // Running text in the same place on other pages makes it a column.
      const inStrip = text.flat().filter((line) => line.x0 > strip.x0 - 2 * style.size && line.x1 < strip.x1 + 2 * style.size).length;
      if (inStrip > 0.02 * text.flat().length) continue;
      for (const block of toBlocks(notes)) {
        const label = block.some((line) => line.y < block[0]!.y + 2 && isCaption(line)) ? "caption" : "footnote";
        const rows: Line[][] = [];
        for (const line of block) {
          if (rows.at(-1) && Math.abs(rows.at(-1)![0]!.y - line.y) <= 3) rows.at(-1)!.push(line);
          else rows.push([line]);
        }
        // Wide gaps in narrow lines, as in "Figure 6:   In a", must not take a line apart.
        for (const row of rows) {
          const merged = row.length > 1 ? mergeLines(row) : row[0]!;
          merged.label = label;
          if (merged !== row[0]) lines.splice(lines.indexOf(row[0]!), 1, merged);
          for (const line of row.slice(1)) lines.splice(lines.indexOf(line), 1);
        }
      }
    }
  }
}

/** Where the running text of a page is, without the few lines that stick out. */
function extent(text: Line[], style: Style): Range | undefined {
  if (text.length < 5) return;
  const sorted = (values: number[]) => values.sort((a, b) => a - b);
  const left = sorted(text.map((line) => line.x0));
  const right = sorted(text.map((line) => line.x1));
  const cut = Math.floor(text.length * 0.05);
  const range = { x0: left[cut]!, x1: right[right.length - 1 - cut]! };
  return range.x1 - range.x0 > 15 * style.size ? range : undefined;
}

/** Splits a strip of margin into notes: at a gap, a raised number or a new caption. */
function toBlocks(lines: Line[]): Line[][] {
  const blocks: Line[][] = [];
  for (const line of [...lines].sort((a, b) => (Math.abs(a.y - b.y) > 3 ? a.y - b.y : a.x0 - b.x0))) {
    const current = blocks.at(-1);
    const last = current?.at(-1);
    const starts = line.runs[0]!.raised || /^\d{1,2}$/.test(line.text) || /^(fig|table)/i.test(line.text);
    if (!last || (line.y - last.y > 1.8 * Math.max(line.size, last.size)) || (starts && line.y - last.y > 3)) blocks.push([line]);
    else current!.push(line);
  }
  return blocks;
}
