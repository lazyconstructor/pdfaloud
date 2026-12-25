import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { clean } from "../src/clean/clean.ts";
import { readingText } from "../src/clean/reading-text.ts";
import type { CleanDocument } from "../src/clean/types.ts";
import { readPages } from "../src/pdf/read-pages.ts";

async function withPdf<T>(file: string, use: (pdf: Awaited<ReturnType<typeof getDocument>["promise"]>) => Promise<T>): Promise<T> {
  const task = getDocument({ data: new Uint8Array(await readFile(file)), verbosity: 0 });
  try {
    return await use(await task.promise);
  } finally {
    await task.destroy();
  }
}

/** The baseline: the text of each page exactly as PDF.js returns it, with no cleaning. */
export function extractPlain(file: string, pages: number[]): Promise<Map<number, string>> {
  return withPdf(file, async (pdf) => {
    const result = new Map<number, string>();
    for (const number of pages) {
      const content = await (await pdf.getPage(number)).getTextContent();
      result.set(
        number,
        content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""),
      );
    }
    return result;
  });
}

export const extractClean = (file: string): Promise<CleanDocument> => withPdf(file, async (pdf) => clean(await readPages(pdf)));

/** The cleaner sees the whole document, because headers only show up as repeats across pages. */
export async function extractReadingText(file: string, pages: number[]): Promise<Map<number, string>> {
  const document = await extractClean(file);
  return new Map(pages.map((page) => [page, readingText(document, { page })]));
}
