import { deviceWidth } from "./stencil";

/**
 * How wide words are in the PDF, and where their lines break. Every page is
 * filled exactly, so this has to be known before anything is drawn.
 */

/* The letters from space to ~ in the two files of public/font-pdf, in 1/1000 of the size. */
const TEXT = [170, 209, 313, 497, 405, 651, 520, 164, 252, 252, 345, 408, 175, 336, 172, 338, 452, 452, 452, 452, 452, 452, 452, 452, 452, 452, 182, 181, 420, 422, 420, 344, 732, 470, 470, 392, 484, 410, 392, 472, 505, 213, 322, 466, 383, 622, 512, 488, 454, 490, 467, 405, 417, 496, 464, 674, 455, 441, 410, 264, 338, 264, 352, 364, 268, 412, 446, 348, 446, 414, 310, 422, 447, 198, 206, 418, 199, 674, 447, 434, 446, 446, 305, 354, 318, 447, 414, 630, 406, 414, 366, 293, 218, 293, 462];
const BOLD = [158, 224, 350, 489, 400, 645, 546, 180, 268, 268, 344, 400, 198, 310, 200, 340, 472, 472, 472, 472, 472, 472, 472, 472, 472, 472, 206, 206, 404, 406, 404, 336, 721, 473, 471, 380, 487, 406, 386, 473, 507, 235, 315, 477, 376, 646, 524, 492, 462, 494, 472, 400, 420, 500, 472, 688, 458, 448, 408, 272, 340, 272, 362, 342, 303, 422, 456, 346, 456, 425, 310, 428, 459, 221, 226, 440, 222, 682, 459, 444, 456, 456, 314, 358, 316, 459, 426, 642, 424, 426, 369, 298, 228, 298, 458];
const SIGNS: Record<string, [text: number, bold: number]> = { "\u00a0": [170, 158], "©": [620, 618], "°": [288, 288], "±": [421, 405], "·": [165, 189], "×": [392, 382], "÷": [409, 400], "–": [422, 393], "—": [728, 682], "‘": [186, 206], "’": [186, 206], "“": [340, 388], "”": [340, 388], "•": [260, 286], "…": [516, 592], "₹": [405, 396], "−": [392, 382] };

/** A capital letter is this high, as part of the size. */
export const CAPITAL = 0.639;

/** What the two files can write. */
export const KNOWN = /^[\x20-\x7e\u00a0©°±·×÷–—‘’“”•…₹−]*$/;

/** Hindi and the rest are written with the device's own letters: smaller, so that they stand as high as a capital beside them. */
export const OTHER_SIZE = 0.87;
/** The room left free before and after such a word. */
export const OTHER_SIDE = 0.05;
/* About how wide they are, where nothing can be asked. */
const OTHER = [600, 660];
const BESIDE = [300, 330];
/** Vowels written beside a Hindi letter; those over and under it take no room. */
const beside = /[\u0903\u093e-\u0940\u0949-\u094c]/;
const over = /[\u0300-\u036f\u0900-\u0902\u093a-\u093d\u0941-\u0948\u094d-\u094f\u0951-\u0957\u0962\u0963\u200b-\u200f\ufe00-\ufe0f]/;

const widthOf = (sign: string, bold: boolean) => {
  const code = sign.charCodeAt(0);
  if (code >= 32 && code < 127) return (bold ? BOLD : TEXT)[code - 32];
  const known = SIGNS[sign];
  if (known) return known[bold ? 1 : 0];
  return beside.test(sign) ? BESIDE[bold ? 1 : 0] : over.test(sign) ? 0 : OTHER[bold ? 1 : 0];
};

const others = new Map<string, number>();
function otherWidth(word: string, bold: boolean) {
  const key = (bold ? "b" : "t") + word;
  let found = others.get(key);
  if (found === undefined) {
    const real = deviceWidth(word, bold);
    found = real === null ? sum(word, bold) : (real * OTHER_SIZE + OTHER_SIDE * 2) * 1000;
    others.set(key, found);
  }
  return found;
}
/** Sign by sign; each half of an emoji is counted by itself. */
function sum(words: string, bold: boolean) {
  let total = 0;
  for (let i = 0; i < words.length; i += 1) total += widthOf(words[i], bold);
  return total;
}

export function textWidth(words: string, size: number, bold = false) {
  const total = KNOWN.test(words) ? sum(words, bold) : scripts(words).reduce((so, part) => so + (part.other ? otherWidth : sum)(part.text, bold), 0);
  return (total * size) / 1000;
}

const ACCENTS = /[\u0300-\u036f]/g;
const unaccented = (sign: string) => {
  const plain = sign.normalize("NFD").replace(ACCENTS, "");
  return KNOWN.test(plain) ? plain : sign;
};

