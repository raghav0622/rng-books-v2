import { type HeightAt, heightOfLines, packLines } from "./pack";

type DrCr = "Dr" | "Cr";
export type Card = { name: string; value?: number; dc?: DrCr; note?: string };
/** What a block holds, as far as its size goes. Without a name it is cards alone. */
export type Load = {
  id?: string;
  name?: string;
  value?: number;
  dc?: DrCr;
  cards?: Card[];
  /** Instead of cards: the groups in it, and last, as a load without a name, its own cards. */
  parts?: Load[];
  /** Not narrower than this, where long names need the room. */
  least?: number;
  /** Height of what stands between its head and what is in it. */
  between?: number;
  /** Width of a button at the end of its head, and at the end of each card. */
  headEnd?: number;
  cardEnd?: number;
};

/** The measures of the blocks, for phones and for wide screens. What `Block.tsx` shows and what is reckoned here come from the same numbers. */
export const SIZES = {
  phone: { head: 13.5, innerHead: 13.5, total: 18, innerTotal: 16, card: 13, figure: 14, cardX: 8, cardY: 4, cardWidth: 62, cardHeight: 30, blockWidth: 104 },
  wide: { head: 15, innerHead: 14, total: 20, innerTotal: 17, card: 13.5, figure: 14.5, cardX: 10, cardY: 5, cardWidth: 76, cardHeight: 28, blockWidth: 132 },
};
export const LINE = { name: 1.2, total: 1.15, figure: 1.25 };
export const NOTE = 12;
/** Top, side and bottom of a block, and of one inside another. */
export const PAD = { block: [8, 6, 6], inner: [6, 4, 4], head: [0, 5, 6] };
/** Between blocks, and between what is in them. */
export const GAP = { blocks: 6, cards: 3 };

/** How wide the characters from the space to ~ are in the app's letters (Anek Latin, weight 600), in hundredths of their size. */
const LETTERS = "21 25 36 59 53 77 66 18 31 31 39 51 22 39 22 41 57 57 57 57 57 57 57 57 57 57 23 23 51 52 51 44 85 61 60 51 61 54 51 61 64 26 41 58 50 78 64 62 58 62 59 53 47 63 52 79 59 46 53 32 44 32 44 45 32 52 56 44 56 52 38 53 55 24 25 53 24 84 55 54 56 56 39 46 40 55 50 76 51 50 47 34 26 34 55".split(" ").map(Number);

/** Keeps what is on both sides of it in one line. */
export const FIXED_SPACE = "\u00a0";

export function textWidth(text: string, size: number) {
  let sum = 0;
  for (let at = 0; at < text.length; at++) sum += LETTERS[(text[at] === FIXED_SPACE ? 32 : text.charCodeAt(at)) - 32] ?? 62;
  return (sum * size) / 100;
}

/** Of an amount as `<Amount>` writes it. A block's total is in narrower figures. */
export function figureWidth(value: number, size: number, dc?: DrCr, total?: boolean) {
  const digits = Math.max(1, Math.floor(Math.log10(Math.abs(value) || 1)) + 1);
  const commas = Math.max(0, Math.ceil((digits - 3) / 2));
  const [digit, comma, side] = total ? [0.45, 0.19, 0.64] : [0.5, 0.2, 0.83];
  return size * (digits * digit + commas * comma + 0.84 * (comma + 2 * digit) + (dc ? side : 0));
}

/** Of all its words the widest: narrower than this a name is cut. */
export const longestWord = (text: string, size: number) => Math.max(0, ...text.split(/[ /-]+/).map((word) => textWidth(word, size)));

/** How high a block with this in it is at any width. */
export function blockHeight(load: Load, phone: boolean, inner = false): HeightAt {
  const size = phone ? SIZES.phone : SIZES.wide;
  const [headSize, totalSize] = inner ? [size.innerHead, size.innerTotal] : [size.head, size.total];
  const hasHead = load.name !== undefined;
  const pad = !hasHead ? [0, 0, 0] : inner ? PAD.inner : PAD.block;

  const name = { all: textWidth(load.name ?? "", headSize), word: longestWord(load.name ?? "", headSize) };
  const total = load.value === undefined ? 0 : figureWidth(load.value, totalSize, load.dc, true);
  const head = (width: number) => {
    if (!hasHead) return 0;
    const room = width - 2 * PAD.head[1] - (load.headEnd ?? 0);
    if (Math.max(name.word, total) > room) return Infinity;
    const beside = !total || name.all + 9 + total <= room;
    return (beside ? 0 : Math.ceil(name.all / room) * headSize * LINE.name) + totalSize * LINE.total + PAD.head[2];
  };

  const sides = 2 * size.cardX + (load.cardEnd ?? 0);
  const cards = (load.cards ?? []).map((card) => {
    const figure = Math.max(card.value === undefined ? 0 : figureWidth(card.value, size.figure, card.dc), textWidth(card.note ?? "", NOTE));
    const words = textWidth(card.name, size.card);
    return {
      words,
      least: Math.max(longestWord(card.name, size.card), figure) + sides,
      // A pixel more than it needs: the browser rounds in its own way.
      width: Math.max(size.cardWidth, Math.max(words, figure) + sides + 1),
      height: 2 * size.cardY + (card.value === undefined ? 0 : size.figure * LINE.figure) + (card.note ? NOTE * LINE.figure : 0),
    };
  });
  const rows = (width: number) => {
    let height = 0;
    let used = 0;
    let row = 0;
    for (const card of cards) {
      if (card.least > width) return Infinity;
      const own = Math.min(width, card.width);
      const lines = Math.min(2, Math.ceil(card.words / (own - sides)));
      if (used && used + GAP.cards + own > width) {
        height += row + GAP.cards;
        used = row = 0;
      }
      used += (used ? GAP.cards : 0) + own;
      row = Math.max(row, size.cardHeight, card.height + lines * size.card * LINE.name);
    }
    return height + row;
  };

  const parts = load.parts?.map((part) => blockHeight(part, phone, true));
  const known = new Map<number, number>();
  return (width) => {
    const seen = known.get(width);
    if (seen !== undefined) return seen;
    const room = width - 2 * pad[1];
    let height = width < Math.max(hasHead ? size.blockWidth : 1, load.least ?? 0) ? Infinity : head(room);
    if (height < Infinity) height += pad[0] + pad[2] + (load.between ?? 0);
    if (height < Infinity) height += !parts ? rows(room) : parts.some((part) => part(room) === Infinity) ? Infinity : heightOfLines(packLines(parts, room, GAP.cards), GAP.cards);
    known.set(width, height);
    return height;
  };
}
