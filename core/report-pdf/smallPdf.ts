import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";

/** A PDF of a page or two, made here and now; the large report has a worker of its own. */
export async function makePdf(name: string, build: () => Promise<ReactElement<DocumentProps>>): Promise<File> {
  const [{ Font, pdf }, { breakWord }, page] = await Promise.all([import("@react-pdf/renderer"), import("./pageFill"), build()]);
  Font.registerHyphenationCallback(breakWord);
  Font.register({
    family: "Roboto",
    fonts: [
      { src: `${window.location.origin}/font-Roboto/Roboto-Medium.ttf`, fontWeight: "normal" },
      { src: `${window.location.origin}/font-Roboto/Roboto-Black.ttf`, fontWeight: "bold" },
    ],
  });
  return new File([await pdf(page).toBlob()], `${name.replace(/[\\/:*?"<>|]+/g, " ").trim()}.pdf`, { type: "application/pdf" });
}

export async function savePdf(file: File) {
  const saver = await import("file-saver");
  const saveAs = (saver as { saveAs?: typeof import("file-saver").saveAs }).saveAs ?? saver.default.saveAs;
  saveAs(file, file.name);
}
