/// <reference lib="webworker" />

import type { ReportConfig } from "./config";
import { KNOWN } from "./letters";
import { paperBlob } from "./pdfFile";
import { makeReport } from "./report";
import type { ReportMessage } from "./reportPdf";
import { reviveFyFromWorker } from "./serializeFy";

const here = self as unknown as DedicatedWorkerGlobalScope;
const say = (message: ReportMessage) => here.postMessage(message);

here.onmessage = async ({ data }: MessageEvent<{ fyJson: string; config: ReportConfig }>) => {
  try {
    const fy = reviveFyFromWorker(data.fyJson);
    // Hindi is drawn with the device's letters, which older iPhones cannot do in here.
    if (typeof OffscreenCanvas === "undefined" && !KNOWN.test(data.fyJson)) return say({ type: "not-here" });
    const paper = makeReport(fy, data.config);
    say({ type: "done", blob: await paperBlob(paper), pages: paper.pages.length });
  } catch (error) {
    say({ type: "error", message: error instanceof Error ? error.message : "The PDF could not be made." });
  }
};
