import type { Line } from "./lines.ts";
import { isBodySize, isProse, type Style } from "./style.ts";
import type { PageContent } from "./types.ts";

/** Share of the page height at the top and bottom where headers and footers can be. */
const MARGIN = 0.12;

const CAPTION = /^(fig(ure)?|table)\b/i;
const NUMBER = /^[^\p{L}\d]*(\d{1,5}|[ivxl]{1,6})[^\p{L}\d]*$/iu;

/** Labels page numbers, and text that comes back in the margin of several pages. */
export function labelHeaders(pages: PageContent[], linesByPage: Line[][], style: Style): void {
  const inMargin = (line: Line, page: PageContent) => line.y < MARGIN * page.height || line.y > (1 - MARGIN) * page.height;
  // "Page 3 of 12" and "Page 4 of 12" count as the same text.
  const key = (line: Line) => line.text.toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, "");
  const seen = new Map<string, { page: number; y: number }[]>();
  const candidates: { line: Line; page: PageContent }[] = [];

  for (const [i, page] of pages.entries()) {
    for (const line of linesByPage[i]!) {
      if (line.runs[0]!.rotated || !inMargin(line, page) || CAPTION.test(line.text)) continue;
      candidates.push({ line, page });
      const places = seen.get(key(line)) ?? [];
      places.push({ page: page.number, y: line.y });
      seen.set(key(line), places);
    }
  }

  const repeats = (line: Line) => seen.get(key(line))!.some((place) => place.page !== line.page && Math.abs(place.y - line.y) < 4);
  const heights = candidates.filter(({ line }) => repeats(line)).map(({ line }) => line.y);
  // Section names change from page to page, but stay at the height of the other headers.
  const isUsualHeight = (y: number) => heights.filter((height) => Math.abs(height - y) < 2).length >= Math.max(3, pages.length / 4);

  // A column can start at the height of the header on another page. Go by size and not by
  // font, because a file can hold several copies of the same font.
  const isText = (line: Line) => !repeats(line) && isBodySize(line, style) && isProse(line) && line.x1 - line.x0 > 15 * style.size;

  // Work inwards from each edge and stop at the first text that is not a header. A repeated
  // heading such as "Learning objectives" below a section title is part of the text.
  for (const page of pages) {
    const own = candidates.filter((candidate) => candidate.page === page).map(({ line }) => line);
    for (const side of ["top", "bottom"] as const) {
      const lines = own.filter((line) => (side === "top") === line.y < page.height / 2).sort((a, b) => (side === "top" ? a.y - b.y : b.y - a.y));
      while (lines.length > 0) {
        const row = lines.filter((line) => Math.abs(line.y - lines[0]!.y) < 2);
        lines.splice(0, row.length);
        if (row.every(isText)) break;
        if (!row.some(repeats) && !isUsualHeight(row[0]!.y) && !(row.length === 1 && NUMBER.test(row[0]!.text))) break;
        for (const line of row) if (!isText(line)) line.label = NUMBER.test(line.text) ? "pageNumber" : "header";
      }
    }
  }

  for (const [i, page] of pages.entries()) {
    for (const line of linesByPage[i]!) {
      // Sideways text at the edge, such as an archive's stamp.
      if (line.runs[0]!.rotated && (line.x0 < 0.08 * page.width || line.x0 > 0.92 * page.width)) line.label ??= "header";
    }
  }
}
