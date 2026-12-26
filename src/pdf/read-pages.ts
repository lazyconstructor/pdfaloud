import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PageContent } from "../clean/types.ts";

/** Reads the text of every page with its position, size and font. Works in the browser and in Node. */
export async function readPages(pdf: PDFDocumentProxy, onPage?: (number: number) => void): Promise<PageContent[]> {
  const pages: PageContent[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    onPage?.(number);
    const page = await pdf.getPage(number);
    const [left = 0, bottom = 0, right = 0, top = 0] = page.view;
    const content = await page.getTextContent();
    let spaceBefore = false;
    pages.push({
      number,
      width: right - left,
      height: top - bottom,
      items: content.items.flatMap((item) => {
        if (!("str" in item)) return [];
        if (item.str.trim() === "") {
          spaceBefore ||= item.str !== "";
          return [];
        }
        const [a, b, c, d, x, y] = item.transform as [number, number, number, number, number, number];
        const space = spaceBefore;
        spaceBefore = false;
        return {
          text: item.str,
          spaceBefore: space,
          x: x - left,
          // PDF measures up from the bottom. Everything here measures down from the top.
          y: top - y,
          width: item.width,
          size: Math.hypot(c, d),
          font: item.fontName,
          rotated: Math.abs(b) > Math.abs(a) * 0.1,
        };
      }),
    });
    page.cleanup();
  }
  return pages;
}
