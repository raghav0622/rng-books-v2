import { type GroupKind, kindOfGroupName } from "../insights/classify";
import { tokens } from "../theme/tokens";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, isBuiltinGroupId } from "./_schema";
import { DEFAULT_GROUPS } from "./defaults";

/**
 * Every group has a colour, and its books are seen in it everywhere: on the
 * Statements, on their own page, beside an entry. All are quiet: stone, sand,
 * clay and sage, of different depth. Nothing is stored for it: the same group
 * gets the same one each time.
 */
export type Colour = {
  c: string;
  /** What is written on it. */
  on: string;
  /** The light card that lies on it. */
  tint: string;
};
type GroupLike = { id: string; name: string; group?: string };
/** Lightness, strength and hue as the eye takes them (OKLCH). */
type Tone = readonly [l: number, c: number, h: number];

const parts = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
const hexOf = (values: number[]) => "#" + values.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const encoded = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** How well one is read on the other: 4.5 is enough for small letters. */
export function contrast(a: string, b: string) {
  const light = [a, b].map((hex) => {
    const [r, g, bl] = parts(hex).map(linear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  });
  return (Math.max(...light) + 0.05) / (Math.min(...light) + 0.05);
}

function hexOfTone([l, c, h]: Tone): string {
  const A = c * Math.cos((h * Math.PI) / 180);
  const B = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const M = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const S = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return hexOf([4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S].map((v) => encoded(Math.max(0, v))));
}

function colour(tone: Tone): Colour {
  const c = hexOfTone(tone);
  return { c, on: tokens.ink, tint: hexOf(parts(c).map((v) => 0.8 + v * 0.2)) };
}

/** A book that is in no group is plain. */
export const NO_GROUP = colour([0.962, 0.002, 80]);
const CAPITAL: Tone = [0.94, 0.012, 84];

const STANDARD: Record<string, Tone> = {
  "cash-in-hand": [0.947, 0.009, 78],
  "bank-accounts": [0.928, 0.007, 150],
  "bank-od": [0.948, 0.005, 158],
  "deposits-asset": [0.938, 0.003, 78],
  investments: [0.912, 0.005, 74],
  "fixed-assets": [0.925, 0.008, 66],
  "loans-advances-asset": [0.942, 0.008, 118],
  "sundry-debtors": [0.954, 0.006, 76],
  "secured-loans": [0.915, 0.003, 66],
  "unsecured-loans": [0.94, 0.006, 60],
  "sundry-creditors": [0.92, 0.008, 110],
  "duties-taxes": [0.932, 0.009, 98],
  "direct-incomes": [0.92, 0.008, 146],
  "indirect-incomes": [0.95, 0.007, 138],
  "direct-expenses": [0.908, 0.009, 66],
  "indirect-expenses": [0.934, 0.008, 70],
  drawings: [0.928, 0.002, 90],
};
const BY_NAME = new Map(DEFAULT_GROUPS.map((item) => [item.name.toLowerCase(), STANDARD[item.slug]]));

/** A group of one's own that stands for something known is of that family. */
const FAMILY: Partial<Record<GroupKind, string>> = {
  cash: "cash-in-hand",
  bank: "bank-accounts",
  od: "bank-od",
  debtors: "sundry-debtors",
  creditors: "sundry-creditors",
  fixed: "fixed-assets",
  investments: "investments",
  deposits: "deposits-asset",
  "loans-given": "loans-advances-asset",
  "loans-taken": "unsecured-loans",
  taxes: "duties-taxes",
  income: "direct-incomes",
  expense: "indirect-expenses",
  drawings: "drawings",
};

/** For what says nothing about itself. */
const SPARE: Tone[] = [
  [0.937, 0.006, 130], [0.946, 0.009, 74], [0.922, 0.005, 68], [0.952, 0.006, 100], [0.915, 0.007, 125], [0.934, 0.007, 84],
  [0.93, 0.005, 160], [0.943, 0.007, 64], [0.918, 0.008, 88], [0.953, 0.005, 145], [0.926, 0.009, 72], [0.91, 0.004, 100],
];

/** A little lighter or darker, and a little warmer or greener. */
const STEPS = [[0.012, 14], [-0.011, -10], [0.02, -14], [-0.017, 18], [0.007, 34], [-0.006, 42], [0.016, 52], [-0.022, 28], [0.004, -20]] as const;
const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const shades = ([l, c, h]: Tone): Tone[] => STEPS.map(([lighter, turn]) => [between(l + lighter, 0.9, 0.957), between(c, 0.005, 0.009), between(h + turn, 62, 164)]);

function hash(text: string) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619) >>> 0;
  return (value ^ (value >>> 15)) >>> 0;
}

