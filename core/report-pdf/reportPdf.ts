import type { FullFY, ReportConfig } from "./config";
import { serializeFyForWorker } from "./serializeFy";

export type MadePdf = { blob: Blob; pages: number };
export type ReportMessage = ({ type: "done" } & MadePdf) | { type: "not-here" } | { type: "error"; message: string };

/** The report as a PDF, made beside the app, which goes on meanwhile. `stop` gives it up. */
export function reportPdf(fy: FullFY, config: ReportConfig): { made: Promise<MadePdf>; stop: () => void } {
  const worker = new Worker(new URL("./pdfReport.worker.ts", import.meta.url));
  const made = new Promise<MadePdf>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<ReportMessage>) => {
      worker.terminate();
      if (data.type === "done") resolve(data);
      else if (data.type === "error") reject(new Error(data.message));
      else void makeHere(fy, config).then(resolve, reject);
    };
    worker.onerror = (event) => {
      console.error("PDF worker error", event.message, event.filename, event.lineno);
      event.preventDefault();
      worker.terminate();
      reject(new Error("The PDF could not be made. If the app was just updated, reload the page and try again."));
    };
  });
  worker.postMessage({ fyJson: serializeFyForWorker(fy), config });
  return { made, stop: () => worker.terminate() };
}

async function makeHere(fy: FullFY, config: ReportConfig): Promise<MadePdf> {
  const [{ makeReport }, { paperBlob }] = await Promise.all([import("./report"), import("./pdfFile")]);
  const paper = makeReport(fy, config);
  return { blob: await paperBlob(paper), pages: paper.pages.length };
}
