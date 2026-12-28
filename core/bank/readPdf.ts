import { pdfRows } from "./pdfRows";
import { PdfReader, pdfPages } from "./pdfText";

let ready: Promise<PdfReader> | null = null;

/** pdf.js from the app's own files (scripts/copy-readers.js), fetched when first needed. */
const loadReader = () =>
  (ready ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${process.env.NEXT_PUBLIC_PDF_READER}/pdf.js`)
    .then((reader) => {
      reader.GlobalWorkerOptions.workerSrc = `${process.env.NEXT_PUBLIC_PDF_READER}/pdf.worker.js`;
      return reader as PdfReader;
    })
    .catch(() => {
      ready = null;
      throw new Error("The PDF reader could not be loaded. Check the internet and try again; after the first time it works without.");
    }));

/** The table of a PDF statement as rows of cells. Throws PasswordNeeded for a locked file. */
export const readPdf = async (buffer: ArrayBuffer, password?: string) => pdfRows(await pdfPages(await loadReader(), buffer, password));
