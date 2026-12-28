import type { Run } from "./letters";
import { wrapRuns } from "./letters";
import { C, PAGE, type R, type S, drawRows, strip } from "./look";
import { layPages } from "./pages";
import type { Paper } from "./pdfFile";

/** A letter has wider margins than the report. */
export const SIDE = 42;
export const WIDE = PAGE.width - SIDE * 2;

/** A page or two for one purpose: a letter to a party, a bank reconciliation. */
export function smallPaper({ title, author, note, sections, gap }: { title: string; author: string; /** At the foot of every page. */ note: string; sections: S[]; gap: number }): Paper {
  const { sheets } = layPages([{ sections, columns: 1, gap }]);
  const [foot, size] = [PAGE.height - 18, 7.6];
  return {
    title,
    author,
    pages: sheets.map((sheet, at) => (pen) => {
      sheet.forEach(({ y, rows }) => drawRows(pen, rows, SIDE, PAGE.top + y, WIDE));
      pen.text(note, SIDE, foot, size, { color: C.muted });
      if (sheets.length > 1) pen.text(`Page ${at + 1} of ${sheets.length}`, PAGE.width - SIDE, foot, size, { bold: true, color: C.text, to: "right" });
    }),
  };
}

/** Lines of a letter stand further apart than those of a table. */
const LINES = 1.38;
/** Running text, as wide as the paper unless said otherwise. */
export function paragraph(words: Run[], size: number, { width = WIDE, above = 0 }: { width?: number; above?: number } = {}): R {
  const lines = wrapRuns(words, size, width);
  return strip(above + lines.length * size * LINES, (pen, x, y) =>
    lines.forEach((line, i) => line.pieces.forEach((piece) => pen.text(piece.text, x + piece.x, y + above + size * (1 + i * LINES), size, { bold: piece.bold, color: piece.color ?? C.text })))
  );
}
