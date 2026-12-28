import { type Run, type TextLine, shorten, textWidth, wrapRuns } from "./letters";
import { C, LEADING, SIZE, SMALL, putLines, rowHeight } from "./look";
import type { Pen } from "./pen";

/** How large the words of a table are, and its small print. */
export type Sizes = { size: number; small: number };
/** A long list a little smaller than usual can save a page. */
export const sizesOf = (scale: number): Sizes => ({ size: SIZE * scale, small: SMALL * scale });

export type EntryText = { main: TextLine[]; note: TextLine[]; height: number };

type Room = {
  /** How wide the words may be. */
  room: number;
  /** The narration's own lines may be wider: nothing stands beside them. */
  below?: number;
  /** It takes no more lines than this. */
  most?: number;
};

/** What an entry says: the books, then its narration. On one line if that goes, else the narration has its own under it. */
export function entryText(words: Run[], narration: string, { size, small }: Sizes, { room, below = room, most = Infinity }: Room): EntryText {
  const color = C.text;
  const whole = wrapRuns(narration ? [...words, { text: " · " + narration, color }] : words, size, room);
  if (!narration || whole.length < 2) return { main: whole, note: [], height: rowHeight(whole.length, size) };
  const main = wrapRuns(words, size, room);
  let note = wrapRuns([{ text: narration, color }], small, below);
  if (note.length > most) {
    const rest = note.slice(most - 1).map((line) => line.pieces.map((piece) => piece.text).join("")).join(" ");
    note = [...note.slice(0, most - 1), { width: below, pieces: [{ text: shorten(rest, small, below), color, x: 0 }] }];
  }
  return { main, note, height: rowHeight(main.length, size) + note.length * small * LEADING };
}

/** `base` is the line on which its first words stand. */
export function putEntryText(pen: Pen, { main, note }: EntryText, x: number, base: number, { size, small }: Sizes) {
  putLines(pen, main, x, base, size);
  putLines(pen, note, x, base + (main.length - 1) * size * LEADING + small * LEADING + 0.6, small);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthName = (month: number) => MONTHS[month];
/** The year stands on top of every page. */
export const shortDate = (day: Date) => `${String(day.getDate()).padStart(2, "0")} ${MONTHS[day.getMonth()]}`;
const DATE = Math.max(...MONTHS.map((month) => textWidth("30 " + month, 1)));
/** The room a date takes, with the space after it. */
export const dateWidth = (size: number) => DATE * size + 6;