/** Emojis, each with what may follow it: in one colour they would only be blots. */
const PICTURES = new RegExp("(?:[\\u231a\\u231b\\u23e9-\\u23fa\\u2600-\\u2712\\u2714-\\u27bf\\u2b50\\u2b55\\u{1f000}-\\u{1faff}][\\ufe0e\\ufe0f\\u200d]*)+|[\\ufe0e\\ufe0f\\u20e3]", "gu");
const oneLine = (words: string) => words.replace(/[\s\u00a0\u200b]+/g, " ").replace(/[\u2010-\u2012]/g, "-").trim();

/** As it can be printed: on one line, with plain spaces and hyphens, without accents and emojis. */
export function cleanWords(words: string) {
  const line = oneLine(words);
  if (KNOWN.test(line)) return line;
  // A book called only by an emoji keeps it.
  return Array.from(oneLine(line.replace(PICTURES, "")) || line, unaccented).join("");
}

/** What the PDF's own letters can write, and the words that they cannot. */
export function scripts(words: string): { text: string; other: boolean }[] {
  if (KNOWN.test(words)) return [{ text: words, other: false }];
  const parts: { text: string; other: boolean }[] = [];
  Array.from(words).forEach((sign) => {
    const other = !KNOWN.test(sign);
    const last = parts[parts.length - 1];
    if (last && last.other === other) last.text += sign;
    else parts.push({ text: sign, other });
  });
  return parts;
}

export type Run = { text: string; bold?: boolean; color?: string };
/** `x`: how far from the start of the line. */
export type Piece = Run & { x: number };
export type TextLine = { pieces: Piece[]; width: number };

/** Longer than any word: a payment reference may be cut where the line ends. */
const LONG_WORD = 16;
const SOFT = 9;

/** How much of a word fits, at best up to one of the signs in it. */
function cutWord(word: string, size: number, width: number, bold: boolean) {
  let end = 0;
  const hyphen = widthOf("-", bold) * size / 1000;
  for (let used = 0; end < word.length; end += 1) {
    used += (widthOf(word[end], bold) * size) / 1000;
    if (used + hyphen > width) break;
  }
  if (end >= word.length) return { end, dash: false };
  for (let at = end; at > Math.max(0, end - SOFT); at -= 1) if (/[/\-@.,_:]/.test(word[at - 1])) return { end: at, dash: false };
  return { end: Math.max(1, end), dash: true };
}

/** The words in lines no wider than `width`, each with where it stands on its line. */
export function wrapRuns(runs: Run[], size: number, width: number): TextLine[] {
  const lines: TextLine[] = [{ pieces: [], width: 0 }];
  const put = (run: Run, text: string) => {
    const line = lines[lines.length - 1];
    const last = line.pieces[line.pieces.length - 1];
    if (last && last.bold === run.bold && last.color === run.color) last.text += text;
    else line.pieces.push({ ...run, text, x: line.width });
    line.width += textWidth(text, size, run.bold);
  };
  /** What has no space in it, also when its letters are of two weights. */
  let word: Run[] = [];
  let space: Run | undefined;
  const wordEnds = () => {
    if (!word.length) return;
    const wide = word.reduce((total, part) => total + textWidth(part.text, size, part.bold), 0);
    const gap = space && lines[lines.length - 1].width ? textWidth(" ", size, space.bold) : 0;
    const left = () => width - lines[lines.length - 1].width;
    if (gap + wide <= left() + 1e-6) {
      if (gap) put(space!, " ");
      word.forEach((part) => put(part, part.text));
    } else {
      const letters = word.reduce((count, part) => count + part.text.length, 0);
      const cut = letters > LONG_WORD || wide > width;
      if (cut && gap && left() - gap > width * 0.3) put(space!, " ");
      else if (lines[lines.length - 1].width) lines.push({ pieces: [], width: 0 });
      word.forEach((part) => {
        let rest = part.text;
        while (rest && textWidth(rest, size, part.bold) > left() + 1e-6) {
          const { end, dash } = cutWord(rest, size, left(), !!part.bold);
          // Not even one letter fits after what is on the line.
          if (end <= 1 && lines[lines.length - 1].width && left() < size) {
            lines.push({ pieces: [], width: 0 });
            continue;
          }
          put(part, rest.slice(0, end) + (dash ? "-" : ""));
          rest = rest.slice(end);
          lines.push({ pieces: [], width: 0 });
        }
        if (rest) put(part, rest);
      });
    }
    word = [];
    space = undefined;
  };
  runs.forEach((run) =>
    run.text.split(/( )/).forEach((text) => {
      if (text === " ") {
        wordEnds();
        space = run;
      } else if (text) word.push({ ...run, text });
    })
  );
  wordEnds();
  return lines;
}

export const lineCount = (text: string, size: number, width: number, bold = false) => wrapRuns([{ text, bold }], size, width).length;

/** The whole of it if it fits, else its beginning. */
export function shorten(text: string, size: number, width: number, bold = false) {
  if (textWidth(text, size, bold) <= width) return text;
  const room = width - textWidth("…", size, bold);
  let end = 0;
  for (let used = 0; end < text.length; end += 1) {
    used += textWidth(text[end], size, bold);
    if (used > room) break;
  }
  return text.slice(0, end).trimEnd() + "…";
}
