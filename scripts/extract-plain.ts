import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

/** The baseline: the text of each page exactly as PDF.js returns it, with no cleaning. */
export async function extractPlain(file: string, pages: number[]): Promise<Map<number, string>> {
  const task = getDocument({ data: new Uint8Array(await readFile(file)), verbosity: 0 });
  const pdf = await task.promise;
  const result = new Map<number, string>();
  for (const number of pages) {
    const content = await (await pdf.getPage(number)).getTextContent();
    result.set(
      number,
      content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""),
    );
  }
  await task.destroy();
  return result;
}
