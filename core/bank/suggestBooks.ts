import type { BankLine } from "./parseStatement";

type Side = "CR" | "DR";

/** An entry already made: the words it carries and the book on its other side. */
export type Example = { text: string; type: Side; amount: number; book: string };

/** `cash` marks a cash book: withdrawals and cash deposits go there. */
export type BookName = { id: string; name: string; cash?: boolean };

export type Suggestion = {
  book: string;
  /** picked: chosen for another line of this statement. */
  from: "picked" | "past" | "name" | "words" | "amount";
  /** How many earlier entries say so. */
  times: number;
};

/** Words that stand on every other bank line and tell nothing about the party. */
const NOISE = new Set(
  (
    "upi neft imps rtgs nach ach ecs pos atm atw inb mob mobile net netbank netbanking banking transfer trf tfr txn tran " +
    "transaction payment paid pay paying via ref refno number credit debit debited credited from the for and with bank " +
    "sbin sbi hdfc hdfcbank icic icici utib axis ybl okaxis oksbi okicici okhdfcbank paytm ptsbi ptyes ptaxis apl axl ibl upiint " +
    "kkbk kotak punb pnb ioba iob barb bob cnrb canara ubin yesb indb fdrl idib " +
    "ltd limited pvt private india indian branch self mumbai mum delhi utr inft chq cheque clg clearing order " +
    "bill bills store stores shop mart traders trading enterprises enterprise general company service services " +
    "sent using collect request note remark remarks incl gst jan feb mar apr may jun jul aug sep sept oct nov dec " +
    "january february march april june july august september october november december"
  ).split(" ")
);

type Words = { names: string[]; keys: string[] };

/** Names, and keys that belong to one party: a UPI id, a phone, loan or account number. */
export function wordsOf(text: string): Words {
  const lower = text.toLowerCase();
  const keys = new Set<string>();
  const rest = lower.replace(/([a-z0-9][a-z0-9._-]{2,})@[a-z]*/g, (_, id: string) => {
    keys.add(id);
    return " ";
  });
  (rest.match(/\d{6,}/g) ?? []).forEach((digits) => keys.add(digits));
  const names = new Set((rest.match(/[a-z]{3,}/g) ?? []).filter((word) => !NOISE.has(word)));
  return { names: Array.from(names), keys: Array.from(keys) };
}

type Seen = Map<string, { weight: number; times: number }>;

/** Money in and money out with the same party often go to different books. */
const OTHER_SIDE = 0.2;
/** A pick made on this very statement counts for more than an old entry. */
const PICKED = 3;

function remember(examples: (Example & { picked?: boolean })[], side: Side) {
  const words = new Map<string, Seen>();
  examples.forEach((example) => {
    const { names, keys } = wordsOf(example.text);
    const weight = (example.type === side ? 1 : OTHER_SIDE) * (example.picked ? PICKED : 1);
    [...names, ...keys].forEach((word) => {
      const seen: Seen = words.get(word) ?? new Map();
      const now = seen.get(example.book) ?? { weight: 0, times: 0 };
      seen.set(example.book, { weight: now.weight + weight, times: now.times + 1 });
      words.set(word, seen);
    });
  });
  return words;
}

function fromPast(line: BankLine, words: Map<string, Seen>): { book: string; times: number } | null {
  const { names, keys } = wordsOf(line.description);
  const knownKeys = keys.filter((key) => words.has(key));
  const knownNames = names.filter((name) => words.has(name));
  // One known word out of two is not the party: "Verma Medical" is not "Gupta Medical".
  if (!knownKeys.length && knownNames.length * 2 <= names.length) return null;
  const score = new Map<string, { points: number; times: number }>();
  let all = 0;
  let clear = false;
  [...knownKeys, ...knownNames].forEach((word) => {
    const seen = Array.from(words.get(word)!);
    const total = seen.reduce((sum, [, { weight }]) => sum + weight, 0);
    // 1 when the word went to one book only, less the more it is spread.
    const sure = seen.reduce((sum, [, { weight }]) => sum + (weight / total) ** 2, 0);
    if (sure >= 0.6) clear = true;
    seen.forEach(([book, { weight, times }]) => {
      const points = (weight / total) * sure;
      const now = score.get(book) ?? { points: 0, times: 0 };
      score.set(book, { points: now.points + points, times: Math.max(now.times, times) });
      all += points;
    });
  });
  const best = Array.from(score).sort(([, a], [, b]) => b.points - a.points)[0];
  if (!clear || !best || best[1].points / all < 0.6) return null;
  return { book: best[0], times: best[1].times };
}

/** The one book that fits, or none when several do. */
const only = (books: BookName[], fits: (name: string) => boolean) => {
  const found = books.filter((book) => fits(book.name.toLowerCase()));
  return found.length === 1 ? found[0].id : null;
};

