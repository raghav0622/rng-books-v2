import { firstSign, isRupeeSign } from "./rupeeSign";

/** A line of text in a picture, with its place in it. */
export type PictureLine = { text: string; x: number; y: number; w: number; h: number };

type Box = { x0: number; y0: number; x1: number; y1: number };
type Word = { text: string; bbox: Box };
type Line = { text: string; bbox: Box; words: Word[] };
type Reader = {
  recognize(picture: HTMLCanvasElement, options: object, output: object): Promise<{ data: { text: string; blocks: { paragraphs: { lines: Line[] }[] }[] | null } }>;
  setParameters(parameters: object): Promise<unknown>;
  terminate(): Promise<unknown>;
};

const HOME = process.env.NEXT_PUBLIC_TEXT_READER;
/** Text of a phone's screen is large enough at this width, and four times faster to read than in full. */
const WIDTH = 720;
/** It takes much memory, so it does not stay for long. */
const KEEP = 45_000;

let ready: Promise<Reader> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Tesseract from the app's own files (scripts/copy-readers.js): the picture does not leave this device. */
async function start(): Promise<Reader> {
  const made = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${HOME}/reader.js`);
  return (made.createWorker ?? made.default.createWorker)("eng", 1, {
    workerPath: `${HOME}/worker.js`,
    corePath: `${HOME}/engine.js`,
    langPath: `${window.location.origin}${HOME}`,
    workerBlobURL: false,
    cacheMethod: "none",
  });
}

async function draw(file: File): Promise<HTMLCanvasElement | null> {
  const picture = await createImageBitmap(file);
  const { width, height } = picture;
  // A photo from the camera is a paper bill, and takes a phone very long.
  const camera = Math.max(width, height) >= 2400 && Math.max(width, height) < 1.9 * Math.min(width, height);
  if (camera || Math.min(width, height) < 80) {
    picture.close();
    return null;
  }
  const scale = Math.min(1.5, WIDTH / width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas;
}

/** Text anywhere on a screen, not the columns of a page. */
const SCREEN = { tessedit_pageseg_mode: "11", tessedit_char_whitelist: "" };
/** One line of digits. */
const DIGITS = { tessedit_pageseg_mode: "7", tessedit_char_whitelist: "0123456789,." };

/** A word as ink on paper, whatever the colours are. */
function inkOf(pen: CanvasRenderingContext2D, { bbox }: Word) {
  const x = Math.max(0, bbox.x0 - 2);
  const width = Math.min(pen.canvas.width, bbox.x1 + 2) - x;
  const height = bbox.y1 - bbox.y0;
  if (width < 5 || height < 8) return null;
  const { data } = pen.getImageData(x, bbox.y0, width, height);
  const light = Array.from({ length: width * height }, (_, i) => 0.3 * data[4 * i] + 0.6 * data[4 * i + 1] + 0.1 * data[4 * i + 2]);
  // The paper is what stands left of the word.
  const left = light.filter((_, i) => i % width === 0);
  const paper = [...left].sort((a, b) => a - b)[Math.floor(height / 2)];
  const most = light.reduce((max, value) => Math.max(max, Math.abs(value - paper)), 0);
  if (most < 40) return null;
  const at = left.indexOf(paper) * width * 4;
  return { x, width, height, ink: light.map((value) => Math.abs(value - paper) / most), colour: `rgb(${data[at]},${data[at + 1]},${data[at + 2]})` };
}

/** An amount that begins with "₹" is read again without it; any other word stays as it was read. */
async function amountOf(reader: Reader, pen: CanvasRenderingContext2D, word: Word): Promise<string> {
  if (!/^(\D?[\d,]*\d(\.\d{1,2})?|.)$/.test(word.text)) return word.text;
  const place = inkOf(pen, word);
  const first = place && firstSign(place);
  if (!first || !isRupeeSign(first.sign)) return word.text;
  // "₹" alone, with the amount as a word of its own after it.
  if (place.width - first.sign.width < 0.35 * place.height) return "₹";
  const { x, width, height, colour } = place;
  const alone = document.createElement("canvas");
  alone.width = width;
  alone.height = height;
  const wipe = alone.getContext("2d")!;
  wipe.drawImage(pen.canvas, x, word.bbox.y0, width, height, 0, 0, width, height);
  wipe.fillStyle = colour;
  // Its soft edge goes too.
  first.own.forEach((dot, at) => dot && wipe.fillRect((at % width) - 1, Math.floor(at / width) - 1, 3, 3));
  /** The digits, drawn `size` high. */
  const digitsAt = async (size: number) => {
    const piece = document.createElement("canvas");
    piece.width = Math.round((width * size) / height) + size;
    piece.height = 2 * size;
    const own = piece.getContext("2d")!;
    own.fillStyle = colour;
    own.fillRect(0, 0, piece.width, piece.height);
    own.imageSmoothingQuality = "high";
    own.drawImage(alone, size / 2, size / 2, piece.width - size, size);
    await reader.setParameters(DIGITS);
    const text = (await reader.recognize(piece, {}, { text: true })).data.text.replace(/\s/g, "");
    return /^\d[\d,]*(\.\d{1,2})?$/.test(text) ? text : null;
  };
  // Money: two readings have to agree, or the amount is left to the person.
  const once = await digitsAt(40);
  if (once && word.text.endsWith(once)) return `₹${once}`;
  const again = await digitsAt(28);
  return again && (again === once || word.text.endsWith(again)) ? `₹${again}` : word.text;
}

/** The text of a screenshot, top to bottom. Empty for a photo from the camera. */
export async function readPicture(file: File): Promise<PictureLine[]> {
  const canvas = await draw(file);
  if (!canvas) return [];
  clearTimeout(timer);
  ready ??= start();
  try {
    const reader = await ready;
    await reader.setParameters(SCREEN);
    const { data } = await reader.recognize(canvas, {}, { blocks: true });
    const pen = canvas.getContext("2d")!;
    const lines: PictureLine[] = [];
    for (const { words, bbox } of (data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap((part) => part.lines))) {
      const texts: string[] = [];
      for (const word of words) texts.push(await amountOf(reader, pen, word));
      const text = texts.join(" ").trim();
      if (text) lines.push({ text, x: bbox.x0, y: bbox.y0, w: bbox.x1 - bbox.x0, h: bbox.y1 - bbox.y0 });
    }
    return lines.sort((a, b) => a.y - b.y || a.x - b.x);
  } catch (error) {
    // Next time from the start.
    const old = ready;
    ready = null;
    void old?.then((reader) => reader.terminate()).catch(() => undefined);
    throw error;
  } finally {
    timer = setTimeout(() => {
      const old = ready;
      ready = null;
      void old?.then((reader) => reader.terminate()).catch(() => undefined);
    }, KEEP);
  }
}
