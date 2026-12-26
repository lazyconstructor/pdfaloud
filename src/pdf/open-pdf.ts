import { getDocument, PDFWorker, type PDFDocumentProxy } from "pdfjs-dist";
import files from "virtual:pdf-files";
import PdfJsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?worker&inline";
import { unpack } from "../unpack.ts";

/** Gives PDF.js its own fonts and decoders from inside the page. */
class EmbeddedFiles {
  async fetch({ filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const packed = files[filename];
    if (!packed) throw new Error(`${filename} is not part of the app.`);
    return new Uint8Array(await unpack(packed));
  }
}

let worker: PDFWorker | undefined;

export async function openPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  worker ??= new PDFWorker({ port: new PdfJsWorker() as unknown as null });
  return getDocument({
    data: new Uint8Array(data),
    worker,
    BinaryDataFactory: EmbeddedFiles,
    useWorkerFetch: false,
    verbosity: 0,
  }).promise;
}