/** Cash taken out or put in, the bank's own charges, and its interest. */
function fromWords(line: BankLine, books: BookName[]): string | null {
  const text = line.description.toLowerCase();
  const out = line.type === "DR";
  if (out && /\b(chgs?|chrgs?|charges?|amc|sms|penal|min ?bal|annual fee|processing fee)\b/.test(text)) {
    return only(books, (name) => /bank.*charge|charge.*bank/.test(name)) ?? only(books, (name) => /\bcharges?\b/.test(name));
  }
  const cash = out
    ? /\b(atm|atw|nwd|eaw|cwdl|cash w[a-z]*)\b|\bself\b.*\b(chq|cheque|cash)\b|\b(chq|cheque|cash)\b.*\bself\b/.test(text)
    : /\bcash dep|\bcdm\b|\bby cash\b/.test(text);
  if (cash) {
    const tills = books.filter((book) => book.cash);
    return (tills.length === 1 ? tills[0].id : null) ?? tills.find((book) => /^cash\b/i.test(book.name))?.id ?? null;
  }
  if (/\bint(erest)?\b/.test(text)) {
    const owed = /loan|paid|car|home|emi|overdraft|\bod\b|expense/;
    return only(books, (name) => /interest/.test(name) && owed.test(name) === out);
  }
  return null;
}

/** A book whose name stands in the narration. */
function fromName(line: BankLine, books: BookName[]): string | null {
  const here = new Set(wordsOf(line.description).names);
  const shared = new Map<string, number>();
  const named = books.map((book) => ({ book, words: wordsOf(book.name).names }));
  named.forEach(({ words }) => words.forEach((word) => shared.set(word, (shared.get(word) ?? 0) + 1)));
  const fits = named
    .map(({ book, words }) => {
      const found = words.filter((word) => here.has(word));
      const whole = words.length > 0 && found.length === words.length;
      // The first word names the party; the second is often a trade many share ("Builders", "Hospital").
      const half = found.length * 2 >= words.length && here.has(words[0]) && words[0].length >= 5 && shared.get(words[0]) === 1;
      return { book, points: whole ? found.length + 1 : half ? found.length : 0 };
    })
    .filter((fit) => fit.points > 0)
    .sort((a, b) => b.points - a.points);
  return fits.length && fits[0].points > (fits[1]?.points ?? 0) ? fits[0].book.id : null;
}

/** Rent, an EMI or a SIP: the same amount that always went to one book, which mostly gets this amount. */
function fromAmount(line: BankLine, examples: Example[]): { book: string; times: number } | null {
  const ofSide = examples.filter((example) => example.type === line.type);
  const same = ofSide.filter((example) => Math.abs(example.amount - line.amount) < 0.005);
  if (same.length < 2 || same.some((example) => example.book !== same[0].book)) return null;
  const inBook = ofSide.filter((example) => example.book === same[0].book).length;
  return same.length * 2 >= inBook ? { book: same[0].book, times: same.length } : null;
}

/**
 * The likely other book for each bank line. `picked` holds the books chosen by
 * hand for lines of this statement: lines like those get the same book. A line
 * nobody can tell stays out of the result.
 */
export function suggestBooks(
  lines: BankLine[],
  examples: Example[],
  books: BookName[],
  picked: Record<string, string | null | undefined> = {}
): Record<string, Suggestion> {
  const usable = new Set(books.map((book) => book.id));
  const past = examples.filter((example) => usable.has(example.book));
  const picks = lines
    .filter((line) => usable.has(picked[line.id] ?? ""))
    .map((line) => ({ text: line.description, type: line.type, amount: line.amount, book: picked[line.id]!, picked: true }));
  const now = { CR: remember(picks, "CR"), DR: remember(picks, "DR") };
  const before = { CR: remember([...past, ...picks], "CR"), DR: remember([...past, ...picks], "DR") };

  const found: Record<string, Suggestion> = {};
  lines.forEach((line) => {
    if (line.id in picked) return;
    const same = picks.length ? fromPast(line, now[line.type]) : null;
    if (same) return void (found[line.id] = { ...same, from: "picked" });
    const seen = fromPast(line, before[line.type]);
    if (seen) return void (found[line.id] = { ...seen, from: "past" });
    const known = fromWords(line, books);
    if (known) return void (found[line.id] = { book: known, from: "words", times: 0 });
    const named = fromName(line, books);
    if (named) return void (found[line.id] = { book: named, from: "name", times: 0 });
    const amount = fromAmount(line, past);
    if (amount) found[line.id] = { ...amount, from: "amount" };
  });
  return found;
}

type Row = {
  type: Side;
  amount: number;
  particular?: string | null;
  reference?: string | null;
  primaryBook?: string;
  secondaryBook?: string;
  transacionCategory?: string;
};

/** The entries of one book as examples: what stood on them and where they went. */
export const examplesFrom = (rows: Row[], bookId: string): Example[] =>
  rows.flatMap((row) => {
    const book = row.primaryBook === bookId ? row.secondaryBook : row.primaryBook;
    if (!book || (row.transacionCategory ?? "simple") !== "simple") return [];
    return [{ text: [row.particular, row.reference].filter(Boolean).join(" "), type: row.type, amount: row.amount, book }];
  });
