/** A word as black and white points: what is set is painted. */
export type Stencil = { bits: Uint8Array; width: number; height: number; /** Points to one size of letters. */ em: number; /** How far the line the letters stand on is from the top. */ up: number; /** From the left edge to where they begin. */ before: number };

const EM = 80;
const EDGE = 6;

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
function canvasHere(): { canvas: HTMLCanvasElement | OffscreenCanvas; context: Context } | null {
  const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(8, 8) : typeof document !== "undefined" ? document.createElement("canvas") : null;
  const context = canvas?.getContext("2d", { willReadFrequently: true }) as Context | null | undefined;
  return canvas && context ? { canvas, context } : null;
}
const font = (bold: boolean) => `${bold ? 700 : 500} ${EM}px "Nirmala UI", "Noto Sans Devanagari", "Kohinoor Devanagari", sans-serif`;
/** With what reaches over the end of the word. */
const wide = (size: TextMetrics) => Math.max(size.width, size.actualBoundingBoxRight);

/** Kept, as every word of a report is measured with it. */
let measure: ReturnType<typeof canvasHere> | undefined;
/** How wide the device writes a word, as part of the size. Null where it cannot be asked. */
export function deviceWidth(word: string, bold: boolean): number | null {
  if (measure === undefined) measure = canvasHere();
  if (!measure) return null;
  measure.context.font = font(bold);
  return wide(measure.context.measureText(word)) / EM;
}

/**
 * A word in Hindi or other letters that the PDF's own files do not have, drawn
 * with the letters of the device. Null where the device cannot draw here.
 */
export function stencilOf(word: string, bold: boolean): Stencil | null {
  const made = canvasHere();
  if (!made) return null;
  const { canvas, context } = made;
  context.font = font(bold);
  const size = context.measureText(word);
  const up = Math.ceil(size.actualBoundingBoxAscent) + EDGE;
  const width = Math.ceil(wide(size)) + EDGE * 2;
  const height = up + Math.ceil(size.actualBoundingBoxDescent) + EDGE;
  if (!(width > 0 && height > 0 && width < 16000)) return null;
  canvas.width = width;
  canvas.height = height;
  // A new size makes it forget the letters.
  context.font = font(bold);
  context.fillText(word, EDGE, up);
  const { data } = context.getImageData(0, 0, width, height);
  const row = Math.ceil(width / 8);
  const bits = new Uint8Array(row * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) if (data[(y * width + x) * 4 + 3] > 127) bits[y * row + (x >> 3)] |= 128 >> (x & 7);
  }
  return { bits, width, height, em: EM, up, before: EDGE };
}
