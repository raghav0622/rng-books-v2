/** All corners alike, or top left, top right, bottom right, bottom left. */
export type Corners = number | readonly [number, number, number, number];
export type Look = { bold?: boolean; color?: string; /** The words end at `x`, or stand around it. */ to?: "right" | "middle" };
export type BoxLook = { fill?: string; edge?: string; thick?: number; round?: Corners };

/**
 * What the pages are drawn with, in points from the top left corner of the
 * page. The report only knows this; core/report-pdf/pdfFile.ts makes a PDF of it.
 */
export interface Pen {
  /** `base` is the line the letters stand on. */
  text(words: string, x: number, base: number, size: number, look?: Look): void;
  box(x: number, y: number, w: number, h: number, look: BoxLook): void;
  line(x1: number, y1: number, x2: number, y2: number, color: string, thick: number): void;
  /** Nothing that `inside` draws goes over the edge of this box. */
  within(x: number, y: number, w: number, h: number, round: Corners, inside: () => void): void;
  /** A press here leads to the mark with this id. */
  link(x: number, y: number, w: number, h: number, to: string): void;
}

/** Draws one strip, with its top left corner here and as wide as what it stands in. */
export type Draw = (pen: Pen, x: number, y: number, width: number) => void;
