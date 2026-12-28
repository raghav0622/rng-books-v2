import type { Paper } from "./pdfFile";

/** A PDF of a page or two, made here and now; the large report has a worker of its own. */
export async function makePdf(name: string, build: () => Promise<Paper>): Promise<File> {
  const [{ paperBlob }, paper] = await Promise.all([import("./pdfFile"), build()]);
  return new File([await paperBlob(paper)], `${name.replace(/[\\/:*?"<>|]+/g, " ").trim()}.pdf`, { type: "application/pdf" });
}

export async function savePdf(file: File) {
  const saver = await import("file-saver");
  const saveAs = (saver as { saveAs?: typeof import("file-saver").saveAs }).saveAs ?? saver.default.saveAs;
  saveAs(file, file.name);
}
