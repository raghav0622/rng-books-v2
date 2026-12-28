/** A piece of text on a page: `x` its left edge, `y` its foot from the top, `w` its width. A space at its ends is kept. */
export type Piece = { text: string; x: number; y: number; w: number; size: number };
export type PdfPage = { width: number; pieces: Piece[] };

/** The part of pdf.js that is used (see scripts/copy-readers.js). */
export type PdfReader = {
  getDocument(options: Record<string, unknown>): {
    promise: Promise<{
      numPages: number;
      getPage(number: number): Promise<{
        getViewport(options: { scale: number }): { width: number; transform: number[] };
        getTextContent(): Promise<{ items: { str?: string; transform: number[]; width: number }[] }>;
      }>;
    }>;
    destroy(): Promise<void>;
  };
};

/** The bank locked the file. `wrong`: a password was given, but not the right one. */
export class PasswordNeeded extends Error {
  constructor(public wrong: boolean) {
    super(wrong ? "That password does not open this PDF." : "This PDF has a password.");
    this.name = "PasswordNeeded";
  }
}

/** Every piece of text with its place, page by page. */
export async function pdfPages(reader: PdfReader, buffer: ArrayBuffer, password?: string): Promise<PdfPage[]> {
  // The reader keeps what it is given: a copy lets the same file be tried again.
  const task = reader.getDocument({ data: new Uint8Array(buffer.slice(0)), password, isEvalSupported: false, verbosity: 0 });
  try {
    const file = await task.promise;
    const pages: PdfPage[] = [];
    for (let number = 1; number <= file.numPages; number += 1) {
      const page = await file.getPage(number);
      const view = page.getViewport({ scale: 1 });
      const [a, b, c, d, e, f] = view.transform;
      const { items } = await page.getTextContent();
      const pieces: Piece[] = [];
      items.forEach((item) => {
        const text = item.str?.replace(/\s+/g, " ") ?? "";
        const [m, n, o, p, x, y] = item.transform;
        const slant = b * m + d * n;
        // Turned text is a watermark, not a line of the statement.
        if (!text.trim() || Math.abs(slant) > 0.1 * Math.abs(a * m + c * n)) return;
        pieces.push({
          text,
          x: a * x + c * y + e,
          y: b * x + d * y + f,
          w: item.width,
          size: Math.hypot(a * o + c * p, b * o + d * p) || 8,
        });
      });
      pages.push({ width: view.width, pieces });
    }
    return pages;
  } catch (error) {
    const { name, code } = error as { name?: string; code?: number };
    if (name === "PasswordException") throw new PasswordNeeded(code === 2);
    throw new Error("This PDF could not be read. Download the statement from the bank again, or as Excel or CSV.");
  } finally {
    await task.destroy().catch(() => undefined);
  }
}
