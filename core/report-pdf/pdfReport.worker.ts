/// <reference lib="webworker" />

import { breakWord } from "./pageFill";
import { Font, pdf } from "@react-pdf/renderer";
import { createElement, type ReactElement } from "react";
import { ReportConfig, ReportDocument } from "./ReportPDF";
import { resetPdfIndexPages } from "./pdfIndex";
import { reviveFyFromWorker } from "./serializeFy";

const ctx: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;

function postProgress(value: number, label: string) {
  ctx.postMessage({ type: "progress", value, label });
}

function registerFonts() {
  const origin = ctx.location.origin;
  Font.registerHyphenationCallback(breakWord);
  Font.register({
    family: "Roboto",
    fonts: [
      {
        src: `${origin}/font-Roboto/Roboto-Medium.ttf`,
        fontWeight: "normal",
      },
      {
        src: `${origin}/font-Roboto/Roboto-Black.ttf`,
        fontWeight: "bold",
      },
    ],
  });
}

ctx.onmessage = async (event: MessageEvent<{ fyJson: string; fileName: string; config: ReportConfig }>) => {
  try {
    postProgress(0.08, "Opening books...");
    registerFonts();
    postProgress(0.18, "Preparing report data...");

    const fy = reviveFyFromWorker(event.data.fyJson);
    postProgress(0.32, "Laying out statements...");

    resetPdfIndexPages();
    const document = createElement(ReportDocument, {
      fy,
      config: event.data.config,
    }) as ReactElement;
    postProgress(0.48, "Rendering PDF...");

    let pulse = 0.48;
    const timer = ctx.setInterval(() => {
      pulse = Math.min(0.9, pulse + 0.03);
      postProgress(pulse, "Rendering PDF...");
    }, 250);

    // Pass 1 notes the page of every section; pass 2 prints those numbers in Contents.
    await pdf(document as Parameters<typeof pdf>[0]).toBlob();
    const blob = await pdf(document as Parameters<typeof pdf>[0]).toBlob();
    ctx.clearInterval(timer);
    postProgress(0.96, "Packaging download...");

    const buffer = await blob.arrayBuffer();
    ctx.postMessage(
      {
        type: "done",
        buffer,
        fileName: event.data.fileName,
      },
      [buffer]
    );
  } catch (error) {
    ctx.postMessage({
      type: "error",
      message:
        error instanceof Error
          ? error.message
          : "The PDF could not be created.",
    });
  }
};

export {};