/** One of them by the group's id; when another has it already, the next one that is free. */
function pick(choices: Tone[], id: string, taken: Set<string>): Tone {
  const start = hash(id) % choices.length;
  const free = choices.findIndex((_, i) => !taken.has(hexOfTone(choices[(start + i) % choices.length])));
  const found = choices[(start + Math.max(0, free)) % choices.length];
  taken.add(hexOfTone(found));
  return found;
}

/** The colour of every group, by its id. */
export function groupColours(groups: GroupLike[]): Map<string, Colour> {
  const tones = new Map<string, Tone>();
  // In an order of their own, so it does not matter how the year brought them.
  const rows = groups.filter((row) => !isBuiltinGroupId(row.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const taken = new Set<string>();
  const give = (row: GroupLike, tone: Tone | undefined) => {
    if (!tone || tones.has(row.id) || taken.has(hexOfTone(tone))) return;
    tones.set(row.id, tone);
    taken.add(hexOfTone(tone));
  };
  rows.forEach((row) => give(row, row.id.startsWith("default-") ? STANDARD[row.id.slice(8)] : undefined));
  rows.forEach((row) => give(row, BY_NAME.get(row.name.trim().toLowerCase())));

  const insideOf = new Map<string, Set<string>>();
  const toneOf = (row: GroupLike, below: string[]): Tone => {
    const known = tones.get(row.id);
    if (known) return known;
    const parent = row.group ? byId.get(row.group) : undefined;
    let found: Tone;
    if (parent && !below.includes(parent.id)) {
      const base = toneOf(parent, [...below, row.id]);
      const inside = insideOf.get(parent.id) ?? new Set([hexOfTone(base)]);
      insideOf.set(parent.id, inside);
      found = pick(shades(base), row.id, inside);
    } else {
      const family = STANDARD[FAMILY[kindOfGroupName(row)] ?? ""];
      if (family && !taken.has(hexOfTone(family))) taken.add(hexOfTone((found = family)));
      else found = pick(family ? shades(family) : SPARE, row.id, taken);
    }
    tones.set(row.id, found);
    return found;
  };
  rows.forEach((row) => toneOf(row, [row.id]));
  return new Map<string, Colour>([[BALANCE_SHEET_GROUP_ID, NO_GROUP], [CAPITAL_ACCOUNT_GROUP_ID, colour(CAPITAL)], ...Array.from(tones, ([id, tone]) => [id, colour(tone)] as const)]);
}

export function bookColour(book: { group?: string | null } | null | undefined, colours: Map<string, Colour>): Colour {
  const group = book?.group;
  return (group && !isBuiltinGroupId(group) && colours.get(group)) || NO_GROUP;
}

/** For what has no group, such as a company: by its name. */
export const spareColour = (name: string) => colour(SPARE[hash(name.trim().toLowerCase()) % SPARE.length]);

// A Hindi letter goes with the signs written on it.
const WORD = new RegExp("\\p{L}[\\p{L}\\p{M}]*", "gu");
const LETTER = new RegExp("^\\p{L}\\p{M}*", "u");

/** "Grocery & Milk" is GM, "SBI Savings A/c" SS. */
export function initials(name: string) {
  const words = name.replace(/\ba\/c\b/gi, " ").match(WORD) ?? [];
  const letters = words.slice(0, 2).map((word) => word.match(LETTER)![0].toUpperCase());
  return letters.join("") || name.trim()[0] || "?";
}
